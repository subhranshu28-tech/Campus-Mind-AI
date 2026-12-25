import { useState } from "react";
import { ArrowLeft, ArrowRight, GraduationCap, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Link } from "react-router-dom";

export default function Login() {
  const { login, verifyTwoFactor } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState("");
  const [code, setCode] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (challenge) {
        await verifyTwoFactor(challenge, code, useRecovery ? recoveryCode : "");
      } else {
        const result = await login(identifier, password);
        if (result?.two_factor_required) setChallenge(result.challenge);
      }
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to sign in. Check your credentials and try again.");
    } finally {
      setBusy(false);
    }
  }

  function cancelChallenge() {
    setChallenge("");
    setCode("");
    setRecoveryCode("");
    setUseRecovery(false);
    setError("");
  }

  return (
    <main className="auth-shell">
      <section className="auth-brand-pane">
        <div className="relative z-[1] flex items-center gap-3">
          <span className="brand-mark" aria-hidden="true">C</span>
          <span>
            <span className="brand-wordmark">CampusMind</span>
            <span className="brand-sub">Campus workspace</span>
          </span>
        </div>

        <div className="auth-quote">
          <p className="eyebrow">One campus · Connected</p>
          <h1>A calmer way to run a <em>campus.</em></h1>
          <p>Academic operations, people, and campus teams in one secure workspace — from timetables to the registrar&rsquo;s desk.</p>
        </div>

        <div className="auth-pane-foot">
          <span>Secure access for your campus community</span>
          <ShieldCheck size={16} aria-hidden="true" />
        </div>
      </section>

      <section className="auth-form-pane">
        <form className="auth-card" onSubmit={submit}>
          <div className="mb-9 flex items-center gap-3 lg:hidden">
            <span className="brand-mark" aria-hidden="true">C</span>
            <span>
              <span className="block font-semibold leading-tight">CampusMind</span>
              <span className="block font-mono text-[9px] uppercase tracking-[0.18em] text-[var(--ink-muted)]">Campus workspace</span>
            </span>
          </div>

          <div className="mb-8">
            <p className="eyebrow mb-4">
              <GraduationCap size={13} aria-hidden="true" />
              {challenge ? "Two-factor verification" : "Authorized campus access"}
            </p>
            <h2 className="page-title">{challenge ? "Verify it's you" : "Welcome back"}</h2>
            <p className="lede">
              {challenge ? "Enter the 6-digit code from your authenticator app." : "Sign in with your campus account to continue."}
            </p>
          </div>

          {challenge ? (
            <>
              <label className="form-label mb-2" htmlFor="otp">
                {useRecovery ? "Recovery code" : "Authenticator code"}
              </label>
              <input
                id="otp"
                autoFocus
                inputMode={useRecovery ? "text" : "numeric"}
                autoComplete="one-time-code"
                maxLength={useRecovery ? 13 : 6}
                required
                value={useRecovery ? recoveryCode : code}
                onChange={(event) => (useRecovery ? setRecoveryCode(event.target.value.toUpperCase()) : setCode(event.target.value.replace(/\D/g, "")))}
                className={`field otp-field mb-3 ${useRecovery ? "!tracking-[0.14em]" : ""}`}
                placeholder={useRecovery ? "XXXXXX-XXXXXX" : "000000"}
              />
              <button
                type="button"
                onClick={() => { setUseRecovery(!useRecovery); setCode(""); setRecoveryCode(""); setError(""); }}
                className="mb-5 text-[13px] font-medium text-[var(--accent)] hover:underline"
              >
                {useRecovery ? "Use an authenticator code" : "Use a recovery code"}
              </button>
            </>
          ) : (
            <>
              <label className="form-label mb-2" htmlFor="identifier">Mobile number or username</label>
              <input id="identifier" autoComplete="username" required value={identifier} onChange={(event) => setIdentifier(event.target.value)} className="field mb-5" placeholder="Enter mobile number or username" />
              <label className="form-label mb-2" htmlFor="password">Password</label>
              <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="field mb-4" placeholder="Enter your password" />
              <div className="mb-5 text-right">
                <Link to="/password-reset" className="text-[13px] font-medium text-[var(--accent)] hover:underline">Forgot password?</Link>
              </div>
            </>
          )}

          {error && <p role="alert" className="alert alert-error mb-4">{error}</p>}

          <button disabled={busy} className="btn btn-primary btn-lg btn-block">
            {busy ? "Signing in…" : challenge ? "Verify and sign in" : "Sign in"}
            {!busy && <ArrowRight size={15} aria-hidden="true" />}
          </button>

          {challenge && (
            <button type="button" onClick={cancelChallenge} className="mt-4 flex w-full items-center justify-center gap-2 text-[13px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]">
              <ArrowLeft size={15} aria-hidden="true" />Back to sign in
            </button>
          )}

          <p className="mt-6 text-center text-xs leading-5 text-[var(--ink-faint)]">
            Access is managed by your campus administrator. Contact them if you need help signing in.
          </p>

          {!challenge && (
            <div className="mt-6 space-y-2 border-t border-[var(--line-soft)] pt-5 text-center text-[13px] text-[var(--ink-muted)]">
              <p>
                Register a new college?{" "}
                <Link to="/register-college" className="link">Create a workspace</Link>
              </p>
              <p>
                Have a Supabase account?{" "}
                <Link to="/supabase-login" className="link">Sign in with Supabase</Link>
              </p>
            </div>
          )}
        </form>
      </section>
    </main>
  );
}
