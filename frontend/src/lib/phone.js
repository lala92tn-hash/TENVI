// Phone numbers are hashed with SHA-256 in the browser and ONLY the 32-byte
// digest is ever sent on-chain. The plaintext phone number never leaves the
// device and is never stored in contract storage, logs, or transactions.

/** Keep an optional leading '+' and the digits only. */
export function normalizePhone(raw) {
  const trimmed = (raw || "").trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/[^0-9]/g, "");
  return (hasPlus ? "+" : "") + digits;
}

/** true for something that looks like a usable phone number (8–15 digits). */
export function isValidPhone(raw) {
  const digits = (raw || "").replace(/[^0-9]/g, "");
  return digits.length >= 8 && digits.length <= 15;
}

/** SHA-256(normalizedPhone) -> Uint8Array(32). */
export async function hashPhone(raw) {
  const normalized = normalizePhone(raw);
  const bytes = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return new Uint8Array(digest);
}
