import { Injectable } from 'src/framework/core';

const TOKEN_KEY = 'mue_auth_token';
const USER_KEY = 'mue_auth_user';

@Injectable({ providedIn: 'root' })
export class AuthSessionService {
  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  getUser<T = any>(): T | null {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  setSession(token: string, user: any): void {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  clear(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
}
