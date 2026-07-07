import { useState, useEffect } from "react";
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
import { getHandle, updateHandle, unregisterHandle } from "../lib/contract";
import { loadBalance } from "../lib/payment";
import { isClassicAddress } from "../lib/payment";
import { friendly } from "../lib/errors";

export default function MyProfile({ address, onChanged }) {
  const [handle, setHandleState] = useState(undefined); // undefined=loading, null=none
  const [balance, setBalance] = useState(null);
  const [newAddr, setNewAddr] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);

  async function refresh() {
    try {
      const [h, b] = await Promise.all([
        getHandle(address, address),
        loadBalance(address),
      ]);
      setHandleState(h || null);
      setBalance(b);
    } catch (e) {
      setMsg({ type: "error", text: friendly(e) });
      setHandleState(null);
    }
  }

  useEffect(() => {
    if (address) refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address]);

  async function doTransfer() {
    setBusy("transfer");
    setMsg(null);
    try {
      const { hash } = await updateHandle(address, handle, newAddr.trim());
      setMsg({ type: "success", text: `Đã chuyển @${handle} sang ví mới.`, hash });
      setNewAddr("");
      await refresh();
      onChanged && onChanged();
    } catch (e) {
      setMsg({ type: "error", text: friendly(e) });
    } finally {
      setBusy("");
    }
  }

  async function doUnregister() {
    setBusy("unregister");
    setMsg(null);
    try {
      const { hash } = await unregisterHandle(address, handle);
      setMsg({ type: "success", text: `Đã gỡ đăng ký @${handle}.`, hash });
      await refresh();
      onChanged && onChanged();
    } catch (e) {
      setMsg({ type: "error", text: friendly(e) });
    } finally {
      setBusy("");
    }
  }

  return (
    <Card title="Hồ sơ của tôi" subtitle="Tên ví, số dư và các thao tác quản lý tên.">
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl bg-slate-50 p-4">
          <dt className="text-xs uppercase tracking-wide text-slate-400">Tên ví</dt>
          <dd className="mt-1 text-lg font-semibold text-slate-900">
            {handle === undefined ? "…" : handle ? `@${handle}` : "Chưa có"}
          </dd>
        </div>
        <div className="rounded-xl bg-slate-50 p-4">
          <dt className="text-xs uppercase tracking-wide text-slate-400">Số dư</dt>
          <dd className="mt-1 text-lg font-semibold text-slate-900">
            {balance === null ? "…" : `${balance} XLM`}
          </dd>
        </div>
        <div className="rounded-xl bg-slate-50 p-4">
          <dt className="text-xs uppercase tracking-wide text-slate-400">Địa chỉ ví</dt>
          <dd className="mt-1 text-sm">
            <AccountLink address={address} />
          </dd>
        </div>
      </dl>

      {handle === null && (
        <div className="mt-5">
          <Alert type="info">
            Ví này chưa gắn tên nào. Sang tab <b>Đăng ký</b> để tạo một cái tên dễ nhớ.
          </Alert>
        </div>
      )}

      {handle && (
        <div className="mt-6 space-y-6">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">
              Chuyển @{handle} sang ví khác
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Trỏ tên của bạn tới một địa chỉ ví Stellar mới (ví dụ khi đổi ví). Cần chữ ký
              của ví hiện tại.
            </p>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
              <Input
                className="font-mono"
                placeholder="G... địa chỉ ví mới"
                value={newAddr}
                onChange={(e) => setNewAddr(e.target.value)}
              />
              <Button
                onClick={doTransfer}
                disabled={!isClassicAddress(newAddr.trim()) || busy === "transfer"}
              >
                {busy === "transfer" ? <Spinner /> : null}
                {busy === "transfer" ? "Đang chuyển…" : "Chuyển tên"}
              </Button>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-5">
            <h3 className="text-sm font-semibold text-slate-800">Gỡ đăng ký tên</h3>
            <p className="mt-1 text-xs text-slate-500">
              Giải phóng @{handle} để người khác có thể đăng ký. Không thể hoàn tác.
            </p>
            <div className="mt-3">
              <Button variant="danger" onClick={doUnregister} disabled={busy === "unregister"}>
                {busy === "unregister" ? <Spinner /> : null}
                {busy === "unregister" ? "Đang gỡ…" : `Gỡ đăng ký @${handle}`}
              </Button>
            </div>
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
