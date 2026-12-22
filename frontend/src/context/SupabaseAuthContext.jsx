import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { isSupabaseConfigured, supabase } from "../services/supabase";

const SupabaseAuthContext = createContext(null);

/**
 * Authorization claims must come from app_metadata, never user_metadata
 * (user_metadata is user-editable in Supabase Auth).
 */
export function getSupabaseAppRole(user) {
  const role = user?.app_metadata?.role;
  return typeof role === "string" ? role : null;
}

export function buildSupabaseRedirectUrl(query = "") {
  if (typeof window === "undefined") return undefined;
  const base = (import.meta.env.BASE_URL || "/").replace(/\/+$/, "");
  return `${window.location.origin}${base}/supabase-login${query}`;
}

export function SupabaseAuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [recoveryMode, setRecoveryMode] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return undefined;
    }

    let active = true;

    // Validate the session server-side with getUser() instead of trusting
    // local storage state from getSession() alone.
    supabase.auth
      .getUser()
      .then(({ data, error }) => {
        if (!active) return;
        setUser(error ? null : data?.user ?? null);
        if (error) setSession(null);
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
        setSession(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY") {
        setRecoveryMode(true);
      } else if (event === "SIGNED_OUT") {
        setRecoveryMode(false);
      }
      setSession(nextSession ?? null);
      setUser(nextSession?.user ?? null);
      setLoading(false);
    });

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  const refreshUser = useCallback(async () => {
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      setUser(null);
      setSession(null);
      throw error;
    }
    setUser(data?.user ?? null);
    return data?.user ?? null;
  }, []);

  const signInWithPassword = useCallback(async (email, password) => {
    if (!supabase) throw new Error("Supabase Auth is not configured.");
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    setSession(data.session ?? null);
    setUser(data.user ?? null);
    return data;
  }, []);

  const signUp = useCallback(async (email, password) => {
    if (!supabase) throw new Error("Supabase Auth is not configured.");
    const emailRedirectTo = buildSupabaseRedirectUrl();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: emailRedirectTo ? { emailRedirectTo } : undefined,
    });
    if (error) throw error;
    if (data.session) {
      setSession(data.session);
      setUser(data.user ?? null);
    }
    return data;
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setRecoveryMode(false);
    if (error) throw error;
  }, []);

  const resetPasswordForEmail = useCallback(async (email) => {
    if (!supabase) throw new Error("Supabase Auth is not configured.");
    const redirectTo = buildSupabaseRedirectUrl("?mode=recovery");
    const { error } = await supabase.auth.resetPasswordForEmail(
      email,
      redirectTo ? { redirectTo } : undefined,
    );
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (newPassword) => {
    if (!supabase) throw new Error("Supabase Auth is not configured.");
    const { data, error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    setUser(data?.user ?? null);
    setRecoveryMode(false);
    return data;
  }, []);

  const value = useMemo(
    () => ({
      configured: isSupabaseConfigured,
      user,
      session,
      loading,
      recoveryMode,
      role: getSupabaseAppRole(user),
      signInWithPassword,
      signUp,
      signOut,
      resetPasswordForEmail,
      updatePassword,
      refreshUser,
    }),
    [
      user,
      session,
      loading,
      recoveryMode,
      signInWithPassword,
      signUp,
      signOut,
      resetPasswordForEmail,
      updatePassword,
      refreshUser,
    ],
  );

  return <SupabaseAuthContext.Provider value={value}>{children}</SupabaseAuthContext.Provider>;
}

export function useSupabaseAuth() {
  const ctx = useContext(SupabaseAuthContext);
  if (!ctx) {
    throw new Error("useSupabaseAuth must be used within a SupabaseAuthProvider.");
  }
  return ctx;
}
