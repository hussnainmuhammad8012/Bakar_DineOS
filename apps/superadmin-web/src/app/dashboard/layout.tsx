'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { decodeJwt } from 'jose';
import {
  LayoutDashboard, Users, CreditCard, Key, FileText,
  Activity, LogOut, ChevronRight, Shield, Bell,
  MapPin, LifeBuoy, Smartphone, Receipt
} from 'lucide-react';
import NotificationCenter from '@/components/NotificationCenter';
import AdminProfileModal from '@/components/AdminProfileModal';

const NAV = [
  { href: '/dashboard',          icon: LayoutDashboard, label: 'Overview' },
  { href: '/dashboard/clients',  icon: Users,           label: 'Clients' },
  { href: '/dashboard/fleet',    icon: MapPin,          label: 'Fleet Status' },
  { href: '/dashboard/tickets',  icon: LifeBuoy,        label: 'Support Tickets' },
  { href: '/dashboard/invoices', icon: Receipt,         label: 'Billing & Invoices' },
  { href: '/dashboard/plans',    icon: CreditCard,      label: 'Plans' },
  { href: '/dashboard/licenses', icon: Key,             label: 'License Keys' },
  { href: '/dashboard/versions', icon: Smartphone,      label: 'App Versions' },
  { href: '/dashboard/audit',    icon: FileText,        label: 'Audit Logs' },
  { href: '/dashboard/health',   icon: Activity,        label: 'System Health' },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [admin, setAdmin] = useState<any>({});
  const [showProfileModal, setShowProfileModal] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('superadmin_token');
    if (!token) { router.push('/'); return; }
    try {
      const payload = decodeJwt(token);
      // Check expiry
      if (payload.exp && payload.exp * 1000 < Date.now()) {
        localStorage.removeItem('superadmin_token');
        router.push('/');
        return;
      }
      setAdmin(payload);
    } catch {
      router.push('/');
    }
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('superadmin_token');
    router.push('/');
  };

  if (!admin) {
    return (
      <div className="min-h-screen bg-[#0b1120] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const initials = (admin.full_name || admin.email || 'A').charAt(0).toUpperCase();
  const displayName = admin.full_name || admin.email?.split('@')[0] || 'Admin';

  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100 flex">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 border-r border-white/5 bg-slate-950/60 backdrop-blur-xl flex flex-col fixed h-full z-10">
        {/* Logo */}
        <div className="px-6 py-5 border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center font-bold text-white text-sm shadow-lg shadow-emerald-500/30">
              D
            </div>
            <div>
              <p className="font-bold text-sm text-white tracking-tight">Dine-OS</p>
              <p className="text-[10px] text-emerald-400 font-semibold uppercase tracking-widest">Platform Admin</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto scrollbar-hide">
          {NAV.map(({ href, icon: Icon, label }) => {
            const isActive = pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 group ${
                  isActive
                    ? 'bg-emerald-500/10 text-emerald-400 shadow-inner'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
                }`}
              >
                <Icon size={17} />
                <span>{label}</span>
                {isActive && (
                  <div className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* User Info */}
        <div className="mt-auto p-4 border-t border-white/5 space-y-4">
          <button 
            onClick={() => setShowProfileModal(true)}
            className="w-full flex items-center gap-3 p-2 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 hover:border-white/10 transition-all text-left group"
          >
            <div className="w-10 h-10 rounded-lg bg-emerald-500/20 border border-emerald-500/20 flex items-center justify-center text-sm font-bold text-emerald-400 group-hover:scale-110 transition-transform">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-200 truncate">{displayName}</p>
              <p className="text-[10px] text-slate-500 truncate">{admin.email || 'Authenticated'}</p>
            </div>
            <Shield size={14} className="ml-auto text-emerald-500 shrink-0 opacity-50 group-hover:opacity-100 transition-opacity" />
          </button>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all duration-150 text-sm font-medium"
          >
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 ml-64 min-h-screen flex flex-col">
        {/* Topbar */}
        <header className="h-14 border-b border-white/5 bg-slate-950/40 backdrop-blur-xl sticky top-0 z-10 flex items-center px-8 gap-4">
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <ChevronRight size={14} />
            <span className="text-slate-200 font-medium capitalize">
              {pathname.split('/').filter(Boolean).slice(-1)[0]?.replace(/-/g, ' ') || 'Overview'}
            </span>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <NotificationCenter />
          </div>
        </header>

        {/* Page content */}
        <div className="flex-1 p-8">
          {children}
        </div>
      </main>

      {showProfileModal && (
        <AdminProfileModal 
          currentEmail={admin.email || ''} 
          currentName={admin.full_name || ''} 
          onClose={() => setShowProfileModal(false)} 
          onUpdate={(newEmail, newName) => setAdmin({ ...admin, email: newEmail, full_name: newName })}
        />
      )}
    </div>
  );
}
