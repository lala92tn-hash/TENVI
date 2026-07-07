# DECISIONS.md — autonomous choices

Per the brief, every ambiguous choice was resolved toward the simplest, safest,
demo-ready option. Recorded here.

## Versions (verified live, not from memory — brief Rule 2)
Checked against crates.io index, npm registry, and developers.stellar.org on
2026-07-07:

| Component | Version | How verified |
|---|---|---|
| soroban-sdk | **26.1.0** (needs Rust ≥ 1.91) | crates.io sparse index |
| stellar-cli | **27.0.0** | crates.io index + docs |
| @stellar/stellar-sdk | **16.0.1** | npm registry `dist-tags.latest` |
| @stellar/freighter-api | **6.0.1** | npm registry + inspected `.d.ts` in the tarball |
| React / Vite / Tailwind | 18.3 / 5.4 / 3.4 | pinned stable, broadly compatible |

- **WASM target is `wasm32v1-none`** (current Soroban docs), not the older
  `wasm32-unknown-unknown` mentioned in the brief's reference commands. Pinned in
  `rust-toolchain.toml`; `stellar contract build` selects it automatically.
- Freighter v6 API confirmed from the shipped type definitions:
  `isConnected`, `isAllowed`/`setAllowed`, `requestAccess`, `getAddress`,
  `getNetwork`, `signTransaction(xdr, { networkPassphrase, address })`.

## Contract design
- **One contract, no custody** — it only maps name → address, exactly as the
  brief specifies. Real payments stay on Stellar's standard path (composability).
- **Typed `DataKey` enum** (`Handle`, `Phone`, `Reverse`, `LastChange`) instead of
  hand-concatenated `"handle:<x>"` strings. Same data model, but type-safe and
  collision-free. `Reverse(address → handle)` was added to power the **My Profile**
  screen (`get_handle`); `LastChange` backs the anti-squatting cooldown.
- **Return types follow the brief's interface** (`bool`, `Option<Address>`), and
  failures raise **typed contract errors** (`HandleTaken`, `InvalidHandle`,
  `NotFound`, `NotOwner`, `PhoneTaken`, `Cooldown`). The frontend maps these codes
  to friendly Vietnamese messages.
- **Normalization**: lowercase, `a–z 0–9 _`, length 3–20 bytes — enforced in the
  contract (anti-spam) *and* the UI (UX). Case-insensitive: `@Sin` == `@sin`.
- **Persistent storage + TTL bump** (`extend_ttl`) so registrations don't get
  archived.

## Phone (Phase 2) — privacy
- The phone number is **SHA-256 hashed in the browser**; only the 32-byte digest
  (`BytesN<32>`) is ever sent on-chain. Plaintext never touches contract storage,
  transactions, or logs. `register_phone` events publish only the owner, never the
  hash's preimage.

## Anti-squatting cooldown (Phase 2)
- 60-second minimum between **consecutive** `update`s of a handle. The **first**
  update after registration is free — this deters rapid churn/squatting without
  making the "change wallet" demo painful. Enforced only on `update`.

## Payments
- **Native XLM via the classic Payment operation** (simplest, per brief). TenVi
  resolves the handle with a Soroban read, then the payment is a standard Stellar
  transaction — this split is the composability story.
- Reads (`resolve`, `is_taken`, `get_handle`) run as **simulations** (no fee, no
  signature). Writes go **simulate → prepare → Freighter sign → send → poll**.

## Frontend
- React + Vite + Tailwind, single page with 4 tabs (Gửi tiền / Đăng ký / Lịch sử /
  Hồ sơ) + Connect. `CONTRACT_ID` comes from `.env` (never hardcoded).
- `Buffer` polyfilled for `@stellar/stellar-sdk` in the browser.

## Testing
- **Rust unit tests** cover every function + duplicate/invalid/not-found/auth/
  cooldown/phone cases.
- **`scripts/e2e.mjs`** is a wallet-free, self-contained Testnet test (raw
  keypairs, Friendbot, register → resolve → pay → verify balance via Horizon),
  satisfying the brief's end-to-end requirement deterministically.

## Explicitly NOT done (kept in scope, protects deadline)
- **QR code** for `@handle` (Phase 2 plus): skipped to avoid an extra dependency;
  noted in STATUS.md.
- **Standalone public lookup page** (Phase 2 plus): not built as a separate page,
  but `resolve`/`resolve_phone` are already permissionless reads any Stellar app
  can call — the composability point holds.
