/**
 * Auth helpers
 */

import { apiClient } from "./api";
import { API_ENDPOINTS } from "./constants";

export interface User {
  id: string;
  email: string;
  is_active: boolean;
  created_at: string;
}

/** Returns the current user, or null when not signed in. */
export async function getCurrentUser(): Promise<User | null> {
  try {
    return await apiClient.get<User>(API_ENDPOINTS.AUTH.ME);
  } catch {
    return null;
  }
}

export async function isAuthenticated(): Promise<boolean> {
  return (await getCurrentUser()) !== null;
}
