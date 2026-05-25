import React, { useState, useEffect, useRef, useCallback } from "react";
import { useAuthStore } from "../stores/authStore.ts";
import { useUIStore } from "../stores/index.ts";
import { UserCircle, Sun, Moon } from "lucide-react";
import LogoBrand from "../components/LogoBrand.tsx";

interface LocalUser {
  id: string;
  full_name: string;
  display_name: string | null;
  avatar_url: string | null;
  role_keys: string[];
}

export default function LoginScreen() {
  const [users, setUsers] = useState<LocalUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<LocalUser | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  
  const { login } = useAuthStore();
  const { setOverlay, theme, toggleTheme } = useUIStore();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    window.pos
      .invoke("pos:user:list", {})
      .then((result: any) => setUsers(result as LocalUser[]));
  }, []);

  // Auto-focus input when user is selected
  useEffect(() => {
    if (selectedUser) {
      inputRef.current?.focus();
    }
  }, [selectedUser]);

  const handleLogin = useCallback(async (currentPin: string) => {
    if (!selectedUser || currentPin.length !== 4) return;
    setIsLoading(true);
    setError("");

    try {
      const result = await window.pos.invoke("pos:auth:login", {
        user_id: selectedUser.id,
        pin: currentPin,
      });
      login(result.user, result.shift_session_id, result.permissions);
      if (!result.shift_open) {
        setOverlay("outside_shift" as any);
      }
    } catch (err: any) {
      setError(err.message ?? "Login failed");
      setPin("");
      inputRef.current?.focus();
    } finally {
      setIsLoading(false);
    }
  }, [selectedUser, login, setOverlay]);

  const handlePinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/\D/g, '').slice(0, 4);
    setPin(val);
    if (val.length === 4) {
      // Small timeout to allow the dot to render before freezing UI
      setTimeout(() => handleLogin(val), 50);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setSelectedUser(null);
      setPin("");
      setError("");
    }
  };

  return (
    <div className="login-screen">
      <OfflineBanner />

      {/* Logo centred above auth panel */}
      <div style={{ position: 'absolute', top: 28, left: '50%', transform: 'translateX(-50%)' }}>
        <LogoBrand height={90} />
      </div>

      {/* Theme toggle */}
      <button
        onClick={toggleTheme}
        title="Toggle theme"
        style={{ position: 'fixed', top: 10, right: 12, zIndex: 100, width: 30, height: 30, borderRadius: 'var(--radius-sm)', background: 'var(--c-surface-2)', border: '1px solid var(--c-border)', color: 'var(--c-text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        {theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
      </button>
      
      <div className="auth-panel">
        <div className="auth-users">
          <div className="auth-users-header">
            <input type="text" className="auth-search" placeholder="Search user..." autoFocus={!selectedUser} />
          </div>
          <div className="auth-user-list">
            {users.map((user) => (
              <div
                key={user.id}
                className={`auth-user-item ${selectedUser?.id === user.id ? 'selected' : ''}`}
                onClick={() => {
                  setSelectedUser(user);
                  setPin("");
                  setError("");
                }}
              >
                <div className="auth-avatar">
                  {user.avatar_url ? (
                    <img src={user.avatar_url} alt="" style={{width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover'}} />
                  ) : (
                    user.full_name.charAt(0)
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: 'var(--fs-standard)', fontWeight: 500, color: 'var(--c-text-primary)' }}>
                    {user.display_name ?? user.full_name}
                  </span>
                  <span style={{ fontSize: 'var(--fs-label)', color: 'var(--c-text-muted)', textTransform: 'capitalize' }}>
                    {user.role_keys[0]}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="auth-pin-area">
          {selectedUser ? (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-5)' }}>
                <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--c-surface-3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, fontWeight: 600, color: 'var(--c-text-primary)', border: '1px solid var(--c-border)' }}>
                  {selectedUser.avatar_url ? (
                    <img src={selectedUser.avatar_url} alt="" style={{width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover'}} />
                  ) : (
                    selectedUser.full_name.charAt(0)
                  )}
                </div>
                <h3 style={{ fontSize: 'var(--fs-section)', fontWeight: 500, color: 'var(--c-text-primary)', margin: 0 }}>
                  Enter PIN
                </h3>
              </div>

              <div className="pin-display" onClick={() => inputRef.current?.focus()}>
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className={`pin-dot ${i < pin.length ? 'filled' : ''}`} />
                ))}
              </div>

              <input
                ref={inputRef}
                type="password"
                inputMode="numeric"
                maxLength={4}
                className="pin-input-hidden"
                value={pin}
                onChange={handlePinChange}
                onKeyDown={handleKeyDown}
                disabled={isLoading}
                autoComplete="off"
              />

              {error ? (
                <div style={{ color: 'var(--c-danger)', fontSize: 'var(--fs-secondary)', marginTop: 'var(--space-2)' }}>{error}</div>
              ) : (
                <div style={{ color: 'var(--c-text-muted)', fontSize: 'var(--fs-label)', marginTop: 'var(--space-2)' }}>
                  Press Esc to cancel
                </div>
              )}
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: 'var(--c-text-muted)', gap: 'var(--space-3)' }}>
              <UserCircle size={32} />
              <span style={{ fontSize: 'var(--fs-standard)' }}>Select your profile to continue</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function OfflineBanner() {
  const { is_online, outbox_depth } = (window as any).__syncStatus ?? {
    is_online: true,
    outbox_depth: 0,
  };
  if (is_online && outbox_depth === 0) return null;
  return (
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, background: 'var(--c-warning)', color: '#000', fontSize: 'var(--fs-label)', fontWeight: 600, padding: '4px', textAlign: 'center', zIndex: 1000 }}>
      {!is_online ? "Offline Mode" : ""}
      {outbox_depth > 0 ? ` • ${outbox_depth} pending` : ""}
    </div>
  );
}
