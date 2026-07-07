import { useState } from "react";
import {
  Card,
  Field,
  Input,
  Button,
  Alert,
  Spinner,
  AccountLink,
  TxLink,
} from "./ui";
import { resolveHandle, resolvePhone } from "../lib/contract";
import { sendXlm } from "../lib/payment";
import { hashPhone, isValidPhone, normalizePhone } from "../lib/phone";
import { friendly } from "../lib/errors";

export default function SendMoney({ address, onSent }) {
  const [mode, setMode] = useState("handle");
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [resolving, setResolving] = useState(false);
  const [resolved, setResolved] = useState(null);
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState(null);

  async function doResolve() {
    setResolving(true);
    setMsg(null);
    setResolved(null);
    try {
      let addr = null;
      let label = "";
      if (mode === "handle") {
        const h = recipient.replace(/^@/, "").toLowerCase().trim();
        label = "@" + h;
        addr = await resolveHandle(address, h);
      } else {
        label = normalizePhone(recipient);
        const hashBytes = await hashPhone(recipient);
        addr = await resolvePhone(address, hashBytes);
      }
      if (!addr) {
        setMsg({
          type: "error",
          text: `Không tìm thấy ${label} — người nhận chưa đăng ký TênVí.`,
        });
      } else {
        setResolved({ label, addr });
      }
    } catch (e) {
      setMsg({ type: "error", text: friendly(e) });
    } finally {
      setResolving(false);
    }
  }

  async function doSend() {
    setSending(true);
    setMsg(null);
    try {
      const hash = await sendXlm(address, resolved.addr, amount, note);
      setMsg({ type: "success", text: `Đã gửi ${amount} XLM tới ${resolved.label}.`, hash });
      setResolved(null);
      setRecipient("");
      setAmount("");
      setNote("");
      onSent && onSent();
    } catch (e) {
      setMsg({ type: "error", text: friendly(e) });
    } finally {
      setSending(false);
    }
  }

  const amountValid = Number(amount) > 0;
  const recipientValid =
    mode === "handle"
      ? recipient.replace(/^@/, "").trim().length >= 3
      : isValidPhone(recipient);

  return (
    <Card
      title="Gửi tiền"
      subtitle="Gõ @tên hoặc số điện thoại của người nhận — TênVí tự tra ra địa chỉ ví đúng."
    >
      <div className="mb-5 inline-flex rounded-xl bg-slate-100 p-1 text-sm">
        <button
          onClick={() => {
            setMode("handle");
            setResolved(null);
          }}
          className={`rounded-lg px-3 py-1.5 font-medium ${
            mode === "handle" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
          }`}
        >
          @username
        </button>
        <button
          onClick={() => {
            setMode("phone");
            setResolved(null);
          }}
          className={`rounded-lg px-3 py-1.5 font-medium ${
            mode === "phone" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
          }`}
        >
          Số điện thoại
        </button>
      </div>

      <div className="space-y-4">
        <Field label="Người nhận">
          <Input
            prefix={mode === "handle" ? "@" : "📱"}
            placeholder={mode === "handle" ? "lananh" : "0912345678"}
            value={recipient}
            onChange={(e) => {
              setRecipient(e.target.value);
              setResolved(null);
            }}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Số tiền (XLM)">
            <Input
              type="number"
              min="0"
              step="0.0000001"
              placeholder="10"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field label="Ghi chú (tuỳ chọn)" hint="Tối đa 28 ký tự, lưu vào memo giao dịch.">
            <Input
              placeholder="Trả tiền cà phê"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
        </div>

        {!resolved && (
          <Button onClick={doResolve} disabled={!recipientValid || resolving}>
            {resolving ? <Spinner /> : null}
            {resolving ? "Đang tra cứu…" : "Tra cứu người nhận"}
          </Button>
        )}
      </div>

      {resolved && (
        <div className="mt-5 rounded-xl bg-brand-50 p-4 ring-1 ring-brand-100">
          <p className="text-sm text-slate-600">Bạn sắp gửi</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">
            {amountValid ? `${amount} XLM` : "— XLM"}
          </p>
          <p className="mt-2 text-sm text-slate-700">
            tới <span className="font-semibold">{resolved.label}</span> — địa chỉ{" "}
            <AccountLink address={resolved.addr} />
          </p>
          <p className="mt-1 break-all font-mono text-xs text-slate-400">{resolved.addr}</p>

          <div className="mt-4 flex gap-3">
            <Button onClick={doSend} disabled={!amountValid || sending}>
              {sending ? <Spinner /> : null}
              {sending ? "Đang gửi…" : "Xác nhận & gửi"}
            </Button>
            <Button variant="ghost" onClick={() => setResolved(null)} disabled={sending}>
              Đổi người nhận
            </Button>
          </div>
        </div>
      )}

      {msg && (
        <div className="mt-5">
          <Alert type={msg.type}>
            {msg.text}
            {msg.hash && (
              <>
                {" "}
                Tx: <TxLink hash={msg.hash} />
              </>
            )}
          </Alert>
        </div>
      )}
    </Card>
  );
}
