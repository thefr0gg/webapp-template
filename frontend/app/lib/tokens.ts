/**
 * JWT storage. Tokens live in localStorage (browser only; every function is a
 * no-op during SSR). Note: anything in localStorage is readable by injected
 * scripts, so keep the CSP tight and never render untrusted HTML.
 */

const ACCESS_KEY = "access_token";
const REFRESH_KEY = "refresh_token";

export interface TokenPair {
  access_token: string;
  refresh_token: string;
}

type Listener = () => void;
const listeners = new Set<Listener>();

const hasStorage = () => typeof window !== "undefined" && !!window.localStorage;

export const getAccessToken = () => (hasStorage() ? localStorage.getItem(ACCESS_KEY) : null);
export const getRefreshToken = () => (hasStorage() ? localStorage.getItem(REFRESH_KEY) : null);

export function setTokens({ access_token, refresh_token }: TokenPair): void {
  if (!hasStorage()) return;
  localStorage.setItem(ACCESS_KEY, access_token);
  localStorage.setItem(REFRESH_KEY, refresh_token);
}

export function clearTokens(): void {
  if (!hasStorage()) return;
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  listeners.forEach((fn) => fn());
}

/** Called whenever tokens are cleared (logout, failed refresh, or another tab). */
export function onTokensCleared(fn: Listener): () => void {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key === REFRESH_KEY && e.newValue === null) fn();
  };
  if (hasStorage()) window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    if (hasStorage()) window.removeEventListener("storage", onStorage);
  };
}
