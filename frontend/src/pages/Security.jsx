import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, Copy, KeyRound, ShieldCheck, ShieldOff, Smartphone } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function Security() {
  const { user, refreshUser } = useAuth();
  const [pending, setPending] = useState(null);
  const [enableCode, setEnableCode] = useState("");
  const [actionCode, setActionCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [mobile, setMobile] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { setMobile(user?.mobile_number || ""); }, [user?.mobile_number]);

  async function run(request, onSuccess) {
    setBusy(true);
    setError("");
    try {
      const { data } = await request();
      await onSuccess(data);
    } catch (err) {
      const data = err.response?.data;
      const detail = data?.detail || Object.values(data || {})[0];
      setError(Array.isArray(detail) ? detail.join(", ") : detail || "The request could not be completed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const startSetup = () => run(
    () => api.post("/auth/2fa/setup/", {}),
    (data) => { setPending(data); setEnableCode(""); },
  );

  const enable = () => run(
    () => api.post("/auth/2fa/enable/", { code: enableCode }),
    async (data) => { await refreshUser(); setPending(null); setEnableCode(""); setRecoveryCodes(data.recovery_codes); },
  );

  const disable = () => run(
    () => api.post("/auth/2fa/disable/", { code: actionCode }),
    async () => { await refreshUser(); setActionCode(""); setRecoveryCodes([]); },
  );

  const regenerate = () => run(
    () => api.post("/auth/2fa/recovery-codes/", { code: actionCode }),
    (data) => { setActionCode(""); setRecoveryCodes(data.recovery_codes); },
  );

  const saveMobile = () => run(
    () => api.patch("/auth/me/", { mobile_number: mobile }),
    async (data) => { setMobile(data.mobile_number || ""); await refreshUser(); },
  );

  const copy = (text) => navigator.clipboard?.writeText(text);
  const enabled = Boolean(user?.two_factor_enabled);

  return (
    <main className="app-shell min-h-screen px-4 py-8 text-slate-900 sm:px-8">
      <div className="mx-auto max-w-3xl">
        <Link to="/" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-blue-600 hover:underline"><ArrowLeft size={15} />Back to workspace</Link>
        <div className="mb-7"><p className="text-sm font-medium text-blue-700">Account security</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">Two-factor authentication</h1><p className="mt-2 text-sm text-slate-500">Require a one-time code from your phone in addition to your password.</p></div>

        {error && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        <section className="panel mb-5">
          <div className="flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><Smartphone size={21} /></span><div><h2 className="font-semibold">Mobile sign-in</h2><p className="mt-1 text-xs text-slate-500">Add a number to sign in with it instead of your username. Include the country code, e.g. +91 98765 43210.</p></div></div>
          <div className="mt-4 flex flex-wrap gap-3"><input aria-label="Mobile number" inputMode="tel" autoComplete="tel" maxLength={20} value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="+91 98765 43210" className="field w-64" /><button onClick={saveMobile} disabled={busy || mobile === (user?.mobile_number || "")} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">Save number</button>{user?.mobile_number && <button onClick={() => { setMobile(""); run(() => api.patch("/auth/me/", { mobile_number: "" }), async (data) => { setMobile(""); await refreshUser(); }); }} disabled={busy} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60">Remove</button>}</div>
        </section>

        <section className="panel mb-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3"><span className={`grid h-11 w-11 place-items-center rounded-xl ${enabled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{enabled ? <ShieldCheck size={21} /> : <ShieldOff size={21} />}</span><div><h2 className="font-semibold">{enabled ? "Two-factor authentication is on" : "Two-factor authentication is off"}</h2><p className="mt-0.5 text-xs text-slate-500">{enabled ? `${user.two_factor_recovery_count ?? 0} unused recovery codes remain.` : "Add an authenticator app for stronger account protection."}</p></div></div>
            {!enabled && !pending && <button onClick={startSetup} disabled={busy} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">Set up</button>}
          </div>

          {pending && (
            <div className="mt-6 border-t border-slate-100 pt-6">
              <p className="text-sm font-semibold">1. Scan this QR code with your authenticator app</p>
              <div className="mt-4 flex flex-wrap items-start gap-5">
                <div className="rounded-xl border border-slate-200 bg-white p-3"><QRCodeSVG value={pending.otpauth_url} size={150} level="M" /></div>
                <div className="min-w-0 flex-1"><p className="text-xs text-slate-500">Can't scan? Enter this key manually:</p><div className="mt-2 flex items-center gap-2"><code className="min-w-0 break-all rounded-lg bg-slate-100 px-3 py-2 text-xs">{pending.secret}</code><button type="button" aria-label="Copy secret key" onClick={() => copy(pending.secret)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><Copy size={15} /></button></div><p className="mt-3 text-xs text-slate-500">Store this key offline. Anyone who has it can generate your codes.</p></div>
              </div>
              <p className="mt-6 text-sm font-semibold">2. Enter the 6-digit code to confirm</p>
              <div className="mt-3 flex flex-wrap gap-3"><input aria-label="Confirmation code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={enableCode} onChange={(e) => setEnableCode(e.target.value.replace(/\D/g, ""))} placeholder="000000" className="field w-40 text-center tracking-[.3em]" /><button onClick={enable} disabled={busy || enableCode.length !== 6} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">Enable two-factor</button></div>
            </div>
          )}

          {enabled && (
            <div className="mt-6 border-t border-slate-100 pt-6">
              <p className="text-sm font-semibold">Manage your second factor</p>
              <div className="mt-3 flex flex-wrap gap-3"><input aria-label="Current authenticator code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={actionCode} onChange={(e) => setActionCode(e.target.value.replace(/\D/g, ""))} placeholder="Current code" className="field w-44 text-center tracking-[.2em]" /><button onClick={regenerate} disabled={busy || actionCode.length !== 6} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60">New recovery codes</button><button onClick={disable} disabled={busy || actionCode.length !== 6} className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60">Turn off</button></div>
              <p className="mt-2 text-xs text-slate-500">Both actions require a current code from your authenticator app.</p>
            </div>
          )}
        </section>

        {recoveryCodes.length > 0 && (
          <section className="panel">
            <div className="flex items-center gap-3"><KeyRound size={19} className="text-blue-600" /><div><h2 className="font-semibold">Save your recovery codes</h2><p className="mt-1 text-xs text-slate-500">Each works once if you lose your phone. They will not be shown again.</p></div></div>
            <div className="mt-4 grid gap-2 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">{recoveryCodes.map((item) => <code key={item} className="text-sm tracking-wider text-slate-700">{item}</code>)}</div>
            <div className="mt-4 flex gap-3"><button onClick={() => copy(recoveryCodes.join("\n"))} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><Copy size={15} />Copy all</button><button onClick={() => setRecoveryCodes([])} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"><Check size={15} />I've saved them</button></div>
          </section>
        )}
      </div>
    </main>
  );
}
