/**
 * WaiterFloorScreen — POS-004
 *
 * Floor plan view for waiters.
 * - Top tab bar: Halls (table_sections grouped by parent_id)
 * - Table grid: coloured tiles by status
 * - Tap free → assign & open order builder
 * - Tap occupied → resume existing order
 * - Long-press (500ms) → context menu: Transfer | Merge | Mark OOS | Reserve
 *
 * Table status colors from tokens.css:
 *   free          → --c-table-free       (#16A34A)
 *   occupied      → --c-table-occupied   (#991B1B)
 *   reserved      → --c-table-reserved   (#B45309)
 *   bill_printed  → --c-table-bill-printed (#1D4ED8)
 *   out_of_service→ --c-table-out-of-service (#525C75)
 */
import React, { useState, useEffect, useCallback, useRef } from "react";
import { useTablesStore, useUIStore } from "../stores/index.ts";
import { useAuthStore } from "../stores/authStore.ts";
import { useActiveOrderStore } from "../stores/activeOrderStore.ts";
import OfflineBanner from "../components/OfflineBanner.tsx";
import { useToast } from "../hooks/useToast.ts";
import { ulid } from "@pos/sync-protocol";

// ── Types ─────────────────────────────────────────────────────────────────────
type TableStatus =
  | "free"
  | "occupied"
  | "reserved"
  | "bill_printed"
  | "out_of_service";

interface Table {
  id: string;
  name: string;
  section_id: string;
  capacity: number;
  status: TableStatus;
  active_order_id?: string;
  active_order_item_count?: number;
}

interface Section {
  id: string;
  name: string;
  parent_hall_id: string | null;
  sort_order: number;
}

interface ContextMenuState {
  tableId: string;
  tableName: string;
  status: TableStatus;
  x: number;
  y: number;
}

// ── Status helpers ────────────────────────────────────────────────────────────
const STATUS_STYLES: Record<
  TableStatus,
  { bg: string; border: string; label: string }
> = {
  free: {
    bg: "var(--c-table-free, #16A34A)",
    border: "rgba(22,163,74,0.4)",
    label: "Free",
  },
  occupied: {
    bg: "var(--c-table-occupied, #991B1B)",
    border: "rgba(153,27,27,0.4)",
    label: "Occupied",
  },
  reserved: {
    bg: "var(--c-table-reserved, #B45309)",
    border: "rgba(180,83,9,0.4)",
    label: "Reserved",
  },
  bill_printed: {
    bg: "var(--c-table-bill-printed, #1D4ED8)",
    border: "rgba(29,78,216,0.4)",
    label: "Bill Printed",
  },
  out_of_service: {
    bg: "var(--c-table-out-of-service, #525C75)",
    border: "rgba(82,92,117,0.4)",
    label: "Out of Service",
  },
};

function fmt(n: number) {
  return `PKR\u00A0${n.toLocaleString("en-PK", { minimumFractionDigits: 0 })}`;
}

