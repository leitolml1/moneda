import { Bell } from 'lucide-react';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
} from '../../api/notifications.js';
import { formatTime } from '../../lib/format.js';
import { useI18n } from '../../i18n/I18nProvider.js';

export function NotificationBell() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const countQuery = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: getUnreadCount,
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: 1,
  });

  const listQuery = useQuery({
    queryKey: ['notifications', 'list'],
    queryFn: getNotifications,
    enabled: open,
    staleTime: 30_000,
    retry: 1,
  });

  const markReadMutation = useMutation({
    mutationFn: markAsRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications', 'list'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: markAllAsRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications', 'list'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
    },
  });

  const unreadCount = countQuery.data?.data.count ?? 0;
  const notifications = listQuery.data?.data ?? [];

  const handleMarkRead = (id: string) => {
    void markReadMutation.mutate(id);
  };

  const handleMarkAllRead = () => {
    void markAllReadMutation.mutate();
  };

  const toggle = () => setOpen((prev) => !prev);

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={toggle}
        aria-label={t('topbar.notifications')}
        aria-expanded={open}
        className="relative inline-flex h-7 w-7 items-center justify-center rounded-xs border border-border bg-surface text-text-secondary transition-state hover:text-on-surface"
      >
        <Bell className="h-3.5 w-3.5" aria-hidden="true" />
        {unreadCount > 0 ? (
          <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-primary border-2 border-sidebar">
            <span className="sr-only">{t('notif.unreadCount', { count: unreadCount })}</span>
          </span>
        ) : null}
      </button>

      {open && (
        <div className="absolute right-0 mt-1 w-80 rounded-sm border border-border bg-surface shadow-lg z-50">
          <div className="border-b border-border px-gutter-sm py-gutter-xs flex items-center justify-between">
            <span className="font-label text-label-sm uppercase text-text-secondary">{t('notif.title')}</span>
            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={markAllReadMutation.isPending}
                className="text-xs font-mono text-primary hover:text-on-surface"
              >
                {t('notif.markAllRead')}
              </button>
            ) : null}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {listQuery.isLoading ? (
              <div className="p-gutter-sm"><div className="h-4 w-24 rounded bg-surface-elevated animate-pulse" /></div>
            ) : notifications.length === 0 ? (
              <div className="p-gutter-sm text-center font-mono text-mono-xs text-text-secondary">
                {t('notif.none')}
              </div>
            ) : (
              <div className="divide-y divide-border/60">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-gutter-sm cursor-pointer transition-state hover:bg-surface-elevated ${n.read ? '' : 'bg-primary-tint/30'}`}
                    onClick={() => void handleMarkRead(n.id)}
                  >
                    <div className="flex justify-between gap-gutter-sm">
                      <span className="font-mono text-mono-xs text-on-surface">{n.title}</span>
                      <span className="font-mono text-mono-xxs text-text-muted">{formatTime(n.createdAt)}</span>
                    </div>
                    <div className="mt-0.5 font-mono text-mono-xxs text-text-secondary">
                      {t(`notif.${n.type}` as any) ?? n.type}
                    </div>
                    <div className="mt-0.5 font-mono text-mono-xs text-text-muted truncate max-w-full">
                      {n.message}
                    </div>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleMarkRead(n.id);
                        }}
                        className="mt-1 text-xs text-primary underline underline-offset-4"
                      >
                        {t('notif.markRead')}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
