'use client';

import { Bell, LogOut, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/components/providers/ThemeProvider';
import { useAuthStore } from '@/store/auth';
import NotificationsDrawer from '@/components/NotificationsDrawer';

export default function Header() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [notifOpen, setNotifOpen] = useState(false);
  const logout = useAuthStore((state) => state.logout);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      logout();
      router.replace('/login');
      router.refresh();
    }
  };

  return (
    <header className="flex h-16 items-center justify-between border-b border-border bg-surface px-6 backdrop-blur-sm">
      <div className="flex items-center">
        <span className="text-sm font-medium text-slate-400">Restaurant operations</span>
      </div>

      <div className="flex items-center gap-2">
        <button className="btn btn-ghost btn-icon" onClick={toggleTheme} title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}>
          {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </button>
        <button className="btn btn-ghost btn-icon relative" onClick={() => setNotifOpen(true)} aria-label="Open notifications">
          <Bell className="h-4 w-4" />
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-brand-500" />
        </button>
        <button onClick={handleLogout} className="btn btn-ghost btn-icon" title="Logout" aria-label="Logout">
          <LogOut className="h-4 w-4" />
        </button>
      </div>

      <NotificationsDrawer open={notifOpen} onClose={() => setNotifOpen(false)} />
    </header>
  );
}
