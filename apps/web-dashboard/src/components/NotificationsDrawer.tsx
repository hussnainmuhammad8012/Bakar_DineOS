'use client';

import { X, Bell, Check } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { clsx } from 'clsx';
import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';

interface Notification {
  id: string;
  title: string;
  body: string;
  type: string;
  is_read: boolean;
  created_at: number;
  link_screen?: string;
}

export default function NotificationsDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    setMounted(true);
  }, []);

  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiClient.get<{ notifications: Notification[] }>('/notifications'),
    enabled: open,
  });

  const markRead = useMutation({
    mutationFn: (id: string) => apiClient.patch(`/notifications/${id}/read`, {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const notifications = data?.notifications ?? [];

  if (!mounted) return null;

  return createPortal(
    <>
      {open && (
        <div
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-md"
          onClick={onClose}
        />
      )}
      <div
        className={clsx(
          'fixed right-0 top-0 z-[110] h-full w-96 border-l border-white/5 bg-slate-950/98 shadow-[0_0_50px_rgba(0,0,0,0.5)] backdrop-blur-2xl transition-transform duration-500 ease-in-out',
          open ? 'translate-x-0' : 'translate-x-full'
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/5 bg-slate-900/20 px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500/10 text-brand-500">
              <Bell className="h-4 w-4" />
            </div>
            <span className="text-lg font-bold tracking-tight text-white">Notifications</span>
          </div>
          <button 
            onClick={onClose} 
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="h-[calc(100vh-4rem)] overflow-y-auto scrollbar-thin">
          {notifications.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 px-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-900/50 text-slate-700">
                <Bell className="h-8 w-8 opacity-20" />
              </div>
              <div>
                <p className="text-base font-semibold text-slate-300">No notifications yet</p>
                <p className="mt-1 text-sm text-slate-500">We'll notify you when something important happens in your outlet.</p>
              </div>
            </div>
          ) : (
            notifications.map(n => (
              <div
                key={n.id}
                className={clsx(
                  'group relative border-b border-white/5 p-5 transition-all hover:bg-white/[0.02]',
                  !n.is_read && 'bg-brand-500/[0.03]'
                )}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p className={clsx('text-sm font-semibold', !n.is_read ? 'text-white' : 'text-slate-400')}>
                        {n.title}
                      </p>
                      {!n.is_read && (
                        <span className="h-1.5 w-1.5 rounded-full bg-brand-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]" />
                      )}
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-slate-400">{n.body}</p>
                    <p className="mt-2 text-[10px] font-medium uppercase tracking-wider text-slate-600">
                      {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  {!n.is_read && (
                    <button
                      onClick={() => markRead.mutate(n.id)}
                      className="mt-1 flex h-6 w-6 items-center justify-center rounded-md bg-brand-500/10 text-brand-500 opacity-0 transition-opacity hover:bg-brand-500 hover:text-black group-hover:opacity-100"
                      title="Mark as read"
                    >
                      <Check className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>,
    document.body
  );
}
