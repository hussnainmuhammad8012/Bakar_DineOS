/**
 * Remaining Zustand stores (Part 7.2):
 * - menuStore: menu data from local DB
 * - tablesStore: table grid statuses
 * - syncStore: online flag, outbox depth, last sync
 * - uiStore: modal stack, theme, language, active overlay
 */
import { create } from "zustand";
import type {
  MenuForOutletResult,
  TableGridResult,
  SyncStatusResult,
} from "@pos/ipc-contracts";

// ─── menuStore ──────────────────────────────────────────────────────────────
interface MenuState extends MenuForOutletResult {
  isLoaded: boolean;
  load: (data: MenuForOutletResult) => void;
  invalidate: () => void;
}

export const useMenuStore = create<MenuState>()((set) => ({
  isLoaded: false,
  categories: [],
  items: [],
  modifiers: [],
  combos: [],
  availability: [],
  version_id: "",
  load: (data) => set({ ...data, isLoaded: true }),
  invalidate: () => set({ isLoaded: false }),
}));

// ─── tablesStore ─────────────────────────────────────────────────────────────
interface TablesState extends TableGridResult {
  isLoaded: boolean;
  load: (data: TableGridResult) => void;
  updateTableStatus: (
    table_id: string,
    status: string,
    active_order_id?: string,
  ) => void;
}

export const useTablesStore = create<TablesState>()((set) => ({
  isLoaded: false,
  sections: [],
  tables: [],
  load: (data) => set({ ...data, isLoaded: true }),
  updateTableStatus: (table_id, status, active_order_id) =>
    set((s) => ({
      tables: s.tables.map((t) =>
        t.id === table_id
          ? ({
              ...t,
              status: status as any,
              active_order_id: active_order_id ?? undefined,
            } as any)
          : t,
      ),
    })),
}));

// ─── syncStore ───────────────────────────────────────────────────────────────
interface SyncState extends SyncStatusResult {
  update: (status: SyncStatusResult) => void;
  setOnline: (online: boolean) => void;
}

export const useSyncStore = create<SyncState>()((set) => ({
  is_online: false,
  outbox_depth: 0,
  last_sync_at: null,
  last_pull_at: null,
  last_error: null,
  update: (status) => set(status),
  setOnline: (online) => set((s) => ({ ...s, is_online: online })),
}));

// ─── uiStore ─────────────────────────────────────────────────────────────────
export type Overlay =
  | "login"
  | "activation"
  | "business_day_open"
  | "main_order"
  | "payment"
  | "hold_orders"
  | "shift_close"
  | "bill_inquiry"
  | "settings"
  | "diagnostics"
  | "manager_override"
  // POS-002 new screens
  | "role_selector"
  | "waiter_floor"
  | "manager_snap"
  | "outside_shift"
  | "cashier_counter"
  | "cash_management"
  | "eod_report"
  | null;

interface UIState {
  activeOverlay: Overlay;
  language: "en" | "ur";
  theme: "dark" | "light";
  reducedMotion: boolean;
  fontSize: "normal" | "large";
  soundEnabled: boolean;
  // Modal stack for nested dialogs
  modalStack: string[];
  // Actions
  setOverlay: (overlay: Overlay) => void;
  pushModal: (modalId: string) => void;
  popModal: () => void;
  setLanguage: (lang: "en" | "ur") => void;
  toggleTheme: () => void;
}

function getInitialTheme(): "dark" | "light" {
  try {
    const stored = localStorage.getItem("pos_theme");
    if (stored === "light" || stored === "dark") return stored;
  } catch {}
  return "light";
}

function applyThemeToDOM(theme: "dark" | "light") {
  document.documentElement.setAttribute("data-theme", theme);
}

export const useUIStore = create<UIState>()((set) => ({
  activeOverlay: null,
  language: "en",
  theme: getInitialTheme(),
  reducedMotion: false,
  fontSize: "normal",
  soundEnabled: true,
  modalStack: [],
  setOverlay: (overlay) => set({ activeOverlay: overlay }),
  pushModal: (modalId) =>
    set((s) => ({ modalStack: [...s.modalStack, modalId] })),
  popModal: () => set((s) => ({ modalStack: s.modalStack.slice(0, -1) })),
  setLanguage: (language) => set({ language }),
  toggleTheme: () =>
    set((s) => {
      const next = s.theme === "dark" ? "light" : "dark";
      try { localStorage.setItem("pos_theme", next); } catch {}
      applyThemeToDOM(next);
      return { theme: next };
    }),
}));

// Apply initial theme on module load
applyThemeToDOM(getInitialTheme());
