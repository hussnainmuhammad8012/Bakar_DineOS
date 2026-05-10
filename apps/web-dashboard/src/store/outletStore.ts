/**
 * outletStore — D-001
 *
 * Zustand store for the OutletPicker first-class navigation.
 * Persists selected outlet scope to sessionStorage.
 *
 * scope:
 *   'all'         — combined view across all outlets the user can see
 *   '<outlet-id>' — single outlet view
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface OutletInfo {
  id: string;
  name: string;
  brand_id: string;
  brand_name: string;
  is_online: boolean;
  active_orders: number;
}

export interface BrandGroup {
  brand_id: string;
  brand_name: string;
  outlets: OutletInfo[];
}

interface OutletState {
  scope: 'all' | string;
  outlets: OutletInfo[];
  brands: BrandGroup[];
  isLoading: boolean;
  lastFetchedAt: number | null;

  setScope: (scope: 'all' | string) => void;
  setOutlets: (outlets: OutletInfo[]) => void;
  setLoading: (v: boolean) => void;
  getSelectedOutlet: () => OutletInfo | null;
}

export const useOutletStore = create<OutletState>()(
  persist(
    (set, get) => ({
      scope: 'all',
      outlets: [],
      brands: [],
      isLoading: false,
      lastFetchedAt: null,

      setScope: (scope) => set({ scope }),

      setOutlets: (outlets) => {
        const brandMap = new Map<string, BrandGroup>();
        for (const outlet of outlets) {
          if (!brandMap.has(outlet.brand_id)) {
            brandMap.set(outlet.brand_id, {
              brand_id: outlet.brand_id,
              brand_name: outlet.brand_name,
              outlets: [],
            });
          }
          brandMap.get(outlet.brand_id)!.outlets.push(outlet);
        }
        set({ outlets, brands: Array.from(brandMap.values()), lastFetchedAt: Date.now() });
      },

      setLoading: (v) => set({ isLoading: v }),

      getSelectedOutlet: () => {
        const { scope, outlets } = get();
        if (scope === 'all') return null;
        return outlets.find((o) => o.id === scope) ?? null;
      },
    }),
    {
      name: 'dine-os-outlet-scope',
      storage: createJSONStorage(() =>
        typeof window !== 'undefined' ? sessionStorage : {
          getItem: () => null,
          setItem: () => {},
          removeItem: () => {},
        }
      ),
      partialize: (state) => ({ scope: state.scope }),
    }
  )
);
