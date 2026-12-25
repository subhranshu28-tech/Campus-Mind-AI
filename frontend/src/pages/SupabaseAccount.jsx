import { useState } from "react";
import { LogOut, RefreshCw, ShieldCheck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useSupabaseAuth } from "../context/SupabaseAuthContext";

export default function SupabaseAccount() {
  const { user, role, refreshUser, signOut } = useSupabaseAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleVerify() {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const verified = await refreshUser();
      setStatus(verified ? "Session verified with Supabase Auth." : "No active session found.");
    } catch (err) {
      setError(err?.message || "Unable to verify your session.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    setError("");
    try {
      await signOut();
      navigate("/supabase-login", { replace: true });
    } catch (err) {
      setError(err?.message || "Sign out failed.");
      setBusy(false);
    }
  }

  const rows = [
    { label: "Email", value: user?.email || "—", mono: false },
    { label: "User ID", value: user?.id || "—", mono: true },
    { label: "App role", value: role || "authenticated", mono: false },
    { label: "Email confirmed", value: user?.email_confirmed_at ? "Yes" : "Pending", mono: false },
  ];

  return (
    <main className="app-shell grid min-h-screen place-items-center px-5 py-10">
      <section className="w-full max-w-lg">
        <div className="mb-7">
          <span className="page-head__rule" aria-hidden="true" />
          <p className="eyebrow">
            <ShieldCheck size={13} aria-hidden="true" />
            Protected Supabase Route
          </p>
          <h1 className="page-title mt-2.5">Supabase Account</h1>
          <p className="lede">
            This page is guarded by <code className="mono text-[var(--ink-soft)]">ProtectedRoute</code> and verified via{" "}
            <code className="mono text-[var(--ink-soft)]">supabase.auth.getUser()</code>.
          </p>
        </div>

        <dl className="panel panel-flush divide-y divide-[var(--line-soft)]">
          {rows.map((row) => (
            <div key={row.label} className="flex items-start justify-between gap-4 px-5 py-3.5">
              <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">{row.label}</dt>
              <dd className={`break-all text-right text-[13px] font-medium text-[var(--ink)] ${row.mono ? "font-mono text-[11.5px] font-normal" : ""}`}>
                {row.value}
              </dd>
            </div>
          ))}
        </dl>

        {status && <p role="status" className="alert alert-success mt-4">{status}</p>}
        {error && <p role="alert" className="alert alert-error mt-4">{error}</p>}

        <div className="mt-6 flex flex-wrap gap-2.5">
          <button type="button" disabled={busy} onClick={handleVerify} className="btn btn-secondary">
            <RefreshCw size={15} />
            Verify session
          </button>
          <button type="button" disabled={busy} onClick={handleSignOut} className="btn btn-primary">
            <LogOut size={15} />
            Sign out
          </button>
        </div>

        <p className="mt-6 border-t border-[var(--line-soft)] pt-5 text-[13px] text-[var(--ink-muted)]">
          <Link to="/login" className="link">Go to Campus ERP login</Link>
        </p>
      </section>
    </main>
  );
}
