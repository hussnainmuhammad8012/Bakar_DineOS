import { Tabs } from 'expo-router';
import { LayoutDashboard, ShoppingCart, BarChart3, Bell, Settings } from 'lucide-react-native';
import { useEffect } from 'react';
import { useAuthStore } from '../../src/store/auth';
import type { AuthState } from '../../src/store/auth';
import { getSocket, disconnectSocket } from '../../src/lib/socket';
import { useQueryClient } from '@tanstack/react-query';

export default function MainLayout() {
  const tenantId = useAuthStore((s: AuthState) => s.tenantId);
  const userId = useAuthStore((s: AuthState) => s.userId);
  const qc = useQueryClient();

  useEffect(() => {
    if (!tenantId || !userId) return;

    let mounted = true;

    getSocket(tenantId, userId).then((socket) => {
      if (!mounted) return;
      socket.on('order:created', () => qc.invalidateQueries({ queryKey: ['orders'] }));
      socket.on('order:updated', () => qc.invalidateQueries({ queryKey: ['orders'] }));
      socket.on('void:requested', () => qc.invalidateQueries({ queryKey: ['voids'] }));
      socket.on('branch:online', () => qc.invalidateQueries({ queryKey: ['branches'] }));
      socket.on('branch:offline', () => qc.invalidateQueries({ queryKey: ['branches'] }));
    });

    return () => {
      mounted = false;
      disconnectSocket();
    };
  }, [tenantId, userId, qc]);

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: '#0f172a' },
        headerTintColor: '#f1f5f9',
        tabBarStyle: { backgroundColor: '#0f172a', borderTopColor: '#334155' },
        tabBarActiveTintColor: '#10b981',
        tabBarInactiveTintColor: '#64748b',
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => <LayoutDashboard size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
          tabBarIcon: ({ color }) => <ShoppingCart size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="voids"
        options={{
          title: 'Approvals',
          tabBarIcon: ({ color }) => <Bell size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: 'Reports',
          tabBarIcon: ({ color }) => <BarChart3 size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color }) => <Settings size={24} color={color} />,
        }}
      />
    </Tabs>
  );
}
