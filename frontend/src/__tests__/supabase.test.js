import { afterEach, describe, expect, it, vi } from "vitest";

const createClientMock = vi.fn((url, key) => ({ url, key, __mock: true }));

vi.mock("@supabase/supabase-js", () => ({
  createClient: (...args) => createClientMock(...args),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  createClientMock.mockClear();
});

describe("supabase service", () => {
  it("stays unconfigured when env vars are missing", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");

    const mod = await import("../services/supabase");

    expect(mod.isSupabaseConfigured).toBe(false);
    expect(mod.supabase).toBeNull();
    expect(createClientMock).not.toHaveBeenCalled();
    expect(await mod.checkSupabaseHealth()).toEqual({ configured: false, ok: false });
  });

  it("initializes the client and checks auth health when configured", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co/");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");

    const mod = await import("../services/supabase");

    expect(mod.isSupabaseConfigured).toBe(true);
    expect(createClientMock).toHaveBeenCalledWith(
      "https://example.supabase.co",
      "sb_publishable_test",
    );

    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    const health = await mod.checkSupabaseHealth(fetchMock);

    expect(fetchMock).toHaveBeenCalledWith("https://example.supabase.co/auth/v1/health", {
      headers: { apikey: "sb_publishable_test" },
    });
    expect(health).toEqual({ configured: true, ok: true, status: 200 });
  });
});
