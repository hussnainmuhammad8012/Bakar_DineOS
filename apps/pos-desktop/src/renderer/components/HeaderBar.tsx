import React, { useEffect, useRef, useState } from "react";
import { useUIStore } from "../stores/index.ts";
import { useAuthStore } from "../stores/authStore.ts";
import { Search, LayoutGrid, ListOrdered, Sun, Moon, ChevronDown, LogOut, User } from "lucide-react";
import LogoBrand from "./LogoBrand.tsx";

interface HeaderBarProps {
  onTableView?: () => void;
  onOrderInquiry?: () => void;
  onSearch?: (query: string) => void;
}

export default function HeaderBar({ onTableView, onOrderInquiry, onSearch }: HeaderBarProps) {
  const { theme, toggleTheme, setOverlay } = useUIStore();
  const { user, logout } = useAuthStore();
  const [search, setSearch] = useState("");
  const [showUserMenu, setShowUserMenu] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    if (showUserMenu) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showUserMenu]);

  return (
    <header className="header-bar">
      {/* Brand */}
      <div className="header-brand">
        <LogoBrand height={34} />
      </div>

      {/* Search */}
      <div className="header-search">
        <span className="header-search-icon"><Search size={12} /></span>
        <input
          ref={inputRef}
          type="text"
          placeholder="Search item by name or code..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); onSearch?.(e.target.value); }}
        />
        <span className="header-search-kbd">Ctrl+K</span>
      </div>

      {/* Nav actions */}
      <div className="header-actions">
        <button className="btn btn-ghost" onClick={onTableView} style={{ gap: 5, fontSize: 'var(--fs-standard)', fontWeight: 500, color: 'var(--c-text-secondary)' }}>
          <LayoutGrid size={13} style={{ color: 'var(--c-primary)' }} />
          Table View
        </button>

        <div style={{ width: 1, height: 14, background: 'var(--c-border)' }} />

        <button className="btn btn-ghost" onClick={onOrderInquiry} style={{ gap: 5, fontSize: 'var(--fs-standard)', fontWeight: 500, color: 'var(--c-text-secondary)' }}>
          <ListOrdered size={13} style={{ color: 'var(--c-primary)' }} />
          Order Inquiry
        </button>

        <div style={{ width: 1, height: 14, background: 'var(--c-border)' }} />

        <button className="btn btn-ghost" onClick={toggleTheme} style={{ gap: 4, fontSize: 'var(--fs-standard)', fontWeight: 500, color: 'var(--c-text-secondary)' }}>
          Theme
          {theme === "dark" ? <Moon size={12} /> : <Sun size={12} />}
          <ChevronDown size={10} />
        </button>

        {user && (
          <div ref={menuRef} style={{ position: 'relative', marginLeft: 2 }}>
            {/* Avatar button */}
            <button
              onClick={() => setShowUserMenu(v => !v)}
              style={{ width: 26, height: 26, borderRadius: '50%', background: 'var(--c-primary)', border: showUserMenu ? '2px solid var(--c-primary-hover)' : '2px solid transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: '#fff', cursor: 'pointer', transition: 'all var(--motion-fast)' }}
            >
              {(user.display_name ?? user.full_name)?.charAt(0)?.toUpperCase() ?? "U"}
            </button>

            {/* Dropdown */}
            {showUserMenu && (
              <div style={{ position: 'absolute', top: 'calc(100% + 6px)', right: 0, width: 192, background: 'var(--c-surface)', border: '1px solid var(--c-border)', borderRadius: 'var(--radius-md)', boxShadow: '0 8px 24px rgba(0,0,0,0.18)', zIndex: 999, overflow: 'hidden' }}>
                {/* User info */}
                <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--c-border)', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ width: 30, height: 30, borderRadius: '50%', background: 'var(--c-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                    {(user.display_name ?? user.full_name)?.charAt(0)?.toUpperCase() ?? "U"}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--c-text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {user.display_name ?? user.full_name ?? "User"}
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--c-text-muted)', marginTop: 1 }}>
                      {(user as any).role ?? "Cashier"}
                    </div>
                  </div>
                </div>

                {/* Menu items */}
                <div style={{ padding: '4px 0' }}>
                  <button
                    onClick={() => { setShowUserMenu(false); }}
                    style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '7px 12px', background: 'transparent', border: 'none', color: 'var(--c-text-secondary)', fontSize: 12, cursor: 'pointer', textAlign: 'left', transition: 'background var(--motion-fast)' }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'var(--c-surface-2)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    <User size={13} /> Profile
                  </button>
                  <div style={{ height: 1, background: 'var(--c-border)', margin: '2px 0' }} />
                  <button
                    onClick={() => { logout(); setOverlay("login"); setShowUserMenu(false); }}
                    style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '7px 12px', background: 'transparent', border: 'none', color: 'var(--c-danger)', fontSize: 12, fontWeight: 600, cursor: 'pointer', textAlign: 'left', transition: 'background var(--motion-fast)' }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'var(--c-danger-bg)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    <LogOut size={13} /> Logout
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
