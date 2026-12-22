import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, "") || "";
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || "";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey)
  : null;

export async function checkSupabaseHealth(fetchImpl = fetch) {
  if (!isSupabaseConfigured) {
    return { configured: false, ok: false };
  }
  const response = await fetchImpl(`${supabaseUrl}/auth/v1/health`, {
    headers: { apikey: supabasePublishableKey },
  });
  return {
    configured: true,
    ok: response.ok,
    status: response.status,
  };
}
