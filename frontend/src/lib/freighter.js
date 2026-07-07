// Thin wrappers around @stellar/freighter-api (v6).
// Every function throws a plain Error on failure so the UI can show a message.

import {
  isConnected,
  isAllowed,
  setAllowed,
  requestAccess,
  getAddress,
  getNetwork,
  signTransaction,
} from "@stellar/freighter-api";
import { NETWORK_PASSPHRASE } from "../config";

function errMessage(error, fallback) {
  if (!error) return fallback;
  return error.message || error.toString?.() || fallback;
}

/** Is the Freighter extension installed / reachable? */
export async function hasFreighter() {
  try {
    const res = await isConnected();
    if (res.error) return false;
    return !!res.isConnected;
  } catch {
    return false;
  }
}

/** Prompt the user to grant access; returns their public key (G...). */
export async function connect() {
  // If already allowed, requestAccess resolves silently; otherwise it prompts.
  const allowed = await isAllowed();
  if (allowed?.error) throw new Error(errMessage(allowed.error, "Không kiểm tra được quyền Freighter"));
  if (!allowed.isAllowed) {
    const setRes = await setAllowed();
    if (setRes?.error) throw new Error(errMessage(setRes.error, "Người dùng từ chối kết nối"));
  }
  const res = await requestAccess();
  if (res.error) throw new Error(errMessage(res.error, "Người dùng từ chối kết nối"));
  return res.address;
}

/** Return the already-granted address, or null if not connected. */
export async function getConnectedAddress() {
  try {
    const res = await getAddress();
    if (res.error) return null;
    return res.address || null;
  } catch {
    return null;
  }
}

/** Return { network, networkPassphrase } from Freighter. */
export async function getWalletNetwork() {
  const res = await getNetwork();
  if (res.error) throw new Error(errMessage(res.error, "Không đọc được network từ Freighter"));
  return res;
}

/** Ask Freighter to sign a transaction XDR; returns the signed XDR string. */
export async function signXdr(xdr, address) {
  const res = await signTransaction(xdr, {
    networkPassphrase: NETWORK_PASSPHRASE,
    address,
  });
  if (res.error) throw new Error(errMessage(res.error, "Ký giao dịch thất bại"));
  return res.signedTxXdr;
}
