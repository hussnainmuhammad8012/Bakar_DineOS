import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AuthUser {
  id: string;
  email: string;
  tenant_id: string;
  full_name: string;
  role_keys: string[];
}

interface AuthState {
  /** Access tokens are HttpOnly cookies and must never be persisted in JS storage. */
  token: null;
  user: AuthUser | null;
  setAuth: (_token: string, user: AuthUser) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      setAuth: (_token, user) => set({ token: null, user }),
      logout: () => set({ token: null, user: null }),
    }),
    {
      name: 'dine-os-auth',
      partialize: (state) => ({ user: state.user, token: null }),
      // Discard any access token persisted by older dashboard versions.
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...(persistedState as Partial<AuthState>),
        token: null,
      }),
    },
  ),
);
