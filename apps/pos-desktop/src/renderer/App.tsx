/**
 * App.tsx — Role-aware shell (POS-002 rewrite)
 *
 * Routing logic (overlay-based, no URL router):
 *
 *   null                → wait for activation check
 *   activation          → ActivationScreen
 *   login               → LoginScreen
 *   role_selector       → RoleSelectorScreen  (multi-role users)
 *   outside_shift       → OutsideShiftLockoutScreen
 *   cashier_counter     → CashierCounterScreen
 *   waiter_floor        → WaiterFloorScreen
 *   manager_snap        → ManagerSnapshotScreen
 *   main_order          → CashierCounterScreen (legacy alias)
 *   payment             → PaymentScreen
 *   business_day_open   → BusinessDayScreen
 *   hold_orders         → HoldOrdersScreen
 *   shift_close         → ShiftCloseScreen
 *   bill_inquiry        → BillInquiryScreen
 *
 * After successful login, determinePostLoginScreen() is called to
 * pick the correct screen based on role_keys.
 *
 * ToastStack and OfflineBanner are mounted at root level here so they
 * are visible across all screens.
 */
import React, { useEffect, useState } from "react";
import { useUIStore, useSyncStore } from "./stores/index.ts";
import { useAuthStore } from "./stores/authStore.ts";
import type { Overlay } from "./stores/index.ts";

// ── Screens ───────────────────────────────────────────────────────────────────
import LoginScreen from "./screens/LoginScreen.tsx";
import ActivationScreen from "./screens/ActivationScreen.tsx";
import RoleSelectorScreen from "./screens/RoleSelectorScreen.tsx";
import OutsideShiftLockoutScreen from "./screens/OutsideShiftLockoutScreen.tsx";
import CashierCounterScreen from "./screens/CashierCounterScreen.tsx";
import WaiterFloorScreen from "./screens/WaiterFloorScreen.tsx";
import ManagerSnapshotScreen from "./screens/ManagerSnapshotScreen.tsx";
import PaymentScreen from "./screens/PaymentScreen.tsx";
import BusinessDayScreen from "./screens/BusinessDayScreen.tsx";
import HoldOrdersScreen from "./screens/HoldOrdersScreen.tsx";
import ShiftCloseScreen from "./screens/ShiftCloseScreen.tsx";
import BillInquiryScreen from "./screens/BillInquiryScreen.tsx";
import CashManagementScreen from "./screens/CashManagementScreen.tsx";
import EodReportScreen from "./screens/EodReportScreen.tsx";

// ── Global UI ─────────────────────────────────────────────────────────────────
import ToastStack from "./components/ToastStack.tsx";

import "./app.css";

// Secondary window placeholders
const KdsScreen = () => (
  <div
    style={{
      padding: 32,
      color: "var(--c-text-primary, #F0F2F8)",
      fontFamily: "var(--font-sans)",
    }}
  >
    <h2>Kitchen Display System</h2>
    <p style={{ color: "var(--c-text-muted, #8891AA)", marginTop: 8 }}>
      Waiting for kitchen tickets…
    </p>
  </div>
);
const CustomerDisplayScreen = () => (
  <div
    style={{
      padding: 32,
      color: "var(--c-text-primary, #F0F2F8)",
      fontFamily: "var(--font-sans)",
      textAlign: "center",
    }}
  >
    <h2>Welcome to Dine-OS</h2>
    <p style={{ color: "var(--c-text-muted, #8891AA)", marginTop: 8 }}>
      Please wait…
    </p>
  </div>
);

// ── Role → screen determination ───────────────────────────────────────────────
/**
 * Given the user's role_keys, return the overlay to navigate to
 * (after verifying shift state).
 *
 * Priority:
 *   1. If user has multiple operative roles  → role_selector
 *   2. cashier → cashier_counter
 *   3. waiter  → waiter_floor
 *   4. manager / admin → manager_snap
 *   5. fallback → cashier_counter
 */
function determineRoleOverlay(roleKeys: string[]): Overlay {
  const OPERATIVE_ROLES = ["cashier", "waiter", "manager", "admin"];
  const operative = roleKeys.filter((r) => OPERATIVE_ROLES.includes(r));

  if (operative.length > 1) return "role_selector";
  if (operative.includes("cashier")) return "cashier_counter";
  if (operative.includes("waiter")) return "waiter_floor";
  if (operative.includes("manager") || operative.includes("admin"))
    return "manager_snap";
  // Fallback — treat any user as cashier
  return "cashier_counter";
}

// ── Theme context (simple, no provider needed) ───────────────────────────────
export const ThemeContext = React.createContext<{ isDark: boolean; toggleTheme: () => void }>({ isDark: true, toggleTheme: () => {} });

