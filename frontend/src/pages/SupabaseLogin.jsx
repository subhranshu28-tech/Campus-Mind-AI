import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, GraduationCap, ShieldCheck } from "lucide-react";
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
    <main className="app-shell grid min-h-screen lg:grid-cols-[1fr_0.85fr]">
      <section className="relative hidden overflow-hidden bg-[linear-gradient(145deg,#101b31,#1c2a4d_58%,#232c53)] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden="true" className="login-orb login-orb--one" />
        <div aria-hidden="true" className="login-orb login-orb--two" />
        <div className="relative flex items-center gap-3 content-enter">
          <span className="sidebar-brand-mark grid h-11 w-11 place-items-center rounded-xl">
            <GraduationCap size={24} />
          </span>
          <span className="font-semibold tracking-tight">
            CampusMind AI
            <span className="block text-xs font-normal tracking-[.2em] text-slate-400">
              SUPABASE AUTH
            </span>
          </span>
        </div>
        <div className="relative max-w-lg content-enter">
          <p className="mb-4 text-sm font-medium uppercase tracking-[.18em] text-emerald-300">
            Protected sessions
          </p>
          <h1 className="text-5xl font-semibold leading-tight tracking-tight">
            Verified access powered by Supabase.
          </h1>
          <p className="mt-6 max-w-md text-lg leading-8 text-slate-300">
            Sign in, verify your session server-side, and access protected routes seamlessly.
          </p>
        </div>
        <p className="relative text-sm text-slate-400">
          Sessions are verified with Supabase Auth on every protected load
        </p>
      </section>

      <section className="flex items-center justify-center px-5 py-10 sm:px-8">
        <form className="login-glass-card content-enter w-full max-w-[430px] p-6 sm:p-9" onSubmit={submit}>
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600 text-white">
              <GraduationCap size={22} />
            </span>
            <span className="font-semibold">CampusMind AI</span>
          </div>

          <div className="mb-6">
            <div className="glass-badge mb-4 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium text-emerald-700">
              <ShieldCheck size={14} />
              Supabase Authentication
            </div>
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900">
              {titles[mode]}
            </h2>
            <p className="mt-2 text-sm text-slate-500">{subtitles[mode]}</p>
          </div>

          {!configured && (
            <p role="alert" className="mb-4 rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
              Supabase is not configured. Set <code>VITE_SUPABASE_URL</code> and{" "}
              <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in <code>frontend/.env.local</code>.
            </p>
          )}

          {mode !== "forgot" && mode !== "recovery" && (
            <div role="tablist" aria-label="Authentication mode" className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-medium">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signin"}
                onClick={() => switchMode("signin")}
                className={`rounded-lg py-2 transition ${mode === "signin" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                onClick={() => switchMode("signup")}
                className={`rounded-lg py-2 transition ${mode === "signup" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
              >
                Sign up
              </button>
            </div>
          )}

          {mode !== "recovery" && (
            <>
              <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="supabase-email">
                Email
              </label>
              <input
                id="supabase-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="field mb-4"
                placeholder="you@example.com"
              />
            </>
          )}

          {mode !== "forgot" && (
            <>
              <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="supabase-password">
                {mode === "recovery" ? "New password" : "Password"}
              </label>
              <input
                id="supabase-password"
                type="password"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                minLength={mode === "signin" ? undefined : 8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="field mb-4"
                placeholder={mode === "signin" ? "Enter your password" : "At least 8 characters"}
              />
            </>
          )}

          {(mode === "signup" || mode === "recovery") && (
            <>
              <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="supabase-confirm-password">
                Confirm password
              </label>
              <input
                id="supabase-confirm-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="field mb-4"
                placeholder="Repeat your password"
              />
            </>
          )}

          {mode === "signin" && (
            <div className="mb-4 text-right">
              <button
                type="button"
                onClick={() => switchMode("forgot")}
                className="text-sm font-medium text-blue-600 hover:underline"
              >
                Forgot password?
              </button>
            </div>
          )}

          {error && (
            <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">
              {error}
            </p>
          )}
          {message && (
            <p role="status" className="mb-4 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
              {message}
            </p>
          )}

          <button
            disabled={busy || !configured}
            className="glass-button flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy
              ? "Please wait…"
              : mode === "signin"
                ? "Sign in"
                : mode === "signup"
                  ? "Create account"
                  : mode === "forgot"
                    ? "Send reset link"
                    : "Update password"}
            {!busy && <ArrowRight size={16} />}
          </button>

          {(mode === "forgot" || mode === "recovery") && (
            <button
              type="button"
              onClick={() => switchMode("signin")}
              className="mt-4 flex w-full items-center justify-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-700"
            >
              <ArrowLeft size={15} />
              Back to sign in
            </button>
          )}

          <p className="mt-6 text-center text-sm text-slate-500">
            Campus ERP account?{" "}
            <Link to="/login" className="font-semibold text-blue-600 hover:underline">
              Sign in here
            </Link>
          </p>
        </form>
      </section>
    </main>
  );
}
