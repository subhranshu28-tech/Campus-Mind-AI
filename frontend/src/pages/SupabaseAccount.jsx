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

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-5 py-10">
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
          <ShieldCheck size={14} />
          Protected Supabase Route
        </div>
        <h1 className="text-2xl font-semibold text-slate-900">Supabase Account</h1>
        <p className="mt-1 text-sm text-slate-500">
          This page is guarded by <code>ProtectedRoute</code> and verified via{" "}
          <code>supabase.auth.getUser()</code>.
        </p>

        <dl className="mt-6 space-y-3 rounded-xl bg-slate-50 p-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Email</dt>
            <dd className="font-medium text-slate-900 break-all">{user?.email || "—"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">User ID</dt>
            <dd className="font-mono text-xs text-slate-700 break-all">{user?.id || "—"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">App role</dt>
            <dd className="font-medium text-slate-900">{role || "authenticated"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Email confirmed</dt>
            <dd className="font-medium text-slate-900">
              {user?.email_confirmed_at ? "Yes" : "Pending"}
            </dd>
          </div>
        </dl>

        {status && (
          <p role="status" className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {status}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={handleVerify}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw size={15} />
            Verify session
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            <LogOut size={15} />
            Sign out
          </button>
        </div>

        <p className="mt-6 text-sm text-slate-500">
          <Link to="/login" className="font-medium text-blue-600 hover:underline">
            Go to Campus ERP login
          </Link>
        </p>
      </section>
    </main>
  );
}
