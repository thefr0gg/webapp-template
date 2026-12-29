/**
 * Auth context: the single source of truth for who is signed in.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AuthService, type Credentials } from "~/services/auth.service";
import { clearTokens, getAccessToken, getRefreshToken, onTokensCleared, setTokens } from "./tokens";
import type { User } from "./types";

export type { User };

type Status = "loading" | "authenticated" | "anonymous";

interface AuthContextValue {
  user: User | null;
  status: Status;
  login: (credentials: Credentials) => Promise<void>;
  register: (credentials: Credentials) => Promise<void>;
  logout: () => Promise<void>;
  /** Replace the cached user, e.g. after the profile is edited. */
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<Status>("loading");

  // Restore the session on first load.
  useEffect(() => {
    let cancelled = false;
    const restore = async () => {
      const hasTokens = Boolean(getAccessToken() || getRefreshToken());
      const me = await (hasTokens ? AuthService.getMe().catch(() => null) : null);
      if (cancelled) return;
      setUser(me);
      setStatus(me ? "authenticated" : "anonymous");
    };
    void restore();
    return () => {
      cancelled = true;
    };
  }, []);

  // Tokens cleared elsewhere (failed refresh, logout in another tab).
  useEffect(
    () =>
      onTokensCleared(() => {
        setUser(null);
        setStatus("anonymous");
      }),
    []
  );

  const login = useCallback(async (credentials: Credentials) => {
    const { user: me, ...tokens } = await AuthService.login(credentials);
    setTokens(tokens);
    setUser(me);
    setStatus("authenticated");
  }, []);

  const register = useCallback(
    async (credentials: Credentials) => {
      await AuthService.register(credentials);
      await login(credentials);
    },
    [login]
  );

  const logout = useCallback(async () => {
    const refresh = getRefreshToken();
    if (refresh) await AuthService.logout(refresh).catch(() => {});
    clearTokens();
    setUser(null);
    setStatus("anonymous");
  }, []);

  const updateUser = useCallback((updated: User) => setUser(updated), []);

  const value = useMemo(
    () => ({ user, status, login, register, logout, updateUser }),
    [user, status, login, register, logout, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
