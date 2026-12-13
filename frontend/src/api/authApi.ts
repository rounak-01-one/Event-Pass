import { User } from '../types/api';
import { apiRequest } from './client';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export function loginApi(payload: LoginPayload): Promise<{ token: string; user: User }> {
  return apiRequest<{ token: string; user: User }>('/auth/login', {
    method: 'POST',
    body: payload,
    skipUnauthorizedLogout: true,
  });
}

export function registerApi(payload: RegisterPayload): Promise<{ user: User }> {
  return apiRequest<{ user: User }>('/auth/register', {
    method: 'POST',
    body: payload,
    skipUnauthorizedLogout: true,
  });
}
