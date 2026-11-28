import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

const auth = vi.hoisted(() => ({
  user: { two_factor_enabled: false, two_factor_recovery_count: 0 },
  refreshUser: vi.fn(),
}));

vi.mock("../context/AuthContext", () => ({ useAuth: () => auth }));

vi.mock("../services/api", () => {
  const api = { post: vi.fn(), patch: vi.fn(), get: vi.fn() };
  return { default: api };
});

import api from "../services/api";
import Security from "../pages/Security";

function renderSecurity() {
  return render(
    <MemoryRouter>
      <Security />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.user = { two_factor_enabled: false, two_factor_recovery_count: 0 };
  auth.refreshUser.mockImplementation(async () => auth.user);
  api.post.mockResolvedValue({ data: {} });
  api.patch.mockResolvedValue({ data: {} });
});

describe("Security", () => {
  it("walks through setup and confirmation", async () => {
    api.post
      .mockResolvedValueOnce({
        data: {
          secret: "JBSWY3DPEHPK3PXP",
          otpauth_url: "otpauth://totp/CampusMind%20AI:user?secret=JBSWY3DPEHPK3PXP",
        },
      })
      .mockResolvedValueOnce({ data: { enabled: true, recovery_codes: ["AAAAAA-BBBBBB"] } });
    auth.refreshUser.mockImplementation(async () => {
      auth.user = { two_factor_enabled: true, two_factor_recovery_count: 8 };
      return auth.user;
    });
    const user = userEvent.setup();
    renderSecurity();

    await user.click(screen.getByRole("button", { name: "Set up" }));

    expect(await screen.findByText("JBSWY3DPEHPK3PXP")).toBeInTheDocument();
    expect(document.querySelector("svg")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Confirmation code"), "123456");
    await user.click(screen.getByRole("button", { name: /enable two-factor/i }));

    expect(await screen.findByText("AAAAAA-BBBBBB")).toBeInTheDocument();
    expect(screen.getByText(/two-factor authentication is on/i)).toBeInTheDocument();
    expect(auth.refreshUser).toHaveBeenCalled();
    expect(api.post.mock.calls.map(([url]) => url)).toEqual([
      "/auth/2fa/setup/",
      "/auth/2fa/enable/",
    ]);
  });

  it("can turn off two-factor with a current code", async () => {
    auth.user = { two_factor_enabled: true, two_factor_recovery_count: 8 };
    const user = userEvent.setup();
    renderSecurity();

    await user.type(screen.getByLabelText("Current authenticator code"), "654321");
    await user.click(screen.getByRole("button", { name: /turn off/i }));

    expect(api.post).toHaveBeenCalledWith("/auth/2fa/disable/", { code: "654321" });
    expect(auth.refreshUser).toHaveBeenCalled();
  });

  it("can save a mobile number for sign-in", async () => {
    api.patch.mockResolvedValueOnce({ data: { mobile_number: "919876543210" } });
    auth.refreshUser.mockImplementation(async () => {
      auth.user = { ...auth.user, mobile_number: "919876543210" };
      return auth.user;
    });
    const user = userEvent.setup();
    renderSecurity();

    await user.type(screen.getByLabelText("Mobile number"), "+91 98765 43210");
    await user.click(screen.getByRole("button", { name: /save number/i }));

    expect(api.patch).toHaveBeenCalledWith("/auth/me/", { mobile_number: "+91 98765 43210" });
    expect(auth.refreshUser).toHaveBeenCalled();
  });

  it("shows server errors", async () => {
    api.post.mockRejectedValueOnce({ response: { data: { detail: "Too many attempts." } } });
    const user = userEvent.setup();
    renderSecurity();

    await user.click(screen.getByRole("button", { name: "Set up" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Too many attempts.");
  });
});
