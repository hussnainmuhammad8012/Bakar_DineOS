/**
 * HeaderBar — DESIGN_GUIDE §6.1
 * Brand mark, global search (Ctrl+K), Table View, Order Inquiry, theme toggle
 */
import React, { useEffect, useRef, useState } from "react";
import { useUIStore } from "../stores/index.ts";
import { useAuthStore } from "../stores/authStore.ts";

interface HeaderBarProps {
  onTableView?: () => void;
  onOrderInquiry?: () => void;
  onSearch?: (query: string) => void;
}

export default function HeaderBar({ onTableView, onOrderInquiry, onSearch }: HeaderBarProps) {
  const { theme, toggleTheme } = useUIStore();
  const { user } = useAuthStore();
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Ctrl+K shortcut to focus search
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <header className="header-bar">
      {/* Brand */}
      <div className="header-brand">
        <div className="header-brand-mark">🍽️</div>
        <span>Golden Oven POS</span>
      </div>

      {/* Global Search */}
      <div className="header-search">
        <span className="header-search-icon">🔍</span>
        <input
          ref={inputRef}
          type="text"
          placeholder="Search item by name or code..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            onSearch?.(e.target.value);
          }}
        />
        <span className="header-search-kbd">Ctrl+K</span>
      </div>

      {/* Actions */}
      <div className="header-actions">
        <button className="header-btn" onClick={onTableView} title="Table View">
          <span>🪑</span> Table View
        </button>
        <button className="header-btn header-btn-primary" onClick={onOrderInquiry} title="Order Inquiry">
          <span>📋</span> Order Inquiry
        </button>
        <button
          className="theme-toggle"
          onClick={toggleTheme}
          title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        >
          {theme === "dark" ? "☀️" : "🌙"}
        </button>
        {user && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginLeft: 4 }}>
            <div
              style={{
                width: 28, height: 28, borderRadius: "50%",
                background: "var(--c-primary)", display: "flex",
                alignItems: "center", justifyContent: "center",
                fontSize: 12, fontWeight: 700, color: "#fff",
              }}
            >
              {(user.display_name ?? user.full_name)?.charAt(0)?.toUpperCase() ?? "U"}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
