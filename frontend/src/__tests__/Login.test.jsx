import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

const auth = vi.hoisted(() => ({ login: vi.fn(), verifyTwoFactor: vi.fn() }));

vi.mock("../context/AuthContext", () => ({ useAuth: () => auth }));

import Login from "../pages/Login";

function renderLogin() {
  return render(
    <MemoryRouter>
      <Login />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Login", () => {
  it("submits the entered credentials", async () => {
    auth.login.mockResolvedValue();
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText("Mobile number or username"), "faculty1");
    await user.type(screen.getByLabelText("Password"), "Demo-pass-123");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    expect(auth.login).toHaveBeenCalledWith("faculty1", "Demo-pass-123");
  });

  it("does not show the mobile-number helper text", () => {
    renderLogin();

    expect(screen.queryByText(/use your registered mobile number/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\+91 98765 43210/)).not.toBeInTheDocument();
  });

  it("submits a registered mobile number as the identifier", async () => {
    auth.login.mockResolvedValue();
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText("Mobile number or username"), "+91 98765 43210");
    await user.type(screen.getByLabelText("Password"), "Demo-pass-123");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    expect(auth.login).toHaveBeenCalledWith("+91 98765 43210", "Demo-pass-123");
  });

  it("shows the server error when sign-in fails", async () => {
    auth.login.mockRejectedValue({ response: { data: { detail: "Invalid credentials." } } });
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText("Mobile number or username"), "faculty1");
    await user.type(screen.getByLabelText("Password"), "wrong");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid credentials.");
  });

  it("asks for a code when two-factor auth is required", async () => {
    auth.login.mockResolvedValue({ two_factor_required: true, challenge: "signed-challenge" });
    auth.verifyTwoFactor.mockResolvedValue();
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText("Mobile number or username"), "faculty1");
    await user.type(screen.getByLabelText("Password"), "Demo-pass-123");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    expect(await screen.findByText("Verify it's you")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Authenticator code"), "123456");
    await user.click(screen.getByRole("button", { name: /verify and sign in/i }));

    expect(auth.verifyTwoFactor).toHaveBeenCalledWith("signed-challenge", "123456", "");
  });

  it("can verify with a recovery code", async () => {
    auth.login.mockResolvedValue({ two_factor_required: true, challenge: "signed-challenge" });
    auth.verifyTwoFactor.mockResolvedValue();
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText("Mobile number or username"), "faculty1");
    await user.type(screen.getByLabelText("Password"), "Demo-pass-123");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));
    await screen.findByText("Verify it's you");
    await user.click(screen.getByRole("button", { name: /use a recovery code/i }));
    await user.type(screen.getByLabelText("Recovery code"), "ABCD12-EF34GH");
    await user.click(screen.getByRole("button", { name: /verify and sign in/i }));

    expect(auth.verifyTwoFactor).toHaveBeenCalledWith("signed-challenge", "", "ABCD12-EF34GH");
  });

  it("disables the button while signing in", async () => {
    let resolveLogin;
    auth.login.mockReturnValue(new Promise((resolve) => { resolveLogin = resolve; }));
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText("Mobile number or username"), "faculty1");
    await user.type(screen.getByLabelText("Password"), "Demo-pass-123");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    expect(screen.getByRole("button", { name: /signing in/i })).toBeDisabled();
    resolveLogin();
    expect(await screen.findByRole("button", { name: /^sign in$/i })).toBeEnabled();
  });
});
