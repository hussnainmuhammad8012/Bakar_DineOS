import React, { useState, useEffect, useCallback, useRef } from "react";
import { useTablesStore, useUIStore } from "../stores/index.ts";
import { useAuthStore } from "../stores/authStore.ts";
import { useActiveOrderStore } from "../stores/activeOrderStore.ts";
import OfflineBanner from "../components/OfflineBanner.tsx";
import { useToast } from "../hooks/useToast.ts";
import { ulid } from "@pos/sync-protocol";
import { LayoutDashboard, Monitor, Users, UsersRound, Settings, Calendar, AlertTriangle, MonitorPlay, ChevronRight, X, ArrowRightLeft, Combine, RefreshCw } from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────────────
type TableStatus = "free" | "occupied" | "reserved" | "bill_printed" | "out_of_service";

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
const STATUS_STYLES: Record<TableStatus, { bg: string; color: string; label: string }> = {
  free: { bg: "var(--c-success-bg)", color: "var(--c-success)", label: "Free" },
  occupied: { bg: "var(--c-danger-bg)", color: "var(--c-danger)", label: "Occupied" },
  reserved: { bg: "var(--c-info-bg)", color: "var(--c-info)", label: "Reserved" },
  bill_printed: { bg: "var(--c-warning-bg)", color: "var(--c-warning)", label: "Bill Printed" },
  out_of_service: { bg: "var(--c-surface-3)", color: "var(--c-text-muted)", label: "Out of Service" },
};