// ── WaiterFloorScreen ─────────────────────────────────────────────────────────
export default function WaiterFloorScreen() {
  const {
    sections: rawSections,
    tables: rawTables,
    load,
    updateTableStatus,
  } = useTablesStore();
  const { setOverlay } = useUIStore();
  const { user } = useAuthStore();
  const { toast } = useToast();

  const [activeHallId, setActiveHallId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Cast to typed arrays (store uses IPC contract types)
  const sections = rawSections as unknown as Section[];
  const tables = rawTables as unknown as Table[];

  // Derive halls (sections that are parents — no parent themselves)
  const halls = sections.filter((s) => !s.parent_hall_id);
  const allHallLabel = { id: "_all", name: "All Areas" };
  const hallTabs = [allHallLabel, ...halls];

  // Init: select first hall
  useEffect(() => {
    if (halls.length > 0 && activeHallId === null && halls[0]) {
      setActiveHallId(halls[0].id);
    }
  }, [halls, activeHallId]);

  // Load tables from IPC
  useEffect(() => {
    async function fetchTables() {
      setIsLoading(true);
      try {
        const data = await window.pos.invoke("pos:tables:get_grid", {
          outlet_id: "OUTLET001",
        });
        load(data);
      } catch (err: any) {
        toast(`Tables load failed: ${err.message}`, "error");
      } finally {
        setIsLoading(false);
      }
    }
    fetchTables();

    // Refresh every 30s
    const interval = setInterval(fetchTables, 30_000);
    return () => clearInterval(interval);
  }, []);

  // Filter sections belonging to active hall
  const visibleSections =
    activeHallId === "_all" || activeHallId === null
      ? sections
      : sections.filter(
          (s) => s.parent_hall_id === activeHallId || s.id === activeHallId,
        );

  // Filter tables by visible sections
  const visibleTables = tables.filter((t) =>
    visibleSections.some((s) => s.id === t.section_id),
  );

  async function handleTableTap(table: Table) {
    if (table.status === "out_of_service") {
      toast(`Table ${table.name} is out of service`, "warning");
      return;
    }
    if (table.status === "free") {
      // Assign table and open order builder
      try {
        updateTableStatus(table.id, "occupied");
        useActiveOrderStore.getState().setTable(table.id);
        if (user) useActiveOrderStore.getState().setWaiter(user.id);
        setOverlay("main_order");
        toast(`Table ${table.name} assigned`, "success");
      } catch (err: any) {
        toast(`Failed to assign table: ${err.message}`, "error");
      }
    } else if (table.status === "occupied" || table.status === "bill_printed") {
      // Resume existing order
      if (table.active_order_id) {
        try {
          const orderData = await window.pos.invoke("pos:order:get", {
            order_id: table.active_order_id,
          });
          // Reload active order from existing order data — simplified for now
          setOverlay("main_order");
          toast(`Resumed order at ${table.name}`, "info");
        } catch (err: any) {
          toast(`Could not load order: ${err.message}`, "error");
        }
      } else {
        setOverlay("main_order");
      }
    } else if (table.status === "reserved") {
      toast(`Table ${table.name} is reserved. Long-press to manage.`, "info");
    }
  }

  function handleLongPress(table: Table, event: React.MouseEvent) {
    setContextMenu({
      tableId: table.id,
      tableName: table.name,
      status: table.status,
      x: Math.min(event.clientX, window.innerWidth - 180),
      y: Math.min(event.clientY, window.innerHeight - 220),
    });
  }

  async function handleContextAction(action: string) {
    if (!contextMenu) return;
    const { tableId, tableName } = contextMenu;

    switch (action) {
      case "transfer":
        toast(`Transfer for ${tableName} — coming soon`, "info");
        break;
      case "merge":
        toast(`Merge for ${tableName} — coming soon`, "info");
        break;
      case "oos":
        try {
          await window.pos.invoke("pos:tables:set_status", {
            table_id: tableId,
            status: "out_of_service",
          });
          updateTableStatus(tableId, "out_of_service");
          toast(`${tableName} marked out of service`, "warning");
        } catch (err: any) {
          toast(`Failed: ${err.message}`, "error");
        }
        break;
      case "reserve":
        try {
          await window.pos.invoke("pos:tables:set_status", {
            table_id: tableId,
            status: "reserved",
          });
          updateTableStatus(tableId, "reserved");
          toast(`${tableName} reserved`, "info");
        } catch (err: any) {
          toast(`Failed: ${err.message}`, "error");
        }
        break;
      case "clear":
        try {
          await window.pos.invoke("pos:tables:set_status", {
            table_id: tableId,
            status: "free",
          });
          updateTableStatus(tableId, "free");
          toast(`${tableName} cleared`, "success");
        } catch (err: any) {
          toast(`Failed: ${err.message}`, "error");
        }
        break;
    }
    setContextMenu(null);
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100vh",
        background: "var(--c-bg, #0F1117)",
        fontFamily: "var(--font-sans)",
      }}
      onClick={() => contextMenu && setContextMenu(null)}
    >
      <OfflineBanner />

      {/* ── Top bar ─────────────────────────────────────────────────── */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          padding: "0 16px",
          borderBottom: "1px solid var(--c-border, #2E3347)",
          background: "var(--c-surface, #1A1D27)",
          height: 52,
          gap: 8,
          flexShrink: 0,
        }}
      >
        <span
          style={{
            fontSize: "var(--fs-md, 17px)",
            fontWeight: 700,
            color: "var(--c-text-primary, #F0F2F8)",
            marginRight: 8,
          }}
        >
          🍽️ Floor
        </span>
        {/* Hall tabs */}
        <div style={{ display: "flex", gap: 4, overflowX: "auto", flex: 1 }}>
          {hallTabs.map((hall) => (
            <HallTab
              key={hall.id}
              label={hall.name}
              active={
                activeHallId === hall.id ||
                (hall.id === "_all" && activeHallId === null)
              }
              onClick={() =>
                setActiveHallId(hall.id === "_all" ? null : hall.id)
              }
            />
          ))}
        </div>
        {/* Legend */}
        <StatusLegend />
        {/* Nav to cashier */}
        <button
          onClick={() => setOverlay("main_order")}
          style={{
            padding: "6px 14px",
            borderRadius: 20,
            background: "var(--c-surface-2, #22263A)",
            border: "1px solid var(--c-border, #2E3347)",
            color: "var(--c-text-secondary, #C5CAD8)",
            fontSize: 13,
            cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          🖥️ Counter
        </button>
      </div>

      {/* ── Sections + Table grids ───────────────────────────────────── */}
      <div style={{ flex: 1, overflowY: "auto", padding: 16 }}>
        {isLoading && tables.length === 0 ? (
          <LoadingState />
        ) : visibleTables.length === 0 ? (
          <EmptyState />
        ) : (
          visibleSections.map((section) => {
            const sectionTables = visibleTables.filter(
              (t) => t.section_id === section.id,
            );
            if (sectionTables.length === 0) return null;
            return (
              <SectionBlock
                key={section.id}
                section={section}
                tables={sectionTables}
                onTap={handleTableTap}
                onLongPress={handleLongPress}
              />
            );
          })
        )}
        {/* Fallback: tables with no section match */}
        {!isLoading &&
          visibleTables.length > 0 &&
          visibleTables.filter(
            (t) => !visibleSections.some((s) => s.id === t.section_id),
          ).length > 0 && (
            <SectionBlock
              section={{
                id: "_misc",
                name: "Other Tables",
                parent_hall_id: null,
                sort_order: 99,
              }}
              tables={visibleTables.filter(
                (t) => !visibleSections.some((s) => s.id === t.section_id),
              )}
              onTap={handleTableTap}
              onLongPress={handleLongPress}
            />
          )}
      </div>

      {/* ── Status bar ──────────────────────────────────────────────── */}
      <FloorStatusBar tables={visibleTables} />

      {/* ── Context menu ────────────────────────────────────────────── */}
      {contextMenu && (
        <TableContextMenu
          menu={contextMenu}
          onAction={handleContextAction}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
}

// ── SectionBlock ──────────────────────────────────────────────────────────────
function SectionBlock({
  section,
  tables,
  onTap,
  onLongPress,
}: {
  section: Section;
  tables: Table[];
  onTap: (t: Table) => void;
  onLongPress: (t: Table, e: React.MouseEvent) => void;
}) {
  return (
    <div style={{ marginBottom: 24 }}>
      <h3
        style={{
          fontSize: "var(--fs-sm, 13px)",
          fontWeight: 700,
          color: "var(--c-text-muted, #8891AA)",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          marginBottom: 10,
          margin: "0 0 10px",
        }}
      >
        {section.name}
      </h3>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(100px, 1fr))",
          gap: 10,
        }}
      >
        {tables.map((table) => (
          <TableTile
            key={table.id}
            table={table}
            onTap={onTap}
            onLongPress={onLongPress}
          />
        ))}
      </div>
    </div>
  );
}

