// End-to-end Testnet test for TenVi — no wallet extension needed, signs with
// raw keypairs. Proves the full happy path required by the brief (§1.9):
//
//   1. Wallet A registers  @a_<rand>
//   2. Wallet B registers  @b_<rand>
//   3. A resolves @b_<rand> -> must equal B's real address
//   4. A sends XLM to that resolved address (classic payment)
//   5. Query Horizon: B's balance increased by exactly the amount sent
//
// Usage:
//   cd scripts && npm install
//   CONTRACT_ID=C... node e2e.mjs      # or put the id in ../.contract-id
//
// Requires outbound access to Stellar Testnet (friendbot / soroban-rpc / horizon).

import { readFileSync } from "node:fs";
import {
  Keypair,
  rpc as StellarRpc,
  Horizon,
  Contract,
  TransactionBuilder,
  BASE_FEE,
  Networks,
  Address,
  Asset,
  Operation,
  nativeToScVal,
  scValToNative,
} from "@stellar/stellar-sdk";

const RPC_URL = process.env.SOROBAN_RPC_URL || "https://soroban-testnet.stellar.org";
const HORIZON_URL = process.env.HORIZON_URL || "https://horizon-testnet.stellar.org";
const FRIENDBOT = "https://friendbot.stellar.org";
const PASSPHRASE = Networks.TESTNET;
const AMOUNT = "5"; // XLM to transfer in the test

const server = new StellarRpc.Server(RPC_URL);
const horizon = new Horizon.Server(HORIZON_URL);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = () => Math.random().toString(36).slice(2, 7);
const asString = (s) => nativeToScVal(s, { type: "string" });
const asAddress = (pk) => Address.fromString(pk).toScVal();

function loadContractId() {
  if (process.env.CONTRACT_ID) return process.env.CONTRACT_ID.trim();
  try {
    return readFileSync(new URL("../.contract-id", import.meta.url), "utf8").trim();
  } catch {
    throw new Error(
      "Missing CONTRACT_ID. Deploy first (scripts/deploy.sh) or pass CONTRACT_ID=C... env var."
    );
  }
}

async function fund(pub) {
  const res = await fetch(`${FRIENDBOT}/?addr=${encodeURIComponent(pub)}`);
  if (!res.ok && res.status !== 400) {
    throw new Error(`Friendbot failed for ${pub}: ${res.status}`);
  }
  // 400 usually means "account already funded" — fine for reruns.
}

async function waitTx(hash) {
  let got = await server.getTransaction(hash);
  const deadline = Date.now() + 30000;
  while (got.status === "NOT_FOUND" && Date.now() < deadline) {
    await sleep(1500);
    got = await server.getTransaction(hash);
  }
  return got;
}

async function invoke(kp, contractId, method, args) {
  const account = await server.getAccount(kp.publicKey());
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: PASSPHRASE })
    .addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(60)
    .build();
  const prepared = await server.prepareTransaction(tx);
  prepared.sign(kp);
  const sent = await server.sendTransaction(prepared);
  if (sent.status === "ERROR") {
    throw new Error(`send error: ${JSON.stringify(sent.errorResult || sent)}`);
  }
  const got = await waitTx(sent.hash);
  if (got.status !== "SUCCESS") throw new Error(`${method} failed: ${got.status}`);
  return sent.hash;
}

async function read(kp, contractId, method, args) {
  const account = await server.getAccount(kp.publicKey());
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: PASSPHRASE })
    .addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(60)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (StellarRpc.Api.isSimulationError(sim)) throw new Error(sim.error);
  const retval = sim.result && sim.result.retval;
  return retval ? scValToNative(retval) : null;
}

async function pay(fromKp, toPub, amount) {
  const account = await horizon.loadAccount(fromKp.publicKey());
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: PASSPHRASE })
    .addOperation(
      Operation.payment({ destination: toPub, asset: Asset.native(), amount: String(amount) })
    )
    .setTimeout(120)
    .build();
  tx.sign(fromKp);
  const res = await horizon.submitTransaction(tx);
  return res.hash;
}

async function nativeBalance(pub) {
  const acc = await horizon.loadAccount(pub);
  const n = acc.balances.find((b) => b.asset_type === "native");
  return n ? Number(n.balance) : 0;
}

async function main() {
  const contractId = loadContractId();
  console.log(`Contract: ${contractId}`);
  console.log(`RPC: ${RPC_URL}`);

  const alice = Keypair.random();
  const bob = Keypair.random();
  const handleA = `a_${rand()}`;
  const handleB = `b_${rand()}`;
  console.log(`Alice ${alice.publicKey()}  ->  @${handleA}`);
  console.log(`Bob   ${bob.publicKey()}  ->  @${handleB}`);

  console.log("1) Funding both accounts via Friendbot…");
  await Promise.all([fund(alice.publicKey()), fund(bob.publicKey())]);
  await sleep(3000);

  console.log("2) Registering handles…");
  await invoke(alice, contractId, "register", [asString(handleA), asAddress(alice.publicKey())]);
  await invoke(bob, contractId, "register", [asString(handleB), asAddress(bob.publicKey())]);

  console.log(`3) Alice resolves @${handleB}…`);
  const resolved = await read(alice, contractId, "resolve", [asString(handleB)]);
  console.log(`   resolved -> ${resolved}`);
  assert(resolved === bob.publicKey(), "resolve(@bob) must equal Bob's address");

  const before = await nativeBalance(bob.publicKey());
  console.log(`4) Bob balance before: ${before} XLM. Alice sends ${AMOUNT} XLM by handle…`);
  const payHash = await pay(alice, resolved, AMOUNT);
  console.log(`   payment tx: ${payHash}`);
  await sleep(4000);

  const after = await nativeBalance(bob.publicKey());
  console.log(`5) Bob balance after: ${after} XLM (delta ${(after - before).toFixed(4)})`);
  assert(Math.abs(after - before - Number(AMOUNT)) < 0.0001, "Bob must receive exactly the sent amount");

  console.log("\n✅ E2E PASS — register -> resolve -> pay -> verify all succeeded on Testnet.");
}

function assert(cond, msg) {
  if (!cond) {
    console.error(`\n❌ E2E FAIL: ${msg}`);
    process.exit(1);
  }
}

main().catch((e) => {
  console.error("\n❌ E2E ERROR:", e.message || e);
  process.exit(1);
});
