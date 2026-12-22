import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

const mockCtx = vi.hoisted(() => ({
  configured: true,
  user: null,
  loading: false,
  recoveryMode: false,
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updatePassword: vi.fn(),
}));

vi.mock("../context/SupabaseAuthContext", () => ({
  useSupabaseAuth: () => mockCtx,
}));

import SupabaseLogin from "../pages/SupabaseLogin";

function renderPage(initialEntry = "/supabase-login") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <SupabaseLogin />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mockCtx.configured = true;
  mockCtx.user = null;
  mockCtx.loading = false;
  mockCtx.recoveryMode = false;
});

describe("SupabaseLogin", () => {
  it("submits email and password to signInWithPassword", async () => {
    mockCtx.signInWithPassword.mockResolvedValue({ user: { id: "1" }, session: {} });
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText("Email"), "alice@example.com");
    await user.type(screen.getByLabelText("Password"), "SecurePass123!");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    expect(mockCtx.signInWithPassword).toHaveBeenCalledWith("alice@example.com", "SecurePass123!");
  });

  it("shows an error on mismatched sign-up passwords and succeeds with confirmation message", async () => {
    mockCtx.signUp.mockResolvedValue({ user: { id: "2" }, session: null });
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("tab", { name: /^sign up$/i }));
    await user.type(screen.getByLabelText("Email"), "new@example.com");
    await user.type(screen.getByLabelText("Password"), "SecurePass123!");
    await user.type(screen.getByLabelText("Confirm password"), "Different123!");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Passwords do not match.");
    expect(mockCtx.signUp).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText("Confirm password"));
    await user.type(screen.getByLabelText("Confirm password"), "SecurePass123!");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(mockCtx.signUp).toHaveBeenCalledWith("new@example.com", "SecurePass123!");
    expect(await screen.findByRole("status")).toHaveTextContent(/check your email/i);
  });

  it("sends a password reset email in forgot mode", async () => {
    mockCtx.resetPasswordForEmail.mockResolvedValue();
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("button", { name: /forgot password\?/i }));
    await user.type(screen.getByLabelText("Email"), "alice@example.com");
    await user.click(screen.getByRole("button", { name: /send reset link/i }));

    expect(mockCtx.resetPasswordForEmail).toHaveBeenCalledWith("alice@example.com");
    expect(await screen.findByRole("status")).toHaveTextContent(/password reset link/i);
  });

  it("warns and disables submission when Supabase is not configured", () => {
    mockCtx.configured = false;
    renderPage();

    expect(screen.getByRole("alert")).toHaveTextContent(/supabase is not configured/i);
    expect(screen.getByRole("button", { name: /^sign in$/i })).toBeDisabled();
  });
});
