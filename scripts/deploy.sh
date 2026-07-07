#!/usr/bin/env bash
# Deploy UsernameRegistry to Stellar Testnet and wire the CONTRACT_ID into the
# frontend .env. Idempotent: reuses the deployer identity if it already exists.
#
# Requires: Rust (>=1.91, wasm32v1-none target) and stellar-cli (>=27) on PATH,
# and outbound access to Stellar Testnet (friendbot / soroban-rpc / horizon).
set -euo pipefail
cd "$(dirname "$0")/.."

NETWORK="${NETWORK:-testnet}"
IDENTITY="${IDENTITY:-tenvi-deployer}"
WASM="target/wasm32v1-none/release/username_registry.wasm"

echo "==> Deployer identity: $IDENTITY (network: $NETWORK)"
if ! stellar keys address "$IDENTITY" >/dev/null 2>&1; then
  echo "    generating + funding new identity via Friendbot"
  stellar keys generate "$IDENTITY" --network "$NETWORK" --fund
else
  echo "    identity exists; topping up via Friendbot (ignored if already funded)"
  stellar keys fund "$IDENTITY" --network "$NETWORK" || true
fi
DEPLOYER_ADDR="$(stellar keys address "$IDENTITY")"
echo "    deployer address: $DEPLOYER_ADDR"

echo "==> Building contract"
stellar contract build

echo "==> Deploying to $NETWORK"
CONTRACT_ID="$(stellar contract deploy \
  --wasm "$WASM" \
  --source-account "$IDENTITY" \
  --network "$NETWORK")"

echo "    CONTRACT_ID: $CONTRACT_ID"
echo "$CONTRACT_ID" > .contract-id

ENV_FILE="frontend/.env"
cat > "$ENV_FILE" <<EOF
VITE_CONTRACT_ID=$CONTRACT_ID
VITE_SOROBAN_RPC_URL=https://soroban-testnet.stellar.org
VITE_HORIZON_URL=https://horizon-testnet.stellar.org
VITE_NETWORK_PASSPHRASE=Test SDF Network ; September 2015
EOF

echo "==> Wrote $ENV_FILE"
echo ""
echo "Deployed! Explorer:"
echo "  https://stellar.expert/explorer/testnet/contract/$CONTRACT_ID"
echo ""
echo "Next:"
echo "  - End-to-end test:  (cd scripts && npm install && CONTRACT_ID=$CONTRACT_ID node e2e.mjs)"
echo "  - Run the frontend: (cd frontend && npm install && npm run dev)"
