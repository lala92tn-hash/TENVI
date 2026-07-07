import { useState, useEffect } from "react";
import { Card, Button, Spinner, Alert, AccountLink, TxLink } from "./ui";
import { loadPayments } from "../lib/payment";
import { friendly } from "../lib/errors";

function when(iso) {
  try {
    return new Date(iso).toLocaleString("vi-VN");
  } catch {
    return iso;
  }
}

export default function TransactionHistory({ address }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);

  async function refresh() {
    setLoading(true);
    setErr(null);
    try {
      setRows(await loadPayments(address));
    } catch (e) {
      setErr(friendly(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (address) refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address]);

  return (
    <Card
      title="Lịch sử giao dịch"
      subtitle="Các khoản gửi/nhận gần đây của ví đang kết nối (đọc từ Horizon Testnet)."
    >
      <div className="mb-4">
        <Button variant="ghost" onClick={refresh} disabled={loading}>
          {loading ? <Spinner /> : null}
          {loading ? "Đang tải…" : "Làm mới"}
        </Button>
      </div>

      {err && <Alert type="error">{err}</Alert>}

      {!err && rows.length === 0 && !loading && (
        <p className="text-sm text-slate-500">Chưa có giao dịch nào.</p>
      )}

      <ul className="divide-y divide-slate-100">
        {rows.map((r) => {
          const isPayment = r.type === "payment";
          const isCreate = r.type === "create_account";
          const amount = isCreate ? r.starting_balance : r.amount;
          const asset = r.asset_type === "native" || isCreate ? "XLM" : r.asset_code;
          const incoming = isCreate ? r.account === address : r.to === address;
          const counter = isCreate
            ? r.funder
            : incoming
            ? r.from
            : r.to;

          return (
            <li key={r.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-800">
                  {incoming ? "Nhận từ" : "Gửi tới"}{" "}
                  {counter ? <AccountLink address={counter} /> : "—"}
                  {isCreate && <span className="text-slate-400"> (tạo ví)</span>}
                </p>
                <p className="text-xs text-slate-400">{when(r.created_at)}</p>
              </div>
              <div className="shrink-0 text-right">
                <p
                  className={`text-sm font-semibold ${
                    incoming ? "text-emerald-600" : "text-slate-800"
                  }`}
                >
                  {incoming ? "+" : "−"}
                  {amount} {asset}
                </p>
                {r.transaction_hash && (
                  <TxLink hash={r.transaction_hash}>xem tx</TxLink>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
