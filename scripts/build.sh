#!/usr/bin/env bash
# Build + unit-test the UsernameRegistry Soroban contract.
# Requires: Rust (>=1.91) with the wasm32v1-none target, and stellar-cli (>=27).
set -euo pipefail
cd "$(dirname "$0")/.."

echo "==> Running contract unit tests (cargo test)"
cargo test

echo "==> Building optimized WASM (stellar contract build)"
stellar contract build

WASM="target/wasm32v1-none/release/username_registry.wasm"
echo "==> Build artifact:"
ls -lh "$WASM"
echo "OK. Next: scripts/deploy.sh to deploy to Testnet."