// ── App ───────────────────────────────────────────────────────────────────────
export default function App() {
  const { activeOverlay, setOverlay } = useUIStore();
  const { setOnline } = useSyncStore();
  const { user } = useAuthStore();
  const [isDark, setIsDark] = useState(() => {
    try { return localStorage.getItem('theme') !== 'light'; } catch { return true; }
  });
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    try { localStorage.setItem('theme', isDark ? 'dark' : 'light'); } catch {}
  }, [isDark]);

  // 1. Activation check on mount
  useEffect(() => {
    window.pos
      .invoke("pos:auth:check_activation", undefined as any)
      .then((res: any) => {
        if (!res.is_activated) {
          setOverlay("activation");
        } else {
          setOverlay("login");
        }
      })
      .catch(() => {
        // If IPC fails (browser mode) go directly to login
        setOverlay("login");
      });
  }, [setOverlay]);

  // 2. Network events from main process
  useEffect(() => {
    const unsubOnline = window.pos.on("pos:network:online", () =>
      setOnline(true),
    );
    const unsubOffline = window.pos.on("pos:network:offline", () =>
      setOnline(false),
    );
    return () => {
      unsubOnline();
      unsubOffline();
    };
  }, [setOnline]);

  // 3. Sync progress → DOM banner (performance: direct DOM update, no re-render)
  useEffect(() => {
    const unsubProgress = window.pos.on("pos:sync:progress", (data: any) => {
      const banner = document.getElementById("sync-status-banner");
      if (banner) {
        banner.textContent = `Syncing… ${data.accepted}/${data.total} records (${data.phase})`;
        banner.classList.add("visible");
      }
    });
    const unsubComplete = window.pos.on("pos:sync:complete", (data: any) => {
      const banner = document.getElementById("sync-status-banner");
      if (banner) {
        banner.textContent =
          data.outbox_depth > 0
            ? `⚠️ ${data.outbox_depth} records pending`
            : "✅ All synced";
        setTimeout(() => banner.classList.remove("visible"), 3000);
      }
    });
    return () => {
      unsubProgress();
      unsubComplete();
    };
  }, []);

  // 4. User-blocked event → force logout
  useEffect(() => {
    return (window.pos.on as any)("pos:user:blocked", (_data: any) => {
      console.warn("[Auth] User blocked — forcing logout");
      useAuthStore.getState().logout();
      setOverlay("login");
    });
  }, [setOverlay]);

  // 5. Listen for post-login routing signal from LoginScreen
  //    LoginScreen calls window.pos.emit('pos:ui:post_login') after successful auth
  useEffect(() => {
    const unsub = window.pos.on(
      "pos:ui:post_login",
      (data: { shiftOpen: boolean }) => {
        const { user: authUser } = useAuthStore.getState();
        if (!authUser) {
          setOverlay("login");
          return;
        }

        if (!data.shiftOpen) {
          setOverlay("outside_shift");
          return;
        }

        setOverlay(determineRoleOverlay(authUser.role_keys));
      },
    );
    return unsub;
  }, [setOverlay]);

  // ── Secondary window routing (KDS, CFD) ────────────────────────────────────
  if (
    window.location.hash === "#kds" ||
    window.location.pathname.includes("/kds")
  ) {
    return <KdsScreen />;
  }
  if (
    window.location.hash === "#cfd" ||
    window.location.pathname.includes("/cfd")
  ) {
    return <CustomerDisplayScreen />;
  }

  // ── Screen rendering ───────────────────────────────────────────────────────
  return (
    <div
      className="app-root"
      data-overlay={activeOverlay}
      style={{ position: "relative", height: "100vh", overflow: "hidden" }}
    >
      {/* ── Overlay-based screen mounting ─────────────────────────── */}
      {activeOverlay === "activation" && <ActivationScreen />}
      {activeOverlay === "login" && <LoginScreen />}
      {activeOverlay === "role_selector" && <RoleSelectorScreen />}
      {activeOverlay === "outside_shift" && <OutsideShiftLockoutScreen />}
      {activeOverlay === "cashier_counter" && <CashierCounterScreen />}
      {/* Legacy alias — MainOrderScreen → CashierCounterScreen */}
      {activeOverlay === "main_order" && <CashierCounterScreen />}
      {activeOverlay === "waiter_floor" && <WaiterFloorScreen />}
      {activeOverlay === "manager_snap" && <ManagerSnapshotScreen />}
      {activeOverlay === "payment" && <PaymentScreen />}
      {activeOverlay === "business_day_open" && <BusinessDayScreen />}
      {activeOverlay === "hold_orders" && <HoldOrdersScreen />}
      {activeOverlay === "shift_close" && <ShiftCloseScreen />}
      {activeOverlay === "bill_inquiry" && <BillInquiryScreen />}
      {activeOverlay === "cash_management" && <CashManagementScreen />}
      {activeOverlay === "eod_report" && <EodReportScreen />}

      {/* Loading splash while activeOverlay is null */}
      {activeOverlay === null && <AppLoadingScreen />}

      {/* ── Global UI (always mounted) ────────────────────────────── */}
      <ToastStack />
    </div>
  );
}

// ── AppLoadingScreen ──────────────────────────────────────────────────────────
function AppLoadingScreen() {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        height: "100vh",
        background: "var(--c-bg, #0F1117)",
        gap: 16,
        fontFamily: "var(--font-sans)",
      }}
    >
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: "50%",
          background: "var(--c-action-primary, #1F7A4D)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 28,
        }}
      >
        🍽️
      </div>
      <div style={{ textAlign: "center" }}>
        <div
          style={{
            fontSize: "var(--fs-xl, 24px)",
            fontWeight: 900,
            color: "var(--c-text-primary, #F0F2F8)",
          }}
        >
          Dine-OS POS
        </div>
        <div
          style={{
            fontSize: "var(--fs-sm, 13px)",
            color: "var(--c-text-muted, #8891AA)",
            marginTop: 4,
          }}
        >
          Starting up…
        </div>
      </div>
    </div>
  );
}
