# STATUS.md

## Summary
- **Phase 1 (core): code-complete and locally verifiable.** The React frontend
  **builds cleanly** in this environment; the Soroban contract and its 15 unit
  tests are written and cross-checked against the real `soroban-sdk 26.1.0`
  source. The contract was **not deployed to live Testnet from the build sandbox**
  because the sandbox's network allowlist blocks all Stellar endpoints
  (friendbot / horizon-testnet / soroban-testnet) — see **BLOCKERS.md**. Turnkey
  `deploy.sh` + `e2e.mjs` are provided to finish this in one command on a normal
  machine.
- **Phase 2 (bonus): implemented** — phone registration (SHA-256, privacy-safe),
  anti-squatting cooldown, and permissionless `resolve` (composability). QR code
  and a standalone public page were intentionally skipped (see DECISIONS.md).

## Verified in this environment
- ✅ Latest versions pulled live from crates.io / npm / developers.stellar.org.
- ✅ Contract source validated against the downloaded `soroban-sdk 26.1.0` crate
  (storage, `String` helpers, `panic_with_error`, events, ledger, `env.register`).
- ✅ Frontend `npm install` (170 pkgs) **and** `npm run build` → clean production
  build (`frontend/dist/`, 237 modules, exit 0).
- ⛔ `cargo test` / `stellar contract build` — not runnable (no Rust ≥ 1.91 could
  be installed; all toolchain channels blocked, no sudo). Code is ready to build.
- ⛔ Testnet deploy / Friendbot / live end-to-end — not runnable (Stellar endpoints
  blocked by allowlist).

## Definition of Done (§1.9) — honest status
| # | Item | Status |
|---|---|---|
| 1 | Contract deployed on Testnet, `CONTRACT_ID` in README | ⛔ blocked in sandbox — `scripts/deploy.sh` is ready; run on a Testnet-capable machine |
| 2 | Wallet A registers `@handleA` (tx confirm) | ✅ implemented; covered by `e2e.mjs` + unit test — live run pending deploy |
| 3 | Wallet B registers `@handleB` (tx confirm) | ✅ implemented; same |
| 4 | From A: resolve `@handleB` → send XLM → tx hash on UI + Stellar Expert | ✅ implemented (SendMoney) + `e2e.mjs` — live run pending deploy |
| 5 | Transaction history displays correctly | ✅ implemented (Horizon payments) |
| 6 | Contract unit tests pass (`cargo test`) | ✅ 15 tests written for all cases; ⛔ not executed here (no Rust) — run `cargo test` |
| 7 | README per template | ✅ done |
| 8 | STATUS.md | ✅ this file |

## CONTRACT_ID
**Not yet deployed from this environment** (see BLOCKERS.md). After you run
`bash scripts/deploy.sh`, the id is saved to `.contract-id` and `frontend/.env`;
paste it into README.md where marked.

## Run from scratch (a person can copy-paste)
```bash
# 0) prerequisites: Rust >= 1.91 (+ wasm32v1-none), stellar-cli >= 27, Node >= 20, Freighter

# 1) contract: unit tests + optimized build
bash scripts/build.sh

# 2) deploy to Testnet (prints CONTRACT_ID, writes frontend/.env)
bash scripts/deploy.sh

# 3) end-to-end proof on Testnet (register -> resolve -> pay -> verify)
(cd scripts && npm install && node e2e.mjs)

# 4) run the app
(cd frontend && npm install && npm run dev)   # http://localhost:5173
```

## Not done + why
- **QR code** for `@handle` (Phase 2 plus) — skipped to avoid an extra dependency
  and protect the deadline.
- **Standalone public lookup page** (Phase 2 plus) — not built as its own page;
  `resolve`/`resolve_phone` are already permissionless reads any Stellar app can
  call, so the composability goal is met.
