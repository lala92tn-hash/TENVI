import { txUrl, accountUrl } from "../config";

/** Shorten an address like GABC…WXYZ for display. */
export function shortAddr(addr, lead = 4, tail = 4) {
  if (!addr) return "";
  if (addr.length <= lead + tail + 1) return addr;
  return `${addr.slice(0, lead)}…${addr.slice(-tail)}`;
}

export function Card({ title, subtitle, children, className = "" }) {
  return (
    <section className={`rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 p-6 ${className}`}>
      {title && <h2 className="text-lg font-semibold text-slate-900">{title}</h2>}
      {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      <div className={title ? "mt-4" : ""}>{children}</div>
    </section>
  );
}

export function Button({ children, variant = "primary", className = "", ...props }) {
  const styles = {
    primary:
      "bg-brand-600 text-white hover:bg-brand-700 disabled:bg-brand-600/50",
    ghost:
      "bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 disabled:opacity-50",
    danger:
      "bg-red-600 text-white hover:bg-red-700 disabled:bg-red-600/50",
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition disabled:cursor-not-allowed ${styles[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  );
}

export function Input({ prefix, className = "", ...props }) {
  return (
    <div className="mt-1 flex items-stretch">
      {prefix && (
        <span className="inline-flex items-center rounded-l-xl border border-r-0 border-slate-300 bg-slate-50 px-3 text-slate-500">
          {prefix}
        </span>
      )}
      <input
        className={`w-full border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 ${
          prefix ? "rounded-r-xl" : "rounded-xl"
        } ${className}`}
        {...props}
      />
    </div>
  );
}

export function Spinner({ className = "" }) {
  return (
    <span
      className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
      aria-hidden="true"
    />
  );
}

export function Alert({ type = "info", children }) {
  const styles = {
    info: "bg-blue-50 text-blue-800 ring-blue-200",
    success: "bg-emerald-50 text-emerald-800 ring-emerald-200",
    error: "bg-red-50 text-red-800 ring-red-200",
    warn: "bg-amber-50 text-amber-900 ring-amber-200",
  };
  return (
    <div className={`rounded-xl px-4 py-3 text-sm ring-1 ${styles[type]}`}>{children}</div>
  );
}

export function TxLink({ hash, children }) {
  return (
    <a
      href={txUrl(hash)}
      target="_blank"
      rel="noreferrer"
      className="font-mono text-brand-600 underline decoration-dotted hover:text-brand-700"
    >
      {children || shortAddr(hash, 8, 8)}
    </a>
  );
}

export function AccountLink({ address, children }) {
  return (
    <a
      href={accountUrl(address)}
      target="_blank"
      rel="noreferrer"
      className="font-mono text-brand-600 underline decoration-dotted hover:text-brand-700"
    >
      {children || shortAddr(address, 6, 6)}
    </a>
  );
}
