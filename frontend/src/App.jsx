import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { SupabaseAuthProvider } from "./context/SupabaseAuthContext";
import ErrorBoundary from "./components/ErrorBoundary";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import PasswordReset from "./pages/PasswordReset";
import CollegeRegistration from "./pages/CollegeRegistration";
import SupabaseLogin from "./pages/SupabaseLogin";
import SupabaseAccount from "./pages/SupabaseAccount";

const Dashboard = lazy(() => import("./pages/Dashboard"));
const AIAssistant = lazy(() => import("./pages/AIAssistant"));
const Security = lazy(() => import("./pages/Security"));

function AppRoutes() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/register-college" element={user ? <Navigate to="/" replace /> : <CollegeRegistration />} />
      <Route path="/password-reset" element={<PasswordReset />} />
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/supabase-login" element={<SupabaseLogin />} />
      <Route path="/supabase" element={<ProtectedRoute require="supabase" loadingMessage="Verifying your Supabase session…"><SupabaseAccount /></ProtectedRoute>} />
      <Route path="/security" element={<ProtectedRoute><Suspense fallback={<div className="grid min-h-screen place-items-center bg-[var(--paper)] px-6 text-center font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">Loading security settings…</div>}><Security /></Suspense></ProtectedRoute>} />
      <Route path="/ai" element={<ProtectedRoute><Suspense fallback={<div className="grid min-h-screen place-items-center bg-[var(--paper)] px-6 text-center font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">Loading the campus assistant…</div>}><AIAssistant /></Suspense></ProtectedRoute>} />
      <Route path="/" element={<ProtectedRoute><Suspense fallback={<div className="grid min-h-screen place-items-center bg-[var(--paper)] px-6 text-center font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">Loading your campus workspace…</div>}><Dashboard /></Suspense></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <SupabaseAuthProvider>
          <AppRoutes />
        </SupabaseAuthProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
