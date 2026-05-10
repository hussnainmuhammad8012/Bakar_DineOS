'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, ShoppingCart, UtensilsCrossed, Users,
  BarChart3, Settings, PackageSearch, Shield, Star, MessageSquare,
  ChevronLeft,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useState } from 'react';

const navItems = [
  { href: '/',           icon: LayoutDashboard, label: 'Dashboard' },
  { href: '/orders',     icon: ShoppingCart,     label: 'Orders' },
  { href: '/menu',       icon: UtensilsCrossed,  label: 'Menu' },
  { href: '/users',      icon: Users,            label: 'Users' },
  { href: '/reports',    icon: BarChart3,        label: 'Reports' },
  { href: '/inventory',  icon: PackageSearch,    label: 'Inventory',  flag: 'inventory' },
  { href: '/compliance', icon: Shield,           label: 'Compliance', flag: 'fbr' },
  { href: '/loyalty',    icon: Star,             label: 'Loyalty',    flag: 'loyalty' },
  { href: '/reviews',    icon: MessageSquare,    label: 'Reviews',    flag: 'reviews' },
  { href: '/settings',   icon: Settings,         label: 'Settings' },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={clsx(
        'relative flex flex-col border-r border-slate-700/60 bg-slate-900/80 backdrop-blur-sm transition-all duration-300',
        collapsed ? 'w-16' : 'w-60'
      )}
    >
      {/* Brand */}
      <div className="flex h-16 items-center gap-3 border-b border-slate-700/60 px-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-brand bg-brand-500 text-xs font-bold text-black">
          D
        </div>
        {!collapsed && (
          <span className="text-base font-bold tracking-tight text-slate-100">
            Dine-OS
          </span>
        )}
      </div>

      {/* Nav items */}
      <nav className="flex-1 space-y-1 overflow-y-auto p-2 scrollbar-thin">
        {navItems.map(({ href, icon: Icon, label }) => {
          const isActive = pathname === href || (href !== '/' && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={clsx('nav-item', isActive && 'nav-item-active')}
              title={collapsed ? label : undefined}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span>{label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Collapse toggle */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3 top-20 flex h-6 w-6 items-center justify-center rounded-full border border-slate-700 bg-slate-800 text-slate-400 hover:text-slate-100"
      >
        <ChevronLeft
          className={clsx('h-3 w-3 transition-transform', collapsed && 'rotate-180')}
        />
      </button>
    </aside>
  );
}
