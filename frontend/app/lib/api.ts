/**
 * Minimal fetch-based API client using JWT bearer auth.
 *
 * - Sends `Authorization: Bearer <access token>` on every request.
 * - On a 401 it refreshes the token pair once (shared across concurrent
 *   requests) and retries; if refreshing fails the session is cleared.
 */

import { API_ENDPOINTS, API_URL } from "./constants";
import { clearTokens, getAccessToken, getRefreshToken, setTokens, type TokenPair } from "./tokens";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function parseError(res: Response): Promise<ApiError> {
  let message = res.statusText || `Request failed (${res.status})`;
  try {
    const body = await res.json();
    if (typeof body?.detail === "string") {
      message = body.detail;
    } else if (Array.isArray(body?.detail)) {
      message = body.detail
        .map((d: { msg?: string }) => d.msg)
        .filter(Boolean)
        .join(". ");
    }
  } catch {
    // body was not JSON
  }
  return new ApiError(message, res.status);
}

let refreshing: Promise<boolean> | null = null;

/** Exchange the refresh token for a new pair. Concurrent callers share one request. */
function refreshTokens(): Promise<boolean> {
  refreshing ??= (async () => {
    const refresh_token = getRefreshToken();
    if (!refresh_token) return false;
    try {
      const res = await fetch(`${API_URL}${API_ENDPOINTS.AUTH.REFRESH}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token }),
      });
      if (!res.ok) return false;
      setTokens((await res.json()) as TokenPair);
      return true;
    } catch {
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

interface RequestOptions {
  body?: unknown;
  /** Skip the Authorization header and 401 retry (login, register, ...). */
  anonymous?: boolean;
}

async function send(method: string, path: string, { body, anonymous }: RequestOptions) {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = anonymous ? null : getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  return fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

async function request<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
  let res = await send(method, path, opts);

  if (res.status === 401 && !opts.anonymous) {
    if (await refreshTokens()) {
      res = await send(method, path, opts);
    } else {
      clearTokens();
    }
  }

  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const apiClient = {
  get: <T>(path: string, opts?: RequestOptions) => request<T>("GET", path, opts),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>("POST", path, { ...opts, body }),
  patch: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>("PATCH", path, { ...opts, body }),
  delete: <T>(path: string, opts?: RequestOptions) => request<T>("DELETE", path, opts),
};
