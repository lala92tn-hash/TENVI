// Central configuration, read from Vite env vars (see .env / .env.example).
// Only public testnet values live here — never put secrets in the frontend.

export const CONTRACT_ID = (import.meta.env.VITE_CONTRACT_ID || "").trim();

export const RPC_URL = (
  import.meta.env.VITE_SOROBAN_RPC_URL || "https://soroban-testnet.stellar.org"
).trim();

export const HORIZON_URL = (
  import.meta.env.VITE_HORIZON_URL || "https://horizon-testnet.stellar.org"
).trim();

export const NETWORK_PASSPHRASE = (
  import.meta.env.VITE_NETWORK_PASSPHRASE || "Test SDF Network ; September 2015"
).trim();

// Stellar Expert testnet explorer, for linking tx hashes / accounts.
export const EXPLORER = "https://stellar.expert/explorer/testnet";

export const IS_CONFIGURED = CONTRACT_ID.length > 0;

export function txUrl(hash) {
  return `${EXPLORER}/tx/${hash}`;
}

export function accountUrl(address) {
  return `${EXPLORER}/account/${address}`;
}

export function shortHash(v, lead = 6, tail = 6) {
  if (!v) return "";
  if (v.length <= lead + tail + 1) return v;
  return `${v.slice(0, lead)}…${v.slice(-tail)}`;
}
