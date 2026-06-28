import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: string;
  avatar_url?: string;
  permissions: string[];          // ["Products.view", "Quotations.approve", ...] or ["*"] for admin
  data_scope: "own" | "team" | "all";
  department?: string;
  designation?: string;
  last_login?: string;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  // True once the persisted state has been rehydrated from localStorage.
  // Guards against redirecting before auth is known on a hard refresh.
  hasHydrated: boolean;
  setAuth: (user: User, accessToken: string, refreshToken: string) => void;
  logout: () => void;
  isAuthenticated: () => boolean;
  setHasHydrated: (v: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      hasHydrated: false,
      setAuth: (user, accessToken, refreshToken) => {
        localStorage.setItem("access_token", accessToken);
        localStorage.setItem("refresh_token", refreshToken);
        set({ user, accessToken, refreshToken });
      },
      logout: () => {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        set({ user: null, accessToken: null, refreshToken: null });
      },
      isAuthenticated: () => !!get().accessToken,
      setHasHydrated: (v) => set({ hasHydrated: v }),
    }),
    {
      name: "jacuzzi-auth",
      partialize: (s) => ({ user: s.user, accessToken: s.accessToken, refreshToken: s.refreshToken }),
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    }
  )
);
