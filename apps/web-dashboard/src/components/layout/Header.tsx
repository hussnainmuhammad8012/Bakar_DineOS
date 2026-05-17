'use client';

import { Bell, Globe, Search, LogOut, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/components/providers/ThemeProvider';
import NotificationsDrawer from '@/components/NotificationsDrawer';

export default function Header() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [notifOpen, setNotifOpen] = useState(false);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  };

  return (
    <header className="flex h-16 items-center justify-between border-b border-border bg-surface px-6 backdrop-blur-sm">
      {/* Search */}
      <div className="relative flex w-72 items-center">
        <Search className="absolute left-3 h-4 w-4 text-slate-500" />
        <input
          type="search"
          placeholder="Search orders, items, staff..."
          className="input pl-9 text-sm"
        />
      </div>

      <div className="flex items-center gap-2">
        {/* Theme toggle */}
        <button 
          className="btn btn-ghost btn-icon" 
          onClick={toggleTheme}
          title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
        >
          {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </button>

        {/* Language toggle (en/ur) */}
        <button className="btn btn-ghost btn-icon" title="Language">
          <Globe className="h-4 w-4" />
        </button>

        {/* Notifications */}
        <button
          className="btn btn-ghost btn-icon relative"
          onClick={() => setNotifOpen(true)}
        >
          <Bell className="h-4 w-4" />
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-brand-500" />
        </button>

        {/* Avatar / logout */}
        <button
          onClick={handleLogout}
          className="btn btn-ghost btn-icon"
          title="Logout"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>

      <NotificationsDrawer open={notifOpen} onClose={() => setNotifOpen(false)} />
    </header>
  );
}
