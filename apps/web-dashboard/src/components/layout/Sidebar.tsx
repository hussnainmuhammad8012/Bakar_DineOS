'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, ShoppingCart, UtensilsCrossed, Users,
  BarChart3, Settings, PackageSearch, Shield, Star, MessageSquare,
  ChevronLeft, ChefHat, Building2, Wallet, ClipboardCheck, Tags,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useState } from 'react';
import { useAuthStore } from '@/store/auth';

type RoleKey = 'owner' | 'admin' | 'outlet_manager' | 'manager' | 'accountant' | 'auditor' | 'store_keeper' | 'inventory' | 'brand_hq' | 'brand_manager';

interface NavItem {
  href: string;
  icon: React.ElementType;
  label: string;
  roles: RoleKey[];
}

const navItems: NavItem[] = [
  { href: '/home',       icon: LayoutDashboard, label: 'Dashboard', roles: ['owner','admin','outlet_manager','manager','accountant','auditor','store_keeper','inventory','brand_hq','brand_manager'] },
  { href: '/outlets',    icon: Building2,       label: 'Outlets',   roles: ['owner','admin','brand_hq','brand_manager'] },
  { href: '/brands',     icon: Tags,             label: 'Brands',    roles: ['owner','admin','brand_hq','brand_manager'] },
  { href: '/orders',     icon: ShoppingCart,    label: 'Orders',    roles: ['owner','admin','outlet_manager','manager','accountant','auditor'] },
  { href: '/menu',       icon: UtensilsCrossed, label: 'Menu',      roles: ['owner','admin','outlet_manager','manager','brand_hq','brand_manager'] },
  { href: '/recipes',    icon: ChefHat,         label: 'Recipes',   roles: ['owner','admin'] },
  { href: '/users',      icon: Users,           label: 'Users',     roles: ['owner','admin','outlet_manager','manager'] },
  { href: '/reports',    icon: BarChart3,       label: 'Reports',   roles: ['owner','admin','outlet_manager','manager','accountant','auditor','brand_hq','brand_manager'] },
  { href: '/finance',    icon: Wallet,          label: 'Finance',   roles: ['owner','admin','accountant'] },
  { href: '/audit',      icon: ClipboardCheck,  label: 'Audit',     roles: ['owner','admin','auditor'] },
  { href: '/inventory',  icon: PackageSearch,   label: 'Inventory', roles: ['owner','admin','outlet_manager','manager','store_keeper','inventory','auditor'] },
  { href: '/compliance', icon: Shield,          label: 'Compliance',roles: ['owner','admin','outlet_manager','manager','auditor'] },
  { href: '/loyalty',    icon: Star,             label: 'Loyalty',   roles: ['owner','admin'] },
  { href: '/reviews',    icon: MessageSquare,    label: 'Reviews',  roles: ['owner','admin','outlet_manager','manager'] },
  { href: '/settings',   icon: Settings,         label: 'Settings', roles: ['owner','admin','outlet_manager','manager','accountant','auditor','store_keeper','inventory','brand_hq','brand_manager'] },
];

function hasAnyRole(userRoles: string[], allowed: RoleKey[]): boolean {
  return allowed.some((r) => userRoles.includes(r));
}

export default function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const { user } = useAuthStore();
  const roleKeys = user?.role_keys ?? [];

  const visibleItems = navItems.filter((item) => hasAnyRole(roleKeys, item.roles));

  return (
    <aside
      className={clsx(
        'relative flex flex-col border-r border-border bg-surface transition-all duration-300',
        collapsed ? 'w-16' : 'w-60'
      )}
    >
      {/* Brand */}
      <div className="flex h-16 items-center gap-3 border-b border-border px-4">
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
        {visibleItems.map(({ href, icon: Icon, label }) => {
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
