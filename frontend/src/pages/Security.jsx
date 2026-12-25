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
    <main className="app-shell min-h-screen px-5 py-8 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-3xl">
        <Link to="/" className="link mb-6 inline-flex items-center gap-1.5 no-underline">
          <ArrowLeft size={15} aria-hidden="true" />Back to workspace
        </Link>

        <header className="page-head">
          <div>
            <span className="page-head__rule" aria-hidden="true" />
            <p className="eyebrow">Account security</p>
            <h1 className="page-title mt-2">Two-factor authentication</h1>
            <p className="lede">Require a one-time code from your phone in addition to your password.</p>
          </div>
          <span className={`badge ${enabled ? "badge-success" : ""}`}>
            {enabled ? <ShieldCheck size={12} /> : <ShieldOff size={12} />}
            {enabled ? "Protection on" : "Password only"}
          </span>
        </header>

        {error && <p role="alert" className="alert alert-error mb-5">{error}</p>}

        <section className="panel mb-5">
          <div className="flex items-start gap-3.5">
            <span className="icon-tile"><Smartphone size={19} strokeWidth={1.75} /></span>
            <div>
              <h2 className="section-title">Mobile sign-in</h2>
              <p className="section-sub">Add a number to sign in with it instead of your username. Include the country code, e.g. +91 98765 43210.</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <input
              aria-label="Mobile number"
              inputMode="tel"
              autoComplete="tel"
              maxLength={20}
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="+91 98765 43210"
              className="field w-64 max-w-full"
            />
            <button onClick={saveMobile} disabled={busy || mobile === (user?.mobile_number || "")} className="btn btn-primary">Save number</button>
            {user?.mobile_number && (
              <button
                onClick={() => { setMobile(""); run(() => api.patch("/auth/me/", { mobile_number: "" }), async () => { setMobile(""); await refreshUser(); }); }}
                disabled={busy}
                className="btn btn-secondary"
              >
                Remove
              </button>
            )}
          </div>
        </section>

        <section className="panel mb-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <span className={`icon-tile ${enabled ? "icon-tile--on" : "icon-tile--off"}`}>
                {enabled ? <ShieldCheck size={19} strokeWidth={1.75} /> : <ShieldOff size={19} strokeWidth={1.75} />}
              </span>
              <div>
                <h2 className="section-title">{enabled ? "Two-factor authentication is on" : "Two-factor authentication is off"}</h2>
                <p className="section-sub">
                  {enabled
                    ? `${user.two_factor_recovery_count ?? 0} unused recovery codes remain.`
                    : "Add an authenticator app for stronger account protection."}
                </p>
              </div>
            </div>
            {!enabled && !pending && (
              <button onClick={startSetup} disabled={busy} className="btn btn-primary">Set up</button>
            )}
          </div>

          {pending && (
            <div className="mt-6 border-t border-[var(--line-soft)] pt-6">
              <p className="text-[13.5px] font-semibold">1. Scan this QR code with your authenticator app</p>
              <div className="mt-4 flex flex-wrap items-start gap-5">
                <div className="qr-frame">
                  <QRCodeSVG value={pending.otpauth_url} size={150} level="M" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] text-[var(--ink-muted)]">Can't scan? Enter this key manually:</p>
                  <div className="mt-2 flex items-center gap-1.5">
                    <code className="code-inline min-w-0 flex-1 break-all">{pending.secret}</code>
                    <button type="button" aria-label="Copy secret key" onClick={() => copy(pending.secret)} className="btn-icon">
                      <Copy size={15} />
                    </button>
                  </div>
                  <p className="mt-3 text-[12px] leading-5 text-[var(--ink-muted)]">Store this key offline. Anyone who has it can generate your codes.</p>
                </div>
              </div>

              <p className="mt-6 text-[13.5px] font-semibold">2. Enter the 6-digit code to confirm</p>
              <div className="mt-3 flex flex-wrap gap-2.5">
                <input
                  aria-label="Confirmation code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={enableCode}
                  onChange={(e) => setEnableCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="000000"
                  className="field otp-field w-40 max-w-full"
                />
                <button onClick={enable} disabled={busy || enableCode.length !== 6} className="btn btn-primary">Enable two-factor</button>
              </div>
            </div>
          )}

          {enabled && (
            <div className="mt-6 border-t border-[var(--line-soft)] pt-6">
              <p className="text-[13.5px] font-semibold">Manage your second factor</p>
              <div className="mt-3 flex flex-wrap gap-2.5">
                <input
                  aria-label="Current authenticator code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={actionCode}
                  onChange={(e) => setActionCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="Current code"
                  className="field otp-field w-44 max-w-full"
                />
                <button onClick={regenerate} disabled={busy || actionCode.length !== 6} className="btn btn-secondary">New recovery codes</button>
                <button onClick={disable} disabled={busy || actionCode.length !== 6} className="btn btn-danger">Turn off</button>
              </div>
              <p className="mt-2.5 text-[12px] text-[var(--ink-muted)]">Both actions require a current code from your authenticator app.</p>
            </div>
          )}
        </section>

        {recoveryCodes.length > 0 && (
          <section className="panel">
            <div className="flex items-start gap-3">
              <span className="icon-tile"><KeyRound size={19} strokeWidth={1.75} /></span>
              <div>
                <h2 className="section-title">Save your recovery codes</h2>
                <p className="section-sub">Each works once if you lose your phone. They will not be shown again.</p>
              </div>
            </div>
            <div className="code-block mt-4 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
              {recoveryCodes.map((item) => <code key={item} className="break-all text-[13px]">{item}</code>)}
            </div>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button onClick={() => copy(recoveryCodes.join("\n"))} className="btn btn-secondary">
                <Copy size={15} />Copy all
              </button>
              <button onClick={() => setRecoveryCodes([])} className="btn btn-primary">
                <Check size={15} />I've saved them
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