export default function WaiterFloorScreen() {
  const { sections: rawSections, tables: rawTables, load, updateTableStatus } = useTablesStore();
  const { setOverlay } = useUIStore();
  const { user } = useAuthStore();
  const { toast } = useToast();

  const [activeHallId, setActiveHallId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const sections = rawSections as unknown as Section[];
  const tables = rawTables as unknown as Table[];

  const halls = sections.filter((s) => !s.parent_hall_id);
  const allHallLabel = { id: "_all", name: "All Areas" };
  const hallTabs = [allHallLabel, ...halls];

  useEffect(() => {
    if (halls.length > 0 && activeHallId === null && halls[0]) {
      setActiveHallId(halls[0].id);
    }
  }, [halls, activeHallId]);

  useEffect(() => {
    async function fetchTables() {
      setIsLoading(true);
      try {
        const data = await window.pos.invoke("pos:tables:get_grid", { outlet_id: "OUTLET001" });
        load(data);
      } catch (err: any) {
        toast(`Tables load failed: ${err.message}`, "error");
      } finally {
        setIsLoading(false);
      }
    }
    fetchTables();
    const interval = setInterval(fetchTables, 30_000);
    return () => clearInterval(interval);
  }, []);

  const visibleSections = activeHallId === "_all" || activeHallId === null
    ? sections
    : sections.filter((s) => s.parent_hall_id === activeHallId || s.id === activeHallId);

  const visibleTables = tables.filter((t) => visibleSections.some((s) => s.id === t.section_id));

  async function handleTableTap(table: Table) {
    if (table.status === "out_of_service") {
      toast(`Table ${table.name} is out of service`, "warning");
      return;
    }
    if (table.status === "free") {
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
      if (table.active_order_id) {
        try {
          const orderData = await window.pos.invoke("pos:order:get", { order_id: table.active_order_id });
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
      case "transfer": toast(`Transfer for ${tableName} — coming soon`, "info"); break;
      case "merge": toast(`Merge for ${tableName} — coming soon`, "info"); break;
      case "oos":
        try {
          await window.pos.invoke("pos:tables:set_status", { table_id: tableId, status: "out_of_service" });
          updateTableStatus(tableId, "out_of_service");
          toast(`${tableName} marked out of service`, "warning");
        } catch (err: any) { toast(`Failed: ${err.message}`, "error"); }
        break;
      case "reserve":
        try {
          await window.pos.invoke("pos:tables:set_status", { table_id: tableId, status: "reserved" });
          updateTableStatus(tableId, "reserved");
          toast(`${tableName} reserved`, "info");
        } catch (err: any) { toast(`Failed: ${err.message}`, "error"); }
        break;
      case "clear":
        try {
          await window.pos.invoke("pos:tables:set_status", { table_id: tableId, status: "free" });
          updateTableStatus(tableId, "free");
          toast(`${tableName} cleared`, "success");
        } catch (err: any) { toast(`Failed: ${err.message}`, "error"); }
        break;
    }
    setContextMenu(null);
  }

  return (
    <div className="app-root" onClick={() => contextMenu && setContextMenu(null)}>
      <OfflineBanner />

      {/* Header */}
      <div className="header-bar" style={{ padding: '0 var(--space-4)', display: 'flex', alignItems: 'center' }}>
        <div className="header-brand" style={{ marginRight: 'var(--space-4)' }}>
          <LayoutDashboard size={20} className="text-secondary" />
          Floor Plan
        </div>

        <div className="category-tabs" style={{ flex: 1, borderBottom: 'none', padding: 0, background: 'transparent' }}>
          {hallTabs.map((hall) => (
            <button
              key={hall.id}
              className={`cat-pill ${activeHallId === hall.id || (hall.id === "_all" && activeHallId === null) ? 'active' : ''}`}
              onClick={() => setActiveHallId(hall.id === "_all" ? null : hall.id)}
            >
              {hall.name}
            </button>
          ))}
        </div>

        <button className="btn btn-secondary" onClick={() => setOverlay("main_order")}>
          <Monitor size={14} /> Counter View
        </button>
      </div>

      {/* Main Floor Area */}
      <div style={{ flex: 1, overflowY: "auto", padding: 'var(--space-5)', background: 'var(--c-bg)' }}>
        {isLoading && tables.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--c-text-muted)' }}>
            <RefreshCw size={32} className="spin" style={{ marginBottom: 'var(--space-3)' }} />
            <span>Loading floor plan...</span>
          </div>
        ) : visibleTables.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--c-text-muted)' }}>
            <LayoutDashboard size={48} opacity={0.2} style={{ marginBottom: 'var(--space-3)' }} />
            <span>No tables configured for this area</span>
          </div>
        ) : (
          visibleSections.map((section) => {
            const sectionTables = visibleTables.filter((t) => t.section_id === section.id);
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
      </div>

      {/* Footer Status Bar */}
      <FloorStatusBar tables={visibleTables} />

      {/* Context Menu */}
      {contextMenu && (
        <TableContextMenu menu={contextMenu} onAction={handleContextAction} onClose={() => setContextMenu(null)} />
      )}
    </div>
  );
}

// ── Subcomponents ─────────────────────────────────────────────────────────────

function SectionBlock({ section, tables, onTap, onLongPress }: { section: Section; tables: Table[]; onTap: (t: Table) => void; onLongPress: (t: Table, e: React.MouseEvent) => void }) {
  return (
    <div style={{ marginBottom: 'var(--space-6)' }}>
      <h3 style={{ fontSize: 'var(--fs-secondary)', fontWeight: 600, color: 'var(--c-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 'var(--space-3)' }}>
        {section.name}
      </h3>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 'var(--space-3)' }}>
        {tables.map((table) => <TableTile key={table.id} table={table} onTap={onTap} onLongPress={onLongPress} />)}
      </div>
    </div>
  );
}

function TableTile({ table, onTap, onLongPress }: { table: Table; onTap: (t: Table) => void; onLongPress: (t: Table, e: React.MouseEvent) => void }) {
  const { bg, color, label } = STATUS_STYLES[table.status] ?? STATUS_STYLES.free;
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
    if (!didLongPress.current) onTap(table);
  }

  return (
    <button
      onMouseDown={handleMouseDown} onMouseUp={handleMouseUp} onClick={handleClick}
      onMouseLeave={handleMouseUp}
      style={{
        background: bg, color: color,
        border: `1px solid ${color}`,
        borderRadius: "var(--radius-lg)",
        minHeight: "100px",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        cursor: isOos ? "not-allowed" : "pointer",
        opacity: isOos ? 0.6 : 1,
        position: "relative",
        boxShadow: "var(--c-shadow-sm)",
        transition: "all var(--motion-fast)",
      }}
    >
      <span style={{ fontSize: "var(--fs-page)", fontWeight: 700, marginBottom: 'var(--space-1)' }}>{table.name}</span>
      <span style={{ fontSize: "var(--fs-label)", opacity: 0.8 }}>{label}</span>
      
      {table.status === "occupied" && (table.active_order_item_count ?? 0) > 0 && (
        <div style={{ position: "absolute", top: 8, right: 8, background: color, color: '#fff', fontSize: '10px', fontWeight: 700, padding: "2px 6px", borderRadius: "var(--radius-pill)" }}>
          {table.active_order_item_count} items
        </div>
      )}
      <div style={{ position: "absolute", bottom: 8, display: 'flex', alignItems: 'center', gap: 4, fontSize: '10px', opacity: 0.7 }}>
        <UsersRound size={12} /> {table.capacity}
      </div>
    </button>
  );
}

function FloorStatusBar({ tables }: { tables: Table[] }) {
  const counts = {
    free: tables.filter((t) => t.status === "free").length,
    occupied: tables.filter((t) => t.status === "occupied").length,
    bill_printed: tables.filter((t) => t.status === "bill_printed").length,
    reserved: tables.filter((t) => t.status === "reserved").length,
  };
  return (
    <div className="table-status-bar">
      <div className="status-card available"><span>Free</span><span className="count">{counts.free}</span></div>
      <div className="status-card occupied"><span>Occupied</span><span className="count">{counts.occupied}</span></div>
      <div className="status-card reserved"><span>Reserved</span><span className="count">{counts.reserved}</span></div>
      <div className="status-card" style={{ background: 'var(--c-warning-bg)', color: 'var(--c-warning)', border: '1px solid rgba(245,158,11,0.2)' }}><span>Bill Printed</span><span className="count">{counts.bill_printed}</span></div>
    </div>
  );
}

function TableContextMenu({ menu, onAction, onClose }: { menu: ContextMenuState; onAction: (action: string) => void; onClose: () => void }) {
  const { tableId, tableName, status } = menu;
  const isOccupied = status === "occupied" || status === "bill_printed";
  const isFree = status === "free";
  const isOos = status === "out_of_service";

  const actions = [
    isOccupied && { id: "transfer", label: "Transfer Table", icon: ArrowRightLeft },
    isOccupied && { id: "merge", label: "Merge Tables", icon: Combine },
    !isOos && { id: "oos", label: "Mark Out of Service", icon: AlertTriangle },
    isFree && { id: "reserve", label: "Reserve", icon: Calendar },
    isOos && { id: "clear", label: "Mark Available", icon: MonitorPlay },
  ].filter(Boolean) as any[];

  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 1000 }} />
      <div className="modal-content" style={{ position: "fixed", top: menu.y, left: menu.x, zIndex: 1001, padding: 0, minWidth: '220px' }}>
        <div style={{ padding: 'var(--space-3)', borderBottom: '1px solid var(--c-border)', fontWeight: 600 }}>
          Table {tableName}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {actions.map((action) => (
            <button
              key={action.id}
              onClick={() => onAction(action.id)}
              style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', width: '100%', padding: 'var(--space-3)', background: 'transparent', border: 'none', color: 'var(--c-text-primary)', textAlign: 'left', cursor: 'pointer' }}
              onMouseEnter={(e) => e.currentTarget.style.background = 'var(--c-surface-2)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
            >
              <action.icon size={16} className="text-secondary" /> {action.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
