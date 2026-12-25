import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../services/api";

export default function PasswordReset() {
  const [params] = useSearchParams();
  const uid = params.get("uid") || "";
  const token = params.get("token") || "";
  const validLink = Boolean(uid && token);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const title = useMemo(() => validLink ? "Choose a new password" : "Reset your password", [validLink]);

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      if (validLink) {
        if (password !== confirm) throw new Error("Passwords do not match.");
        await api.post("/auth/password-reset/confirm/", { uid, token, new_password: password });
        setMessage("Password updated. You can now sign in.");
      } else {
        await api.post("/auth/password-reset/", { email });
        setMessage("If an account exists for that email, reset instructions will be sent.");
      }
    } catch (err) {
      setError(err.message || err.response?.data?.detail || "Unable to complete the request. Check the details and try again.");
    } finally { setBusy(false); }
  }

  return (
    <main className="app-shell grid min-h-screen place-items-center px-5 py-10">
      <form onSubmit={submit} className="w-full max-w-md">
        <div className="mb-6">
          <span className="page-head__rule" aria-hidden="true" />
          <p className="eyebrow">CampusMind AI · Account recovery</p>
          <h1 className="page-title mt-2.5">{title}</h1>
          <p className="lede">
            {validLink
              ? "Use at least 10 characters for your new password."
              : "Enter your account email to receive password reset instructions."}
          </p>
        </div>

        <div className="panel !p-6">
          {!validLink ? (
            <label className="form-label">
              Email
              <input className="field mt-1.5" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
          ) : (
            <>
              <label className="form-label">
                New password
                <input className="field mt-1.5" type="password" minLength={10} required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </label>
              <label className="form-label mt-4">
                Confirm password
                <input className="field mt-1.5" type="password" minLength={10} required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              </label>
            </>
          )}

          {error && <p role="alert" className="alert alert-error mt-4">{error}</p>}
          {message && <p role="status" className="alert alert-success mt-4">{message}</p>}

          <button disabled={busy} className="btn btn-primary btn-lg btn-block mt-6">
            {busy ? "Please wait…" : validLink ? "Update password" : "Send reset instructions"}
          </button>
        </div>

        <Link className="link mt-5 block text-center text-[13px]" to="/login">Back to sign in</Link>
      </form>
    </main>
  );
}
