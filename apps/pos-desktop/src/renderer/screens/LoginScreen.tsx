/**
 * Screen 1 — Login (PIN) (Part 7.3)
 *
 * Layout: user photo grid left, PIN keypad right.
 * - Rate limiting: 5 failures → 15 min lockout (enforced in main)
 * - Outside-shift warning with manager override prompt
 */
import React, { useState, useCallback } from "react";
import { useAuthStore } from "../stores/authStore.ts";
import { useUIStore } from "../stores/index.ts";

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
  const { setOverlay } = useUIStore();

  // Load real users from DB
  React.useEffect(() => {
    window.pos
      .invoke("pos:user:list", {})
      .then((result: any) => setUsers(result as LocalUser[]));
  }, []);

  const handlePinKey = useCallback(
    (key: string) => {
      if (key === "backspace") {
        setPin((p) => p.slice(0, -1));
        return;
      }
      if (key === "clear") {
        setPin("");
        return;
      }
      if (pin.length >= 6) return;
      setPin((p) => p + key);
    },
    [pin],
  );

  const handleLogin = useCallback(async () => {
    if (!selectedUser || pin.length < 4) return;
    setIsLoading(true);
    setError("");

    try {
      const result = await window.pos.invoke("pos:auth:login", {
        user_id: selectedUser.id,
        pin,
      });
      login(result.user, result.shift_session_id, result.permissions);
      // Signal App.tsx to route based on role + shift state
      // The mock/main process emits pos:ui:post_login after this call.
      // In real IPC the main process fires the event; in mock it happens in invoke.
      // As a fallback, also set overlay directly if event doesn't fire:
      if (!result.shift_open) {
        setOverlay("outside_shift" as any);
      }
      // App.tsx listens for pos:ui:post_login and will do the actual routing.
    } catch (err: any) {
      setError(err.message ?? "Login failed");
      setPin("");
    } finally {
      setIsLoading(false);
    }
  }, [selectedUser, pin]);

  // Auto-login after 4+ digit pin entry
  React.useEffect(() => {
    if (pin.length >= 4 && selectedUser) {
      handleLogin();
    }
  }, [pin]);

  return (
    <div className="login-screen">
      {/* Offline banner — always visible */}
      <OfflineBanner />

      <div className="login-layout">
        {/* User grid */}
        <div className="user-grid">
          <h2 className="user-grid-title">Select User</h2>
          <div className="user-cards">
            {users.map((user) => (
              <UserCard
                key={user.id}
                user={user}
                isSelected={selectedUser?.id === user.id}
                onSelect={() => {
                  setSelectedUser(user);
                  setPin("");
                  setError("");
                }}
              />
            ))}
          </div>
        </div>

        {/* PIN Pad */}
        <div className="pin-section">
          {selectedUser ? (
            <>
              <div className="selected-user-info">
                <div className="user-avatar">
                  {selectedUser.avatar_url ? (
                    <img src={selectedUser.avatar_url} alt="" />
                  ) : (
                    <span className="avatar-initial">
                      {selectedUser.full_name[0]}
                    </span>
                  )}
                </div>
                <h3>{selectedUser.display_name ?? selectedUser.full_name}</h3>
                <span className="role-badge">{selectedUser.role_keys[0]}</span>
              </div>

              <div className="pin-dots">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className={`pin-dot ${i < pin.length ? "filled" : ""}`}
                  />
                ))}
              </div>

              {error && <div className="pin-error">{error}</div>}

              <PinKeypad onKey={handlePinKey} disabled={isLoading} />
            </>
          ) : (
            <div className="select-user-prompt">
              <div className="prompt-icon">👆</div>
              <p>Select a user to continue</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function UserCard({
  user,
  isSelected,
  onSelect,
}: {
  user: LocalUser;
  isSelected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      className={`user-card ${isSelected ? "selected" : ""}`}
      onClick={onSelect}
    >
      <div className="user-card-avatar">
        {user.avatar_url ? (
          <img src={user.avatar_url} alt={user.full_name} />
        ) : (
          <span>{user.full_name[0]}</span>
        )}
      </div>
      <span className="user-card-name">
        {user.display_name ?? user.full_name.split(" ")[0]}
      </span>
    </button>
  );
}

function PinKeypad({
  onKey,
  disabled,
}: {
  onKey: (key: string) => void;
  disabled: boolean;
}) {
  const keys = [
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "clear",
    "0",
    "backspace",
  ];
  return (
    <div className="pin-keypad">
      {keys.map((k) => (
        <button
          key={k}
          className={`pin-key ${k === "backspace" || k === "clear" ? "pin-key-action" : ""}`}
          onClick={() => onKey(k)}
          disabled={disabled}
        >
          {k === "backspace" ? "⌫" : k === "clear" ? "C" : k}
        </button>
      ))}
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
    <div className="offline-banner">
      <span>⚠️</span>
      <span>
        {!is_online ? "Offline mode" : ""}
        {outbox_depth > 0 ? ` — ${outbox_depth} records pending sync` : ""}
      </span>
    </div>
  );
}
