import { useState, useEffect } from "react";
import { Card, Field, Input, Button, Alert, Spinner, TxLink } from "./ui";
import { isTaken, registerHandle, registerPhone } from "../lib/contract";
import { hashPhone, isValidPhone, normalizePhone } from "../lib/phone";
import { friendly } from "../lib/errors";

const HANDLE_RE = /^[a-z0-9_]{3,20}$/;

function normalizeHandle(v) {
  return (v || "").toLowerCase().replace(/\s+/g, "");
}

export default function RegisterHandle({ address, onRegistered }) {
  const [mode, setMode] = useState("handle");
  const [handle, setHandle] = useState("");
  const [phone, setPhone] = useState("");
  const [checking, setChecking] = useState(false);
  const [taken, setTaken] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const normalized = normalizeHandle(handle);
  const validHandle = HANDLE_RE.test(normalized);

  useEffect(() => {
    if (mode !== "handle" || !validHandle) {
      setTaken(null);
      setChecking(false);
      return;
    }
    let cancelled = false;
    setChecking(true);
    const t = setTimeout(async () => {
      try {
        const res = await isTaken(address, normalized);
        if (!cancelled) setTaken(res);
      } catch {
        if (!cancelled) setTaken(null);
      } finally {
        if (!cancelled) setChecking(false);
      }
    }, 450);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [normalized, validHandle, mode, address]);

  async function submitHandle() {
    setBusy(true);
    setMsg(null);
    try {
      const { hash } = await registerHandle(address, normalized);
      setMsg({ type: "success", text: `Đăng ký @${normalized} thành công.`, hash });
      setHandle("");
      onRegistered && onRegistered();
    } catch (e) {
      setMsg({ type: "error", text: friendly(e) });
    } finally {
      setBusy(false);
    }
  }

  async function submitPhone() {
    setBusy(true);
    setMsg(null);
    try {
      const hashBytes = await hashPhone(phone);
      const { hash } = await registerPhone(address, hashBytes);
      setMsg({
        type: "success",
        text: `Đăng ký số ${normalizePhone(phone)} thành công.`,
        hash,
      });
      setPhone("");
      onRegistered && onRegistered();
    } catch (e) {
      setMsg({ type: "error", text: friendly(e) });
    } finally {
      setBusy(false);
    }
  }

  const canSubmitHandle = validHandle && taken === false && !busy && !checking;
  const canSubmitPhone = isValidPhone(phone) && !busy;

  return (
    <Card
      title="Đăng ký tên ví"
      subtitle="Gắn một cái tên dễ nhớ vào ví Stellar của bạn để người khác gửi tiền không cần địa chỉ dài."
    >
      <div className="mb-5 inline-flex rounded-xl bg-slate-100 p-1 text-sm">
        <button
          onClick={() => setMode("handle")}
          className={`rounded-lg px-3 py-1.5 font-medium ${
            mode === "handle" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
          }`}
        >
          @username
        </button>
        <button
          onClick={() => setMode("phone")}
          className={`rounded-lg px-3 py-1.5 font-medium ${
            mode === "phone" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
          }`}
        >
          Số điện thoại
        </button>
      </div>

      {mode === "handle" ? (
        <div className="space-y-4">
          <Field label="Tên người dùng" hint="3–20 ký tự: a–z, 0–9, dấu gạch dưới ( _ ).">
            <Input
              prefix="@"
              placeholder="sinbuilder"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
          </Field>

          {handle && !validHandle && (
            <p className="text-sm text-amber-600">
              Tên phải dài 3–20 ký tự và chỉ gồm a–z, 0–9, _.
            </p>
          )}
          {validHandle && checking && (
            <p className="flex items-center gap-2 text-sm text-slate-500">
              <Spinner /> Đang kiểm tra @{normalized}…
            </p>
          )}
          {validHandle && !checking && taken === true && (
            <p className="text-sm text-red-600">@{normalized} đã có người dùng.</p>
          )}
          {validHandle && !checking && taken === false && (
            <p className="text-sm text-emerald-600">@{normalized} còn trống — đăng ký được!</p>
          )}

          <Button onClick={submitHandle} disabled={!canSubmitHandle}>
            {busy ? <Spinner /> : null}
            {busy ? "Đang đăng ký…" : "Đăng ký @handle"}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <Field
            label="Số điện thoại"
            hint="Số được băm SHA-256 ngay trên máy bạn — chỉ mã băm 32 byte được lưu on-chain, không lưu số thật."
          >
            <Input
              type="tel"
              placeholder="0912345678"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </Field>
          {phone && !isValidPhone(phone) && (
            <p className="text-sm text-amber-600">Số điện thoại cần 8–15 chữ số.</p>
          )}
          <Button onClick={submitPhone} disabled={!canSubmitPhone}>
            {busy ? <Spinner /> : null}
            {busy ? "Đang đăng ký…" : "Đăng ký bằng SĐT"}
          </Button>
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