// ── TableTile ─────────────────────────────────────────────────────────────────
function TableTile({
  table,
  onTap,
  onLongPress,
}: {
  table: Table;
  onTap: (t: Table) => void;
  onLongPress: (t: Table, e: React.MouseEvent) => void;
}) {
  const { bg, label } = STATUS_STYLES[table.status] ?? STATUS_STYLES.free;
  const isOos = table.status === "out_of_service";
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const didLongPress = useRef(false);

  function handleMouseDown(e: React.MouseEvent) {
    didLongPress.current = false;
    longPressTimer.current = setTimeout(() => {
      didLongPress.current = true;
      onLongPress(table, e);
    }, 500);
  }

  function handleMouseUp() {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
  }

  function handleClick() {
    if (!didLongPress.current) {
      onTap(table);
    }
  }

  return (
    <button
      aria-label={`Table ${table.name} — ${label}`}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onClick={handleClick}
      style={{
        background: bg,
        color: "#fff",
        border: "none",
        borderRadius: "var(--radius-md, 12px)",
        minHeight: "var(--touch-keypad, 80px)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
        cursor: isOos ? "not-allowed" : "pointer",
        opacity: isOos ? 0.6 : 1,
        position: "relative",
        boxShadow: "var(--shadow-sm, 0 1px 2px rgba(0,0,0,0.4))",
        transition:
          "transform var(--motion-fast, 100ms), box-shadow var(--motion-fast, 100ms)",
        userSelect: "none",
      }}
      onMouseEnter={(e) => {
        if (!isOos) {
          (e.currentTarget as HTMLElement).style.transform = "scale(1.03)";
          (e.currentTarget as HTMLElement).style.boxShadow =
            "var(--shadow-md, 0 4px 12px rgba(0,0,0,0.45))";
        }
      }}
      onMouseLeave={(e) => {
        const el = e.currentTarget as HTMLElement;
        el.style.transform = "none";
        el.style.boxShadow = "var(--shadow-sm, 0 1px 2px rgba(0,0,0,0.4))";
        if (longPressTimer.current) clearTimeout(longPressTimer.current);
        handleMouseUp();
      }}
    >
      {/* Table name */}
      <span
        style={{
          fontSize: "var(--fs-md, 17px)",
          fontWeight: 900,
          lineHeight: 1,
        }}
      >
        {table.name}
      </span>
      {/* Status label */}
      <span style={{ fontSize: "var(--fs-xs, 11px)", opacity: 0.85 }}>
        {label}
      </span>
      {/* Order item count badge */}
      {table.status === "occupied" &&
        (table.active_order_item_count ?? 0) > 0 && (
          <span
            style={{
              position: "absolute",
              top: 6,
              right: 6,
              background: "rgba(0,0,0,0.4)",
              borderRadius: 10,
              fontSize: 10,
              fontWeight: 700,
              padding: "1px 5px",
              lineHeight: 1.4,
            }}
          >
            {table.active_order_item_count}
          </span>
        )}
      {/* Capacity chip */}
      <span style={{ fontSize: 9, opacity: 0.65 }}>♟ {table.capacity}</span>
    </button>
  );
}

