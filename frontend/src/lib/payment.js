// Real value transfer uses Stellar's classic Payment operation (native XLM),
// submitted through Horizon. TenVi only resolves the @handle -> address first;
// the payment itself is a standard Stellar transaction (composability).

import {
  Horizon,
  TransactionBuilder,
  Operation,
  Asset,
  BASE_FEE,
  Memo,
  StrKey,
} from "@stellar/stellar-sdk";
import { HORIZON_URL, NETWORK_PASSPHRASE } from "../config";
import { signXdr } from "./freighter";

const horizon = new Horizon.Server(HORIZON_URL, {
  allowHttp: HORIZON_URL.startsWith("http://"),
});

/** true if `addr` is a classic Ed25519 public key (G...). */
export function isClassicAddress(addr) {
  try {
    return StrKey.isValidEd25519PublicKey(addr);
  } catch {
    return false;
  }
}

// Memo.text allows up to 28 bytes; truncate safely on a byte boundary.
function toMemoText(s) {
  const enc = new TextEncoder();
  let out = (s || "").trim();
  while (enc.encode(out).length > 28) out = out.slice(0, -1);
  return out;
}

/** Send `amount` XLM from `fromPk` to a resolved classic address. Returns tx hash. */
export async function sendXlm(fromPk, toAddress, amount, memoText) {
  if (!isClassicAddress(toAddress)) {
    throw new Error(
      "Địa chỉ nhận không phải ví Stellar (G...). Bản demo gửi XLM cổ điển tới ví G..."
    );
  }
  const account = await horizon.loadAccount(fromPk);
  let builder = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      Operation.payment({
        destination: toAddress,
        asset: Asset.native(),
        amount: String(amount),
      })
    )
    .setTimeout(120);

  const memo = toMemoText(memoText);
  if (memo) builder = builder.addMemo(Memo.text(memo));

  const tx = builder.build();
  const signedXdr = await signXdr(tx.toXDR(), fromPk);
  const signedTx = TransactionBuilder.fromXDR(signedXdr, NETWORK_PASSPHRASE);
  const res = await horizon.submitTransaction(signedTx);
  return res.hash;
}

/** Recent payments for an account (for the History screen). */
export async function loadPayments(pk) {
  const page = await horizon
    .payments()
    .forAccount(pk)
    .order("desc")
    .limit(25)
    .call();
  return page.records;
}

/** Native XLM balance as a string, or "0" if the account is unfunded. */
export async function loadBalance(pk) {
  try {
    const account = await horizon.loadAccount(pk);
    const native = account.balances.find((b) => b.asset_type === "native");
    return native ? native.balance : "0";
  } catch {
    return "0";
  }
}
