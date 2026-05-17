import React from "react";
import { useAuthStore } from "../stores/authStore.ts";
import { useUIStore } from "../stores/index.ts";
import type { Overlay } from "../stores/index.ts";
import OfflineBanner from "../components/OfflineBanner.tsx";
import { Monitor, LayoutDashboard, BarChart3, Settings, LogOut } from "lucide-react";

interface RoleConfig {
  key: string;
  label: string;
  description: string;
  icon: React.ElementType;
  overlay: Overlay;
  accentColor: string;
}

const ROLE_CONFIGS: RoleConfig[] = [
  { key: "cashier", label: "Cashier", description: "Order entry, payments, receipts", icon: Monitor, overlay: "main_order", accentColor: "var(--c-success)" },
  { key: "waiter", label: "Waiter", description: "Floor plan, table management, order relay", icon: LayoutDashboard, overlay: "waiter_floor" as Overlay, accentColor: "var(--c-info)" },
  { key: "manager", label: "Manager", description: "Live snapshot, voids, shift summary", icon: BarChart3, overlay: "manager_snap" as Overlay, accentColor: "var(--c-warning)" },
  { key: "admin", label: "Admin", description: "Full access — manager view + settings", icon: Settings, overlay: "manager_snap" as Overlay, accentColor: "var(--c-danger)" },
];

export default function RoleSelectorScreen() {
  const { user, logout } = useAuthStore();
  const { setOverlay } = useUIStore();

  if (!user) return null;

  const availableRoles = ROLE_CONFIGS.filter((r) => user.role_keys.includes(r.key));
  const roles = availableRoles.length > 0 ? availableRoles : [ROLE_CONFIGS[0]!];
  const displayName = user.display_name ?? user.full_name ?? "User";

  return (
    <div className="app-root" style={{ background: "var(--c-bg)" }}>
      <OfflineBanner />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "var(--space-6)", gap: "var(--space-6)" }}>
        {/* Avatar + greeting */}
        <div style={{ textAlign: "center" }}>
          <div style={{ width: 72, height: 72, borderRadius: "50%", background: "var(--c-surface-3)", border: "2px solid var(--c-border)", margin: "0 auto var(--space-4)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
            {user.avatar_url
              ? <img src={user.avatar_url} alt={displayName} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              : <span style={{ fontSize: "var(--fs-large)", fontWeight: 700, color: "var(--c-text-primary)" }}>{displayName.charAt(0).toUpperCase()}</span>
            }
          </div>
          <h1 style={{ fontSize: "var(--fs-large)", fontWeight: 700, color: "var(--c-text-primary)", marginBottom: "var(--space-1)" }}>
            Hi, {displayName.split(" ")[0]}
          </h1>
          <p style={{ fontSize: "var(--fs-standard)", color: "var(--c-text-muted)" }}>What are you doing today?</p>
        </div>

        {/* Role cards */}
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(roles.length, 3)}, 1fr)`, gap: "var(--space-3)", width: "100%", maxWidth: 600 }}>
          {roles.map((role) => role ? <RoleCard key={role.key} role={role} onSelect={(r) => setOverlay(r.overlay)} /> : null)}
        </div>

        <button onClick={() => { logout(); setOverlay("login"); }} className="btn btn-ghost">
          <LogOut size={14} /> Switch User
        </button>
      </div>
    </div>
  );
}

function RoleCard({ role, onSelect }: { role: RoleConfig; onSelect: (r: RoleConfig) => void }) {
  const Icon = role.icon;
  return (
    <button
      aria-label={`Start as ${role.label}`}
      onClick={() => onSelect(role)}
      style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "var(--space-3)", padding: "var(--space-5) var(--space-4)", background: "var(--c-surface)", border: "1px solid var(--c-border)", borderRadius: "var(--radius-lg)", cursor: "pointer", transition: "all var(--motion-smooth)", position: "relative", overflow: "hidden" }}
      onMouseEnter={(e) => { const el = e.currentTarget as HTMLElement; el.style.borderColor = role.accentColor; el.style.background = "var(--c-surface-2)"; el.style.transform = "translateY(-2px)"; el.style.boxShadow = "var(--c-shadow-md)"; }}
      onMouseLeave={(e) => { const el = e.currentTarget as HTMLElement; el.style.borderColor = "var(--c-border)"; el.style.background = "var(--c-surface)"; el.style.transform = "none"; el.style.boxShadow = "none"; }}
      onMouseDown={(e) => { (e.currentTarget as HTMLElement).style.transform = "scale(0.97)"; }}
      onMouseUp={(e) => { (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)"; }}
    >
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, background: role.accentColor, borderRadius: "var(--radius-lg) var(--radius-lg) 0 0" }} />
      <div style={{ width: 48, height: 48, borderRadius: "var(--radius-lg)", background: "var(--c-surface-2)", border: "1px solid var(--c-border)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Icon size={24} color={role.accentColor} />
      </div>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: "var(--fs-section)", fontWeight: 700, color: "var(--c-text-primary)" }}>{role.label}</div>
        <div style={{ fontSize: "var(--fs-secondary)", color: "var(--c-text-muted)", marginTop: "var(--space-1)" }}>{role.description}</div>
      </div>
    </button>
  );
}
