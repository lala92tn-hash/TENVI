import { useState, useEffect, useCallback } from "react";
import { Button, Alert, Spinner, shortAddr, AccountLink } from "./components/ui";
import RegisterHandle from "./components/RegisterHandle";
import SendMoney from "./components/SendMoney";
import TransactionHistory from "./components/TransactionHistory";
import MyProfile from "./components/MyProfile";
import {
  hasFreighter,
  connect,
  getConnectedAddress,
  getWalletNetwork,
} from "./lib/freighter";
import { getHandle } from "./lib/contract";
import { IS_CONFIGURED, CONTRACT_ID, NETWORK_PASSPHRASE, shortHash } from "./config";

const TABS = [
  { id: "send", label: "Gửi tiền" },
  { id: "register", label: "Đăng ký" },
  { id: "history", label: "Lịch sử" },
  { id: "profile", label: "Hồ sơ" },
];

export default function App() {
  const [address, setAddress] = useState(null);
  const [handle, setHandle] = useState(null);
  const [tab, setTab] = useState("send");
  const [connecting, setConnecting] = useState(false);
  const [installed, setInstalled] = useState(true);
  const [netWarn, setNetWarn] = useState(null);
  const [error, setError] = useState(null);

  const refreshHandle = useCallback(
    async (addr) => {
      const a = addr || address;
      if (!a || !IS_CONFIGURED) return;
      try {
        setHandle(await getHandle(a, a));
      } catch {
        /* ignore resolve errors in header */
      }
    },
    [address]
  );

  async function checkNetwork() {
    try {
      const net = await getWalletNetwork();
      if (net.networkPassphrase && net.networkPassphrase !== NETWORK_PASSPHRASE) {
        setNetWarn(net.network || "mạng khác");
      } else {
        setNetWarn(null);
      }
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    (async () => {
      const ok = await hasFreighter();
      setInstalled(ok);
      if (!ok) return;
      const addr = await getConnectedAddress();
      if (addr) {
        setAddress(addr);
        checkNetwork();
        refreshHandle(addr);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onConnect() {
    setConnecting(true);
    setError(null);
    try {
      const addr = await connect();
      setAddress(addr);
      await checkNetwork();
      await refreshHandle(addr);
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setConnecting(false);
    }
  }

  function disconnect() {
    setAddress(null);
    setHandle(null);
    setNetWarn(null);
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-lg font-bold text-white">
              T
            </div>
            <div>
              <p className="text-base font-semibold leading-tight text-slate-900">TênVí</p>
              <p className="text-xs leading-tight text-slate-400">
                Gửi tiền bằng @tên · Stellar Testnet
              </p>
            </div>
          </div>

          {address ? (
            <div className="flex items-center gap-3">
              <div className="text-right">
                {handle && (
                  <p className="text-sm font-semibold text-brand-700">@{handle}</p>
                )}
                <p className="font-mono text-xs text-slate-500">{shortAddr(address, 4, 4)}</p>
              </div>
              <Button variant="ghost" onClick={disconnect}>
                Ngắt
              </Button>
            </div>
          ) : (
            <Button onClick={onConnect} disabled={connecting || !installed}>
              {connecting ? <Spinner /> : null}
              {connecting ? "Đang kết nối…" : "Kết nối Freighter"}
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6">
        {!IS_CONFIGURED && (
          <div className="mb-4">
            <Alert type="warn">
              Chưa cấu hình <b>VITE_CONTRACT_ID</b>. Hãy deploy contract (xem README /
              scripts/deploy.sh) rồi điền CONTRACT_ID vào <code>frontend/.env</code> và chạy
              lại.
            </Alert>
          </div>
        )}

        {!installed && (
          <div className="mb-4">
            <Alert type="error">
              Không tìm thấy ví Freighter. Cài tiện ích tại{" "}
              <a className="underline" href="https://www.freighter.app/" target="_blank" rel="noreferrer">
                freighter.app
              </a>{" "}
              rồi tải lại trang.
            </Alert>
          </div>
        )}

        {netWarn && (
          <div className="mb-4">
            <Alert type="warn">
              Freighter đang ở mạng <b>{netWarn}</b>. Hãy chuyển sang <b>Testnet</b> để dùng
              TênVí.
            </Alert>
          </div>
        )}

        {error && (
          <div className="mb-4">
            <Alert type="error">{error}</Alert>
          </div>
        )}

        {!address ? (
          <div className="rounded-2xl bg-white p-10 text-center shadow-sm ring-1 ring-slate-200">
            <h1 className="text-2xl font-bold text-slate-900">
              Địa chỉ ví dài 56 ký tự? Quên đi.
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-slate-500">
              TênVí cho phép bạn đăng ký một cái tên dễ nhớ như <b>@sinbuilder</b> hoặc số điện
              thoại, rồi nhận/gửi tiền trên Stellar mà không cần gõ địa chỉ ví. Kết nối
              Freighter để bắt đầu.
            </p>
            <div className="mt-6">
              <Button onClick={onConnect} disabled={connecting || !installed}>
                {connecting ? <Spinner /> : null}
                {connecting ? "Đang kết nối…" : "Kết nối Freighter"}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <nav className="mb-5 flex gap-1 rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    tab === t.id
                      ? "bg-brand-600 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </nav>

            {tab === "send" && <SendMoney address={address} onSent={() => setTab("history")} />}
            {tab === "register" && (
              <RegisterHandle address={address} onRegistered={() => refreshHandle(address)} />
            )}
            {tab === "history" && <TransactionHistory address={address} />}
            {tab === "profile" && (
              <MyProfile address={address} onChanged={() => refreshHandle(address)} />
            )}
          </>
        )}

        <footer className="mt-10 text-center text-xs text-slate-400">
          <p>
            Contract:{" "}
            {CONTRACT_ID ? (
              <span className="font-mono">{shortHash(CONTRACT_ID)}</span>
            ) : (
              "chưa deploy"
            )}{" "}
            · Stellar Testnet · TênVí © 2026
          </p>
        </footer>
      </main>
    </div>
  );
}
