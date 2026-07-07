// Calls to the UsernameRegistry Soroban contract via Soroban RPC.
//
//  * Reads  (resolve / resolve_phone / is_taken / get_handle) run as a
//    simulation only — no signature, no fee, instant.
//  * Writes (register / register_phone / update / unregister) are simulated,
//    assembled (prepareTransaction), signed by Freighter, submitted, and polled.

import { Buffer } from "buffer";
import {
  rpc as StellarRpc,
  Contract,
  TransactionBuilder,
  BASE_FEE,
  Address,
  nativeToScVal,
  scValToNative,
} from "@stellar/stellar-sdk";
import { RPC_URL, NETWORK_PASSPHRASE, CONTRACT_ID } from "../config";
import { signXdr } from "./freighter";

const server = new StellarRpc.Server(RPC_URL, {
  allowHttp: RPC_URL.startsWith("http://"),
});

function registry() {
  if (!CONTRACT_ID) {
    throw new Error("Chưa cấu hình VITE_CONTRACT_ID — xem README để deploy contract.");
  }
  return new Contract(CONTRACT_ID);
}

// ---- ScVal encoders -------------------------------------------------------
export const asString = (s) => nativeToScVal(s, { type: "string" });
export const asAddress = (pk) => Address.fromString(pk).toScVal();
export const asBytes32 = (u8) => nativeToScVal(Buffer.from(u8), { type: "bytes" });

// ---- read-only simulation -------------------------------------------------
async function simulate(sourcePk, method, args) {
  const account = await server.getAccount(sourcePk);
  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(registry().call(method, ...args))
    .setTimeout(60)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (StellarRpc.Api.isSimulationError(sim)) {
    throw new Error(sim.error);
  }
  const retval = sim.result && sim.result.retval;
  if (!retval) return null;
  const native = scValToNative(retval);
  return native === undefined ? null : native;
}

// ---- state-changing invoke ------------------------------------------------
async function invoke(sourcePk, method, args) {
  const account = await server.getAccount(sourcePk);
  const built = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(registry().call(method, ...args))
    .setTimeout(60)
    .build();

  // prepareTransaction runs the simulation and assembles footprint/auth/fees.
  const prepared = await server.prepareTransaction(built);
  const signedXdr = await signXdr(prepared.toXDR(), sourcePk);
  const signedTx = TransactionBuilder.fromXDR(signedXdr, NETWORK_PASSPHRASE);

  const sent = await server.sendTransaction(signedTx);
  if (sent.status === "ERROR") {
    throw new Error("Gửi giao dịch thất bại: " + JSON.stringify(sent.errorResult || sent));
  }

  let got = await server.getTransaction(sent.hash);
  const deadline = Date.now() + 30000;
  while (got.status === "NOT_FOUND" && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 1500));
    got = await server.getTransaction(sent.hash);
  }
  if (got.status !== "SUCCESS") {
    throw new Error("Giao dịch chưa thành công (" + got.status + ").");
  }
  return { hash: sent.hash, response: got };
}

// ---- public API -----------------------------------------------------------
export async function resolveHandle(sourcePk, handle) {
  return simulate(sourcePk, "resolve", [asString(handle)]);
}

export async function resolvePhone(sourcePk, phoneHashU8) {
  return simulate(sourcePk, "resolve_phone", [asBytes32(phoneHashU8)]);
}

export async function isTaken(sourcePk, handle) {
  return !!(await simulate(sourcePk, "is_taken", [asString(handle)]));
}

export async function getHandle(sourcePk, ownerPk) {
  return simulate(sourcePk, "get_handle", [asAddress(ownerPk)]);
}

export async function registerHandle(ownerPk, handle) {
  return invoke(ownerPk, "register", [asString(handle), asAddress(ownerPk)]);
}

export async function registerPhone(ownerPk, phoneHashU8) {
  return invoke(ownerPk, "register_phone", [asBytes32(phoneHashU8), asAddress(ownerPk)]);
}

export async function updateHandle(ownerPk, handle, newOwnerPk) {
  return invoke(ownerPk, "update", [asString(handle), asAddress(newOwnerPk)]);
}

export async function unregisterHandle(ownerPk, handle) {
  return invoke(ownerPk, "unregister", [asString(handle)]);
}
