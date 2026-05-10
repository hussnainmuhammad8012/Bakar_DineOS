/**
 * RoleSelectorScreen — POS-002
 *
 * Shown when the logged-in user holds more than one role.
 * They pick which role to operate in for this session.
 *
 * Role → overlay mapping:
 *   cashier  → main_order     (CashierCounterScreen)
 *   waiter   → waiter_floor   (WaiterFloorScreen)
 *   manager  → manager_snap   (ManagerSnapshotScreen)
 *   admin    → manager_snap
 */
import React from "react";
import { useAuthStore } from "../stores/authStore.ts";
import { useUIStore } from "../stores/index.ts";
import type { Overlay } from "../stores/index.ts";
import OfflineBanner from "../components/OfflineBanner.tsx";

interface RoleConfig {
  key: string;
  label: string;
  description: string;
  icon: string;
  overlay: Overlay;
  accentColor: string;
}

const ROLE_CONFIGS: RoleConfig[] = [
  {
    key: "cashier",
    label: "Cashier",
    description: "Order entry, payments, receipts",
    icon: "🖥️",
    overlay: "main_order",
    accentColor: "var(--c-action-primary, #1F7A4D)",
  },
  {
    key: "waiter",
    label: "Waiter",
    description: "Floor plan, table management, order relay",
    icon: "🍽️",
    overlay: "waiter_floor" as Overlay,
    accentColor: "var(--c-status-print, #0EA5E9)",
  },
  {
    key: "manager",
    label: "Manager",
    description: "Live snapshot, voids, shift summary",
    icon: "📊",
    overlay: "manager_snap" as Overlay,
    accentColor: "var(--c-action-money, #C49A2A)",
  },
  {
    key: "admin",
    label: "Admin",
    description: "Full access — manager view + settings",
    icon: "⚙️",
    overlay: "manager_snap" as Overlay,
    accentColor: "var(--c-status-busy, #F59E0B)",
  },
];

export default function RoleSelectorScreen() {
  const { user, logout } = useAuthStore();
  const { setOverlay } = useUIStore();

  if (!user) return null;

  const availableRoles = ROLE_CONFIGS.filter((r) =>
    user.role_keys.includes(r.key),
  );
  // Fallback: if user has an unknown role key, show cashier
  const roles = availableRoles.length > 0 ? availableRoles : [ROLE_CONFIGS[0]!];

  function handleRoleSelect(role: RoleConfig) {
    setOverlay(role.overlay);
  }

  function handleLogout() {
    logout();
    setOverlay("login");
  }

  const displayName = user.display_name ?? user.full_name ?? "User";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        minHeight: "100vh",
        background: "var(--c-bg, #0F1117)",
      }}
    >
      <OfflineBanner />

      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "32px 24px",
          gap: 32,
        }}
      >
        {/* Avatar + greeting */}
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              width: 80,
              height: 80,
              borderRadius: "50%",
              background: "var(--c-surface-3, #2A2F45)",
              border: "3px solid var(--c-border-strong, #3D4360)",
              margin: "0 auto 16px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              fontSize: 32,
            }}
          >
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={displayName}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              <span
                style={{
                  fontWeight: 900,
                  color: "var(--c-text-primary, #F0F2F8)",
                }}
              >
                {displayName.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <h1
            style={{
              fontSize: "var(--fs-xl, 24px)",
              fontWeight: 700,
              color: "var(--c-text-primary, #F0F2F8)",
              margin: "0 0 4px",
            }}
          >
            Hi, {displayName.split(" ")[0]} 👋
          </h1>
          <p
            style={{
              fontSize: "var(--fs-base, 15px)",
              color: "var(--c-text-muted, #8891AA)",
              margin: 0,
            }}
          >
            What are you doing today?
          </p>
        </div>

        {/* Role cards */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${Math.min(roles.length, 3)}, 1fr)`,
            gap: 16,
            width: "100%",
            maxWidth: 640,
          }}
        >
          {roles.map((role) =>
            role ? (
              <RoleCard
                key={role.key}
                role={role}
                onSelect={handleRoleSelect}
              />
            ) : null,
          )}
        </div>

        {/* Logout link */}
        <button
          onClick={handleLogout}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            color: "var(--c-text-muted, #8891AA)",
            fontSize: "var(--fs-sm, 13px)",
            padding: "8px 16px",
            borderRadius: "var(--radius-sm, 8px)",
            transition: "color var(--motion-fast, 100ms)",
          }}
          onMouseEnter={(e) =>
            (e.currentTarget.style.color = "var(--c-status-error, #DC2626)")
          }
          onMouseLeave={(e) =>
            (e.currentTarget.style.color = "var(--c-text-muted, #8891AA)")
          }
        >
          ← Not you? Switch user
        </button>
      </div>
    </div>
  );
}

// ── RoleCard ──────────────────────────────────────────────────────────────────
function RoleCard({
  role,
  onSelect,
}: {
  role: RoleConfig;
  onSelect: (r: RoleConfig) => void;
}) {
  return (
    <button
      aria-label={`Start as ${role.label}`}
      onClick={() => onSelect(role)}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        padding: "28px 16px",
        minHeight: "var(--touch-keypad, 80px)",
        background: "var(--c-surface, #1A1D27)",
        border: `1px solid var(--c-border, #2E3347)`,
        borderRadius: "var(--radius-xl, 20px)",
        cursor: "pointer",
        transition: "all var(--motion-base, 180ms)",
        position: "relative",
        overflow: "hidden",
      }}
      onMouseEnter={(e) => {
        const el = e.currentTarget as HTMLElement;
        el.style.borderColor = role.accentColor;
        el.style.background = "var(--c-surface-2, #22263A)";
        el.style.transform = "translateY(-2px)";
        el.style.boxShadow = "var(--shadow-md, 0 4px 12px rgba(0,0,0,0.45))";
      }}
      onMouseLeave={(e) => {
        const el = e.currentTarget as HTMLElement;
        el.style.borderColor = "var(--c-border, #2E3347)";
        el.style.background = "var(--c-surface, #1A1D27)";
        el.style.transform = "none";
        el.style.boxShadow = "none";
      }}
      onMouseDown={(e) => {
        (e.currentTarget as HTMLElement).style.transform = "scale(0.97)";
      }}
      onMouseUp={(e) => {
        (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)";
      }}
    >
      {/* Accent top bar */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          background: role.accentColor,
          borderRadius: "20px 20px 0 0",
        }}
      />

      <span style={{ fontSize: 40, lineHeight: 1 }}>{role.icon}</span>
      <div style={{ textAlign: "center" }}>
        <div
          style={{
            fontSize: "var(--fs-lg, 20px)",
            fontWeight: 700,
            color: "var(--c-text-primary, #F0F2F8)",
          }}
        >
          {role.label}
        </div>
        <div
          style={{
            fontSize: "var(--fs-xs, 11px)",
            color: "var(--c-text-muted, #8891AA)",
            marginTop: 4,
          }}
        >
          {role.description}
        </div>
      </div>
    </button>
  );
}
