import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useSupabaseAuth } from "../context/SupabaseAuthContext";

function safeRedirectPath(state) {
  const from = state?.from?.pathname;
  if (typeof from === "string" && from.startsWith("/") && !from.startsWith("//")) {
    return from;
  }
  return "/supabase";
}

export default function SupabaseLogin() {
  const {
    configured,
    user,
    loading,
    recoveryMode,
    signInWithPassword,
    signUp,
    resetPasswordForEmail,
    updatePassword,
  } = useSupabaseAuth();
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const initialMode = params.get("mode") === "recovery" ? "recovery" : "signin";
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const destination = safeRedirectPath(location.state);

  useEffect(() => {
    if (recoveryMode) {
      setMode("recovery");
    }
  }, [recoveryMode]);

  useEffect(() => {
    if (!loading && user && mode !== "recovery") {
      navigate(destination, { replace: true });
    }
  }, [loading, user, mode, destination, navigate]);

  function switchMode(nextMode) {
    setMode(nextMode);
    setError("");
    setMessage("");
    setPassword("");
    setConfirmPassword("");
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      if (mode === "signin") {
        await signInWithPassword(email.trim(), password);
        navigate(destination, { replace: true });
      } else if (mode === "signup") {
        if (password !== confirmPassword) {
          throw new Error("Passwords do not match.");
        }
        const data = await signUp(email.trim(), password);
        if (data?.session) {
          navigate(destination, { replace: true });
        } else {
          setMessage("Account created. Check your email to confirm your address before signing in.");
          setPassword("");
          setConfirmPassword("");
        }
      } else if (mode === "forgot") {
        await resetPasswordForEmail(email.trim());
        setMessage("If an account exists for that email, a password reset link has been sent.");
      } else if (mode === "recovery") {
        if (password !== confirmPassword) {
          throw new Error("Passwords do not match.");
        }
        await updatePassword(password);
        setMessage("Password updated. Redirecting to your account…");
        navigate("/supabase", { replace: true });
      }
    } catch (err) {
      setError(err?.message || "Unable to complete the request. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const titles = {
    signin: "Sign in with Supabase",
    signup: "Create an account",
    forgot: "Reset your password",
    recovery: "Choose a new password",
  };

  const subtitles = {
    signin: "Use your email and password to access protected Supabase routes.",
    signup: "Register a new account with email verification.",
    forgot: "Enter your email to receive a password recovery link.",
    recovery: "Set a new password (at least 8 characters) for your account.",
  };

  return (
    <main className="auth-shell">
      <section className="auth-brand-pane">
        <div className="relative z-[1] flex items-center gap-3">
          <span className="brand-mark" aria-hidden="true">C</span>
          <span>
            <span className="brand-wordmark">CampusMind</span>
            <span className="brand-sub">Supabase auth</span>
          </span>
        </div>

        <div className="auth-quote">
          <p className="eyebrow">Protected sessions</p>
          <h1>Verified access, <em>quietly handled.</em></h1>
          <p>Sign in, confirm your session server-side, and move straight to the workspace.</p>
        </div>

        <div className="auth-pane-foot">
          <span>Sessions are verified with Supabase Auth on every protected load</span>
          <ShieldCheck size={16} aria-hidden="true" />
        </div>
      </section>

      <section className="auth-form-pane">
        <form className="auth-card" onSubmit={submit}>
          <div className="mb-9 flex items-center gap-3 lg:hidden">
            <span className="brand-mark" aria-hidden="true">C</span>
            <span>
              <span className="block font-semibold leading-tight">CampusMind</span>
              <span className="block font-mono text-[9px] uppercase tracking-[0.18em] text-[var(--ink-muted)]">Supabase auth</span>
            </span>
          </div>

          <div className="mb-6">
            <p className="eyebrow mb-4">
              <ShieldCheck size={13} aria-hidden="true" />
              Supabase authentication
            </p>
            <h2 className="page-title">{titles[mode]}</h2>
            <p className="lede">{subtitles[mode]}</p>
          </div>

          {!configured && (
            <p role="alert" className="alert alert-warning mb-4">
              Supabase is not configured. Set <code>VITE_SUPABASE_URL</code> and{" "}
              <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in <code>frontend/.env.local</code>.
            </p>
          )}

          {mode !== "forgot" && mode !== "recovery" && (
            <div role="tablist" aria-label="Authentication mode" className="mb-6 grid grid-cols-2 border-b border-[var(--line)]">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signin"}
                onClick={() => switchMode("signin")}
                className={`-mb-px border-b-2 py-2.5 text-center text-[13px] transition ${mode === "signin" ? "border-[var(--accent)] font-semibold text-[var(--ink)]" : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]"}`}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                onClick={() => switchMode("signup")}
                className={`-mb-px border-b-2 py-2.5 text-center text-[13px] transition ${mode === "signup" ? "border-[var(--accent)] font-semibold text-[var(--ink)]" : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]"}`}
              >
                Sign up
              </button>
            </div>
          )}

          {mode !== "recovery" && (
            <>
              <label className="form-label mb-2" htmlFor="supabase-email">Email</label>
              <input
                id="supabase-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="field mb-4"
                placeholder="you@example.com"
              />
            </>
          )}

          {mode !== "forgot" && (
            <>
              <label className="form-label mb-2" htmlFor="supabase-password">
                {mode === "recovery" ? "New password" : "Password"}
              </label>
              <input
                id="supabase-password"
                type="password"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                minLength={mode === "signin" ? undefined : 8}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="field mb-4"
                placeholder={mode === "signin" ? "Enter your password" : "At least 8 characters"}
              />
            </>
          )}

          {(mode === "signup" || mode === "recovery") && (
            <>
              <label className="form-label mb-2" htmlFor="supabase-confirm-password">Confirm password</label>
              <input
                id="supabase-confirm-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="field mb-4"
                placeholder="Repeat your password"
              />
            </>
          )}

          {mode === "signin" && (
            <div className="mb-5 text-right">
              <button
                type="button"
                onClick={() => switchMode("forgot")}
                className="text-[13px] font-medium text-[var(--accent)] hover:underline"
              >
                Forgot password?
              </button>
            </div>
          )}

          {error && <p role="alert" className="alert alert-error mb-4">{error}</p>}
          {message && <p role="status" className="alert alert-success mb-4">{message}</p>}

          <button disabled={busy || !configured} className="btn btn-primary btn-lg btn-block">
            {busy
              ? "Please wait…"
              : mode === "signin"
                ? "Sign in"
                : mode === "signup"
                  ? "Create account"
                  : mode === "forgot"
                    ? "Send reset link"
                    : "Update password"}
            {!busy && <ArrowRight size={15} aria-hidden="true" />}
          </button>

          {(mode === "forgot" || mode === "recovery") && (
            <button
              type="button"
              onClick={() => switchMode("signin")}
              className="mt-4 flex w-full items-center justify-center gap-2 text-[13px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              Back to sign in
            </button>
          )}

          <p className="mt-6 border-t border-[var(--line-soft)] pt-5 text-center text-[13px] text-[var(--ink-muted)]">
            Campus ERP account?{" "}
            <Link to="/login" className="link">Sign in here</Link>
          </p>
        </form>
      </section>
    </main>
  );
}
