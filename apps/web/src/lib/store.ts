import { create } from "zustand";
import { fetchApi } from "./api";
export interface UserSession {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: "CUSTOMER" | "AGENT" | "ADMIN" | "SUPER_ADMIN";
  organizationId: string;
}
interface AuthState {
  user: UserSession | null;
  ready: boolean;
  setAuth: (user: UserSession, token: string) => void;
  restore: () => Promise<void>;
  logout: () => Promise<void>;
}
let restoration: Promise<void> | null = null;

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  ready: false,
  setAuth: (user, token) => {
    localStorage.setItem("access_token", token);
    set({ user, ready: true });
  },
  restore: () => {
    restoration ??= (async () => {
      try {
        const res = await fetchApi<{ data: { user: UserSession } }>("/auth/me");
        set({ user: res.data.user, ready: true });
      } catch {
        try {
          const res = await fetchApi<{
            data: { user: UserSession; tokens: { accessToken: string } };
          }>("/auth/refresh", { method: "POST" });
          localStorage.setItem("access_token", res.data.tokens.accessToken);
          set({ user: res.data.user, ready: true });
        } catch {
          localStorage.removeItem("access_token");
          set({ user: null, ready: true });
        }
      }
    })().finally(() => {
      restoration = null;
    });
    return restoration;
  },
  logout: async () => {
    await fetchApi("/auth/logout", { method: "POST" });
    localStorage.removeItem("access_token");
    set({ user: null, ready: true });
  },
}));
