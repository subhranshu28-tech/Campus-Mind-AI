import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

const mockAuth = vi.hoisted(() => ({
  getUser: vi.fn(),
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  unsubscribe: vi.fn(),
}));

const campusState = vi.hoisted(() => ({ user: null, checking: false }));

vi.mock("../services/supabase", () => ({
  isSupabaseConfigured: true,
  supabase: { auth: mockAuth },
}));

vi.mock("../context/AuthContext", () => ({
  useAuth: () => campusState,
}));

import {
  SupabaseAuthProvider,
  buildSupabaseRedirectUrl,
  getSupabaseAppRole,
  useSupabaseAuth,
} from "../context/SupabaseAuthContext";
import ProtectedRoute from "../components/ProtectedRoute";

function LoginProbe() {
  const location = useLocation();
  return <div data-testid="login-page">from:{location.state?.from?.pathname || "none"}</div>;
}

function AuthStatus() {
  const { user, loading, role, recoveryMode } = useSupabaseAuth();
  if (loading) return <div>loading</div>;
  return (
    <div>
      user:{user?.email || "none"}|role:{role || "none"}|recovery:{String(recoveryMode)}
    </div>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  campusState.user = null;
  campusState.checking = false;
  mockAuth.onAuthStateChange.mockReturnValue({
    data: { subscription: { unsubscribe: mockAuth.unsubscribe } },
  });
});

describe("getSupabaseAppRole", () => {
  it("reads role from app_metadata and ignores user_metadata", () => {
    expect(
      getSupabaseAppRole({
        user_metadata: { role: "admin" },
        app_metadata: {},
      }),
    ).toBeNull();
    expect(
      getSupabaseAppRole({
        user_metadata: { role: "student" },
        app_metadata: { role: "admin" },
      }),
    ).toBe("admin");
  });
});

describe("buildSupabaseRedirectUrl", () => {
  it("respects root and subpath base URLs for GitHub Pages", () => {
    const base = window.location.origin;
    const origBase = import.meta.env.BASE_URL;
    try {
      import.meta.env.BASE_URL = "/";
      expect(buildSupabaseRedirectUrl()).toBe(`${base}/supabase-login`);
      expect(buildSupabaseRedirectUrl("?mode=recovery")).toBe(
        `${base}/supabase-login?mode=recovery`,
      );
      import.meta.env.BASE_URL = "/Campus-Mind-AI/";
      expect(buildSupabaseRedirectUrl()).toBe(`${base}/Campus-Mind-AI/supabase-login`);
      expect(buildSupabaseRedirectUrl("?mode=recovery")).toBe(
        `${base}/Campus-Mind-AI/supabase-login?mode=recovery`,
      );
    } finally {
      import.meta.env.BASE_URL = origBase;
    }
  });
});

describe("SupabaseAuthProvider", () => {
  it("validates initial user with getUser() instead of getSession() and unsubscribes on unmount", async () => {
    mockAuth.getUser.mockResolvedValue({
      data: {
        user: {
          id: "u1",
          email: "alice@example.com",
          app_metadata: { role: "faculty" },
          user_metadata: { role: "superadmin" },
        },
      },
      error: null,
    });

    const { unmount } = render(
      <SupabaseAuthProvider>
        <AuthStatus />
      </SupabaseAuthProvider>,
    );

    expect(await screen.findByText("user:alice@example.com|role:faculty|recovery:false")).toBeInTheDocument();
    expect(mockAuth.getUser).toHaveBeenCalledTimes(1);
    expect(mockAuth.getSession).not.toHaveBeenCalled();

    unmount();
    expect(mockAuth.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("updates state on PASSWORD_RECOVERY and SIGNED_OUT events", async () => {
    let listener;
    mockAuth.getUser.mockResolvedValue({ data: { user: null }, error: null });
    mockAuth.onAuthStateChange.mockImplementation((cb) => {
      listener = cb;
      return { data: { subscription: { unsubscribe: mockAuth.unsubscribe } } };
    });

    render(
      <SupabaseAuthProvider>
        <AuthStatus />
      </SupabaseAuthProvider>,
    );

    expect(await screen.findByText("user:none|role:none|recovery:false")).toBeInTheDocument();

    act(() => {
      listener("PASSWORD_RECOVERY", {
        user: { email: "bob@example.com", app_metadata: {} },
      });
    });
    expect(screen.getByText("user:bob@example.com|role:none|recovery:true")).toBeInTheDocument();

    act(() => {
      listener("SIGNED_OUT", null);
    });
    expect(screen.getByText("user:none|role:none|recovery:false")).toBeInTheDocument();
  });
});

describe("ProtectedRoute", () => {
  it("redirects unauthenticated Supabase users to /supabase-login and preserves destination", async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: null }, error: null });

    render(
      <MemoryRouter initialEntries={["/supabase"]}>
        <SupabaseAuthProvider>
          <Routes>
            <Route path="/supabase-login" element={<LoginProbe />} />
            <Route
              path="/supabase"
              element={
                <ProtectedRoute require="supabase">
                  <div>secret content</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </SupabaseAuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("login-page")).toHaveTextContent("from:/supabase");
    });
  });

  it("blocks access when app_metadata.role does not match allowedRoles", async () => {
    mockAuth.getUser.mockResolvedValue({
      data: {
        user: {
          email: "student@example.com",
          user_metadata: { role: "admin" },
          app_metadata: { role: "student" },
        },
      },
      error: null,
    });

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <SupabaseAuthProvider>
          <Routes>
            <Route
              path="/admin"
              element={
                <ProtectedRoute require="supabase" allowedRoles={["admin"]}>
                  <div>admin panel</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </SupabaseAuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Access restricted")).toBeInTheDocument();
    expect(screen.queryByText("admin panel")).not.toBeInTheDocument();
  });

  it("still guards campus routes using campus AuthContext", async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: null }, error: null });
    render(
      <MemoryRouter initialEntries={["/"]}>
        <SupabaseAuthProvider>
          <Routes>
            <Route path="/login" element={<div data-testid="campus-login">campus login</div>} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <div>campus dashboard</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </SupabaseAuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByTestId("campus-login")).toBeInTheDocument();
  });
});