// ── HallTab ───────────────────────────────────────────────────────────────────
function HallTab({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        whiteSpace: "nowrap",
        padding: "6px 16px",
        minHeight: 34,
        borderRadius: "var(--radius-pill, 999px)",
        border: active
          ? "1px solid var(--c-status-print, #0EA5E9)"
          : "1px solid var(--c-border, #2E3347)",
        background: active ? "rgba(14,165,233,0.12)" : "transparent",
        color: active
          ? "var(--c-status-print, #0EA5E9)"
          : "var(--c-text-secondary, #C5CAD8)",
        fontSize: "var(--fs-sm, 13px)",
        fontWeight: active ? 700 : 500,
        cursor: "pointer",
        transition: "all var(--motion-fast, 100ms)",
        flexShrink: 0,
      }}
    >
      {label}
    </button>
  );
}

// ── StatusLegend ──────────────────────────────────────────────────────────────
function StatusLegend() {
  return (
    <div
      style={{ display: "flex", gap: 8, alignItems: "center", flexShrink: 0 }}
    >
      {(
        Object.entries(STATUS_STYLES) as [
          TableStatus,
          { bg: string; label: string },
        ][]
      ).map(([key, s]) => (
        <div
          key={key}
          style={{ display: "flex", alignItems: "center", gap: 4 }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: s.bg,
              flexShrink: 0,
            }}
          />
          <span style={{ fontSize: 10, color: "var(--c-text-muted, #8891AA)" }}>
            {s.label}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── FloorStatusBar ────────────────────────────────────────────────────────────
function FloorStatusBar({ tables }: { tables: Table[] }) {
  const counts = {
    free: tables.filter((t) => t.status === "free").length,
    occupied: tables.filter((t) => t.status === "occupied").length,
    bill_printed: tables.filter((t) => t.status === "bill_printed").length,
    reserved: tables.filter((t) => t.status === "reserved").length,
    out_of_service: tables.filter((t) => t.status === "out_of_service").length,
  };
  return (
    <div
      style={{
        display: "flex",
        gap: 24,
        padding: "8px 16px",
        background: "var(--c-surface, #1A1D27)",
        borderTop: "1px solid var(--c-border, #2E3347)",
        flexShrink: 0,
      }}
    >
      {[
        {
          label: "Free",
          count: counts.free,
          color: "var(--c-table-free, #16A34A)",
        },
        {
          label: "Occupied",
          count: counts.occupied,
          color: "var(--c-table-occupied, #991B1B)",
        },
        {
          label: "Bill Printed",
          count: counts.bill_printed,
          color: "var(--c-table-bill-printed, #1D4ED8)",
        },
        {
          label: "Reserved",
          count: counts.reserved,
          color: "var(--c-table-reserved, #B45309)",
        },
        {
          label: "OOS",
          count: counts.out_of_service,
          color: "var(--c-table-out-of-service, #525C75)",
        },
      ].map((item) => (
        <div
          key={item.label}
          style={{ display: "flex", gap: 6, alignItems: "center" }}
        >
          <span
            style={{
              fontSize: "var(--fs-lg, 20px)",
              fontWeight: 900,
              color: item.color,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {item.count}
          </span>
          <span
            style={{
              fontSize: "var(--fs-xs, 11px)",
              color: "var(--c-text-muted, #8891AA)",
            }}
          >
            {item.label}
          </span>
        </div>
      ))}
      <span
        style={{
          marginLeft: "auto",
          fontSize: "var(--fs-xs, 11px)",
          color: "var(--c-text-disabled, #5A6175)",
        }}
      >
        {tables.length} tables total
      </span>
    </div>
  );
}

// ── TableContextMenu ──────────────────────────────────────────────────────────
function TableContextMenu({
  menu,
  onAction,
  onClose,
}: {
  menu: ContextMenuState;
  onAction: (action: string) => void;
  onClose: () => void;
}) {
  const { tableId, tableName, status } = menu;
  const isOccupied = status === "occupied" || status === "bill_printed";
  const isFree = status === "free";
  const isOos = status === "out_of_service";

  const actions = [
    isOccupied && { id: "transfer", label: "↔ Transfer Table", icon: "↔" },
    isOccupied && { id: "merge", label: "⊕ Merge Tables", icon: "⊕" },
    !isOos && { id: "oos", label: "🔧 Mark Out of Service", icon: "🔧" },
    isFree && { id: "reserve", label: "📅 Reserve", icon: "📅" },
    isOos && { id: "clear", label: "✓ Mark Available", icon: "✓" },
  ].filter(Boolean) as { id: string; label: string; icon: string }[];

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{ position: "fixed", inset: 0, zIndex: 400 }}
      />
      {/* Menu card */}
      <div
        style={{
          position: "fixed",
          top: menu.y,
          left: menu.x,
          zIndex: 401,
          background: "var(--c-surface, #1A1D27)",
          border: "1px solid var(--c-border-strong, #3D4360)",
          borderRadius: "var(--radius-md, 12px)",
          boxShadow: "var(--shadow-lg, 0 8px 32px rgba(0,0,0,0.55))",
          minWidth: 200,
          overflow: "hidden",
          animation: "modal-pop 120ms ease forwards",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: "10px 14px",
            borderBottom: "1px solid var(--c-border, #2E3347)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <span
            style={{
              fontWeight: 700,
              fontSize: "var(--fs-sm, 13px)",
              color: "var(--c-text-primary, #F0F2F8)",
            }}
          >
            Table {tableName}
          </span>
          <StatusBadge status={status} />
        </div>

        {actions.map((action) => (
          <button
            key={action.id}
            onClick={() => onAction(action.id)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              width: "100%",
              padding: "11px 14px",
              background: "none",
              border: "none",
              borderBottom:
                "1px solid var(--c-divider, rgba(255,255,255,0.05))",
              color: "var(--c-text-secondary, #C5CAD8)",
              fontSize: "var(--fs-sm, 13px)",
              cursor: "pointer",
              minHeight: 44,
              textAlign: "left",
              transition: "background var(--motion-fast, 100ms)",
            }}
            onMouseEnter={(e) =>
              (e.currentTarget.style.background = "var(--c-surface-2, #22263A)")
            }
            onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
          >
            {action.label}
          </button>
        ))}

        <button
          onClick={onClose}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            width: "100%",
            padding: "11px 14px",
            background: "none",
            border: "none",
            color: "var(--c-text-muted, #8891AA)",
            fontSize: "var(--fs-sm, 13px)",
            cursor: "pointer",
            minHeight: 44,
            textAlign: "left",
          }}
        >
          Cancel
        </button>
      </div>
    </>
  );
}

function StatusBadge({ status }: { status: TableStatus }) {
  const { bg, label } = STATUS_STYLES[status] ?? STATUS_STYLES.free;
  return (
    <span
      style={{
        fontSize: 10,
        fontWeight: 700,
        padding: "1px 7px",
        borderRadius: 10,
        background: `${bg}33`,
        color: bg,
      }}
    >
      {label}
    </span>
  );
}

function LoadingState() {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        height: 300,
        gap: 12,
        color: "var(--c-text-muted, #8891AA)",
      }}
    >
      <span style={{ fontSize: 48 }}>⏳</span>
      <span>Loading floor plan…</span>
    </div>
  );
}

function EmptyState() {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        height: 300,
        gap: 12,
        color: "var(--c-text-muted, #8891AA)",
      }}
    >
      <span style={{ fontSize: 48 }}>🍽️</span>
      <span>No tables configured for this area</span>
    </div>
  );
}
