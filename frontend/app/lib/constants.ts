/**
 * Shared constants
 */

export const API_URL: string =
  (import.meta.env?.VITE_API_URL as string | undefined) ?? "http://localhost:8000";

const V1 = "/api/v1";

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: `${V1}/auth/login`,
    REGISTER: `${V1}/auth/register`,
    LOGOUT: `${V1}/auth/logout`,
    REFRESH: `${V1}/auth/refresh`,
    ME: `${V1}/auth/me`,
  },
  USERS: {
    LIST: `${V1}/users/`,
    GET: (id: string) => `${V1}/users/${id}`,
    UPDATE: (id: string) => `${V1}/users/${id}`,
    DELETE: (id: string) => `${V1}/users/${id}`,
  },
} as const;
