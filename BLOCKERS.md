# BLOCKERS.md

Two hard **environment/network blockers** were hit in the automated build sandbox.
Both are exactly the "missing network permission / tool can't be installed" case
the brief anticipates (Rule 7): they were documented, the affected steps were made
**turnkey for a normal machine**, and the rest of the pipeline continued. Neither
is a code defect — both are proven to be sandbox network-allowlist limitations.

---

## Blocker 1 — Rust ≥ 1.91 toolchain cannot be installed in the sandbox
`soroban-sdk 26.1.0` requires Rust 1.91. Every install channel is blocked by the
sandbox HTTP proxy allowlist, and there is no `sudo`:

| Attempt | Result |
|---|---|
| `rustup` via `sh.rustup.rs` | `000` — blocked by allowlist |
| standalone from `static.rust-lang.org` | `000` — blocked |
| prebuilt from GitHub Releases | `302 → release-assets.githubusercontent.com` = `000` blocked |
| `codeload.github.com` source tarball | `000` — blocked |
| conda-forge (`conda.anaconda.org`) | `000` — blocked |
| `apt-get install` | no passwordless `sudo` |
| Ubuntu 22.04 `apt` rustc | 1.66 — far too old for soroban-sdk 26 (needs 1.91) |

**Impact:** could not run `cargo test` or `stellar contract build` *inside the
sandbox*.

**Mitigation / what was done instead:**
- The contract and its tests are written to compile on any Rust ≥ 1.91 machine;
  `rust-toolchain.toml` pins `channel = "1.91.0"` + `wasm32v1-none`.
- Correctness was cross-checked against the **actual `soroban-sdk 26.1.0` source**
  (downloaded from crates.io): confirmed `String::from_bytes` / `copy_into_slice`,
  storage `get/set/has/remove/extend_ttl`, `env.register`, events `publish`,
  `Ledger::with_mut`, and the exact semantics of `panic_with_error` (the code uses
  the `!`-returning `env.panic_with_error(..)` method so it type-checks in
  value-position match arms).
- `scripts/build.sh` runs `cargo test` + `stellar contract build` in one step.

**To finish on your machine:**
```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh   # Rust ≥ 1.91
rustup target add wasm32v1-none
# install stellar-cli (cargo install --locked stellar-cli  OR  brew install stellar-cli)
bash scripts/build.sh            # cargo test + stellar contract build
```

---

## Blocker 2 — Stellar Testnet is not reachable from the sandbox
`friendbot`, `horizon-testnet`, and `soroban-testnet` are all denied by the proxy:

```
CONNECT friendbot.stellar.org:443        -> HTTP 403  X-Proxy-Error: blocked-by-allowlist
CONNECT horizon-testnet.stellar.org:443  -> HTTP 403  blocked-by-allowlist
CONNECT soroban-testnet.stellar.org:443  -> HTTP 403  blocked-by-allowlist
```

**Impact:** could not deploy to real Testnet (so there is **no live CONTRACT_ID
yet**), fund accounts via Friendbot, or run the live end-to-end here.

**Mitigation / what was done instead:**
- `scripts/deploy.sh` is idempotent and ready: generates + funds a deployer,
  builds, deploys, prints the `CONTRACT_ID`, and writes `frontend/.env` for you.
- `scripts/e2e.mjs` runs the full brief happy-path against Testnet with no wallet
  needed.
- The frontend already reads `CONTRACT_ID` from `.env` and shows a setup banner
  until it is filled.

**To finish on your machine (network reaches Testnet):**
```bash
bash scripts/deploy.sh                       # -> prints CONTRACT_ID, writes frontend/.env
(cd scripts && npm install && node e2e.mjs)  # -> ✅ E2E PASS on Testnet
(cd frontend && npm install && npm run dev)  # -> app at http://localhost:5173
```

After deploy, paste the `CONTRACT_ID` into `README.md` (the placeholder is marked).

---

### What was NOT blocked and *was* verified in the sandbox
- Latest versions pulled live from crates.io / npm / developers.stellar.org.
- Contract source validated against the real soroban-sdk 26.1.0 crate.
- **Frontend `npm install` + `npm run build` run cleanly** (see STATUS.md) — the
  React app genuinely compiles; npm registry is reachable.
