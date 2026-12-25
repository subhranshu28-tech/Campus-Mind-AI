import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useSupabaseAuth } from "../context/SupabaseAuthContext";

function LoadingScreen({ message }) {
  return (
    <div className="grid min-h-screen place-items-center bg-[var(--paper)] px-6 text-center font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
      {message}
    </div>
  );
}

/**
 * Route guard supporting both existing Django campus JWT sessions (default)
 * and Supabase Auth sessions (`require="supabase"`).
 *
 * When `allowedRoles` is provided for a Supabase route, roles are checked
 * strictly against `app_metadata.role` (never user-editable `user_metadata`).
 */
export default function ProtectedRoute({
  children,
  require = "campus",
  redirectTo,
  allowedRoles,
  loadingMessage,
}) {
  const location = useLocation();
  const campusAuth = useAuth();
  const supabaseAuth = useSupabaseAuth();

  if (require === "supabase") {
    if (supabaseAuth.loading) {
      return <LoadingScreen message={loadingMessage || "Verifying your session…"} />;
    }
    if (!supabaseAuth.user) {
      return (
        <Navigate
          to={redirectTo || "/supabase-login"}
          state={{ from: location }}
          replace
        />
      );
    }
    if (
      Array.isArray(allowedRoles) &&
      allowedRoles.length > 0 &&
      !allowedRoles.includes(supabaseAuth.role)
    ) {
      return (
        <main className="grid min-h-screen place-items-center bg-[var(--paper)] px-5 py-10">
          <div className="panel w-full max-w-md text-center !p-8">
            <span className="page-head__rule mx-auto" aria-hidden="true" />
            <p className="eyebrow justify-center">CampusMind AI · Access</p>
            <h1 className="page-title mt-3">Access restricted</h1>
            <p className="lede mx-auto mt-2.5">
              Your account does not have permission to view this page.
            </p>
          </div>
        </main>
      );
    }
    return children;
  }

  if (campusAuth.checking) {
    return <LoadingScreen message={loadingMessage || "Loading your campus workspace…"} />;
  }
  if (!campusAuth.user) {
    return (
      <Navigate
        to={redirectTo || "/login"}
        state={{ from: location }}
        replace
      />
    );
  }
  return children;
}
