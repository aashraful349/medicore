import type { ApiSuccessResponse } from '@/types/api.types';
import type { AuthSessionPayload, AuthUser, Gender } from '@/types/auth.types';
import { apiClient } from './api-client';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  dateOfBirth: string;
  gender: Gender;
}

export const authService = {
  async login(payload: LoginRequest): Promise<AuthSessionPayload> {
    const res = await apiClient.post<ApiSuccessResponse<AuthSessionPayload>>('/auth/login', payload);
    return res.data.data;
  },

  async register(payload: RegisterRequest): Promise<AuthSessionPayload> {
    const res = await apiClient.post<ApiSuccessResponse<AuthSessionPayload>>('/auth/register', payload);
    return res.data.data;
  },

  async refresh(): Promise<AuthSessionPayload> {
    const res = await apiClient.post<ApiSuccessResponse<AuthSessionPayload>>('/auth/refresh');
    return res.data.data;
  },

  async logout(): Promise<void> {
    await apiClient.post('/auth/logout');
  },

  async logoutAll(): Promise<void> {
    await apiClient.post('/auth/logout-all');
  },

  async me(): Promise<AuthUser> {
    const res = await apiClient.get<ApiSuccessResponse<AuthUser>>('/auth/me');
    return res.data.data;
  },
};
