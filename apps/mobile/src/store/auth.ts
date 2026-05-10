import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { apiClient } from '../lib/api-client';

export interface AuthState {
  isAuthenticated: boolean;
  tenantId: string | null;
  userId: string | null;
  role: string | null;
  outletScope: string | null;
  biometricEnabled: boolean;
  login: (email: string, pass: string) => Promise<void>;
  logout: () => Promise<void>;
  checkSession: () => Promise<void>;
  enableBiometrics: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  isAuthenticated: false,
  tenantId: null,
  userId: null,
  role: null,
  outletScope: null,
  biometricEnabled: false,

  login: async (email, pass) => {
    // Attempt login to get JWTs
    const data = await apiClient.post<{ access_token: string, refresh_token: string, claims: any }>(
      '/auth/login',
      { email, password: pass }
    );
    await SecureStore.setItemAsync('access_token', String(data.access_token));
    await SecureStore.setItemAsync('refresh_token', String(data.refresh_token));
    set({
      isAuthenticated: true,
      tenantId: data.claims.tenant_id,
      userId: data.claims.sub,
      role: data.claims.role_keys?.[0] || null,
      outletScope: data.claims.outlet_scope || null,
    });
  },

  logout: async () => {
    await SecureStore.deleteItemAsync('access_token');
    await SecureStore.deleteItemAsync('refresh_token');
    set({ isAuthenticated: false, tenantId: null, userId: null, role: null });
  },

  checkSession: async () => {
    try {
      const token = await SecureStore.getItemAsync('access_token');
      if (!token) throw new Error('No token');
      
      const res = await apiClient.get<{ claims: any }>('/auth/me');
      const biometric = await SecureStore.getItemAsync('biometric_enabled');
      
      set({
        isAuthenticated: true,
        tenantId: res.claims.tenant_id,
        userId: res.claims.sub,
        role: res.claims.role_keys?.[0] || null,
        outletScope: res.claims.outlet_scope || null,
        biometricEnabled: biometric === 'true',
      });
    } catch {
      set({ isAuthenticated: false });
    }
  },

  enableBiometrics: async () => {
    await SecureStore.setItemAsync('biometric_enabled', 'true');
    set({ biometricEnabled: true });
  }
}));
