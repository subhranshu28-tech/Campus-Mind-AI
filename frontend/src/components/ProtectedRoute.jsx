import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useSupabaseAuth } from "../context/SupabaseAuthContext";

function LoadingScreen({ message }) {
  return (
    <div className="grid min-h-screen place-items-center text-sm text-slate-500">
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
        <main className="grid min-h-screen place-items-center bg-slate-50 px-5 py-10">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
            <h1 className="text-xl font-semibold text-slate-900">Access restricted</h1>
            <p className="mt-2 text-sm text-slate-500">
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
