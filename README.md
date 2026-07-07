# TênVí — send money by `@name`, not by a 56-character address

> Track: Wallets & Identity · Stellar APAC Hackathon 2026
> An **on-chain username registry** on Stellar Soroban. Register a memorable
> handle (`@sinbuilder`) or a phone number, and let anyone pay you without ever
> touching a `GABC…XYZ7` address.

---

## Live status

> ⚠️ **CONTRACT_ID: `<PENDING_DEPLOY>`** — run `bash scripts/deploy.sh` on a
> machine with Stellar Testnet access; it prints the id and writes
> `frontend/.env`, then paste it here.
>
> The automated build environment could not reach Stellar Testnet or install a
> Rust ≥ 1.91 toolchain (both blocked by its network allowlist), so the live
> deploy is the one step left for you — it is fully scripted. The **frontend is
> verified to build**, and the contract is validated against the real
> `soroban-sdk 26.1.0` source. Details: **[BLOCKERS.md](./BLOCKERS.md)**,
> **[STATUS.md](./STATUS.md)**.

---

## The problem & the idea
A Stellar address is 56 characters; one wrong character and the money is gone
forever. That scares off exactly the people crypto payments should help — small
merchants, older users, freelancers. **TênVí** puts a tiny, composable "address
book" in front of the payment step: you send to `@lananh` (or a phone number),
the contract resolves it to the real address, and the payment goes out on
Stellar as normal.

Everything that carries value stays on Stellar's standard payment rails — the
registry only answers *"which address does this name point to?"*. It never holds
funds.

## Architecture
```
┌─────────────┐      register(handle, address)      ┌──────────────────────┐
│  Freighter  │ ───────────────────────────────────► │  Soroban Contract    │
│   Wallet    │                                       │  "UsernameRegistry"  │
│  (User A)   │ ◄─────────────────────────────────── │  handle → address    │
└─────────────┘      resolve(handle) → address        └──────────────────────┘
       │                                                        ▲
       │ send payment (classic XLM Payment operation)           │ resolve()
       ▼                                                        │
┌─────────────┐                                       ┌──────────────────────┐
│  Recipient  │ ◄───────────────────────────────────  │   Frontend (React)   │
│  Wallet (B) │                                        │  Send / Register UI  │
└─────────────┘                                        └──────────────────────┘
```

## Contract interface (`UsernameRegistry`)
| Function | Input | Output | Notes |
|---|---|---|---|
| `register` | `handle: String, owner: Address` | `bool` | `owner.require_auth()`; errors if taken/invalid |
| `register_phone` | `phone_hash: BytesN<32>, owner: Address` | `bool` | phone SHA-256 hashed **off-chain** |
| `resolve` | `handle: String` | `Option<Address>` | `None` if not registered |
| `resolve_phone` | `phone_hash: BytesN<32>` | `Option<Address>` | permissionless read |
| `update` | `handle: String, new_owner: Address` | `bool` | current owner auth + anti-squatting cooldown |
| `unregister` | `handle: String` | `bool` | current owner auth |
| `is_taken` | `handle: String` | `bool` | real-time availability check |
| `get_handle` | `owner: Address` | `Option<String>` | reverse lookup (for My Profile) |

Errors: `HandleTaken(1)`, `InvalidHandle(2)`, `NotFound(3)`, `NotOwner(4)`,
`PhoneTaken(5)`, `Cooldown(6)`. Handles are normalized to lowercase `a–z0–9_`,
length 3–20. Storage is persistent with TTL bumps.

## Tech stack (versions verified live on 2026-07-07)
| Layer | Choice | Version |
|---|---|---|
| Smart contract | Soroban (Rust) + `soroban-sdk` | **26.1.0** (Rust ≥ 1.91) |
| Build/deploy | `stellar-cli` → `wasm32v1-none` | **27.x** |
| Frontend | React + Vite + Tailwind | 18.3 / 5.4 / 3.4 |
| Wallet | `@stellar/freighter-api` | **6.0.1** |
| RPC / tx | `@stellar/stellar-sdk` | **16.0.1** |
| Network | Stellar Testnet + Friendbot | — |
| Payment token | Native XLM (classic Payment op) | — |

## Repository layout
```
.
├── contracts/username-registry/    # Soroban contract (Rust)
│   ├── src/lib.rs                   #   all 8 functions + validation + cooldown
│   └── src/test.rs                  #   15 unit tests
├── frontend/                        # React + Vite + Tailwind dapp (5 screens)
│   └── src/lib/                     #   freighter, contract (RPC), payment, phone
├── scripts/
│   ├── build.sh                     # cargo test + stellar contract build
│   ├── deploy.sh                    # deploy to Testnet, write frontend/.env
│   └── e2e.mjs                      # register → resolve → pay → verify on Testnet
├── rust-toolchain.toml              # pins Rust 1.91 + wasm32v1-none
├── DECISIONS.md  BLOCKERS.md  STATUS.md
```

## Prerequisites
- **Rust ≥ 1.91** with the `wasm32v1-none` target
- **stellar-cli ≥ 27** (`cargo install --locked stellar-cli` or `brew install stellar-cli`)
- **Node ≥ 20**
- **Freighter** browser extension, set to **Testnet**

## Quickstart
```bash
# 1) Contract: run unit tests and build the optimized WASM
bash scripts/build.sh

# 2) Deploy to Testnet — prints CONTRACT_ID and writes frontend/.env for you
bash scripts/deploy.sh

# 3) End-to-end proof on Testnet (no wallet needed; uses raw keypairs)
(cd scripts && npm install && node e2e.mjs)
#   -> ✅ E2E PASS: register(@a) + register(@b) + resolve(@b)==B + pay + balance +5

# 4) Run the app
(cd frontend && npm install && npm run dev)   # http://localhost:5173
```
Contract-only tests: `cargo test`. Production frontend build: `cd frontend && npm run build`.

## Demo script (try it yourself in ~2 minutes)
1. Open the app, click **Kết nối Freighter** (Connect), approve on Testnet.
2. **Đăng ký** tab → type `sinbuilder` → it live-checks availability → **Đăng ký @handle** → sign. You now own `@sinbuilder`.
3. Switch Freighter to a **second** Testnet account, reconnect, register `@lananh`.
4. Back on the first account, **Gửi tiền** tab → recipient `lananh`, amount `10` → **Tra cứu** shows *"tới @lananh — địa chỉ G…"* → **Xác nhận & gửi** → sign.
5. **Lịch sử** tab shows the payment with a tx link to Stellar Expert.
6. **Hồ sơ** tab shows your `@handle`, balance, and lets you move the name to another wallet or release it.

Phone flow: on **Đăng ký**/**Gửi tiền**, switch to **Số điện thoại** — the number
is SHA-256 hashed in your browser; only the 32-byte digest goes on-chain.

## Security notes
- **Phones are never stored in plaintext.** Hashing happens client-side
  (`crypto.subtle` SHA-256); the contract only ever sees `BytesN<32>`.
- The registry holds **no funds** and cannot move anyone's money — it only maps
  names to addresses. Payments require the sender's own Freighter signature.
- Handle changes are rate-limited on-chain (cooldown) to deter squatting.

## Composability
`resolve` / `resolve_phone` are permissionless reads. Any other Stellar app can
call this registry to turn `@names` into addresses — TênVí is a reusable naming
layer, not a walled garden.

See **[DECISIONS.md](./DECISIONS.md)** for every design choice and
**[BLOCKERS.md](./BLOCKERS.md)** for the two sandbox limitations and how the
deploy/test steps were made turnkey.
