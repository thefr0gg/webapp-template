/**
 * Auth API Service
 */

import { apiClient } from "../lib/api";
import { API_ENDPOINTS } from "../lib/constants";
import type { User } from "../lib/types";

export interface Credentials {
  email: string;
  password: string;
}

export interface MessageResponse {
  message: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: "bearer";
  expires_in: number;
  user: User;
}

export class AuthService {
  static login(credentials: Credentials) {
    return apiClient.post<TokenResponse>(API_ENDPOINTS.AUTH.LOGIN, credentials, {
      anonymous: true,
    });
  }

  static register(data: Credentials) {
    return apiClient.post<User>(API_ENDPOINTS.AUTH.REGISTER, data, { anonymous: true });
  }

  static logout(refresh_token: string) {
    return apiClient.post<MessageResponse>(
      API_ENDPOINTS.AUTH.LOGOUT,
      { refresh_token },
      { anonymous: true }
    );
  }

  static getMe() {
    return apiClient.get<User>(API_ENDPOINTS.AUTH.ME);
  }
}
