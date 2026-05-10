/**
 * authStore — current user, shift session, permissions (Part 7.2)
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface ShiftUser {
  id: string;
  full_name: string;
  display_name: string | null;
  avatar_url: string | null;
  role_keys: string[];
  current_register_id?: string;
  current_session_id?: string;
  current_outlet_id?: string;
}

interface AuthState {
  user: ShiftUser | null;
  shiftSessionId: string | null;
  permissions: Set<string>;
  isLocked: boolean;
  // Actions
  login: (user: ShiftUser, shiftSessionId: string, permissions: string[]) => void;
  lock: () => void;
  unlock: () => void;
  logout: () => void;
  can: (permission: string) => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      shiftSessionId: null,
      permissions: new Set<string>(),
      isLocked: false,

      login: (user, shiftSessionId, permissions) => {
        if (user.role_keys.some((k) => k.toLowerCase() === 'owner')) {
          throw new Error('POS_LOGIN_OWNER_FORBIDDEN');
        }
        set({ user, shiftSessionId, permissions: new Set(permissions), isLocked: false });
      },

      lock: () => set({ isLocked: true }),
      unlock: () => set({ isLocked: false }),

      logout: () =>
        set({ user: null, shiftSessionId: null, permissions: new Set(), isLocked: false }),

      can: (permission: string) => {
        const { permissions } = get();
        return permissions.has(permission) || permissions.has('*');
      },
    }),
    {
      name: 'pos-auth',
      partialize: (state) => ({
        user: state.user,
        shiftSessionId: state.shiftSessionId,
        permissions: [...state.permissions],
        isLocked: state.isLocked,
      }),
      merge: (persisted: any, current) => ({
        ...current,
        ...persisted,
        permissions: new Set(persisted?.permissions ?? []),
      }),
    }
  )
);
