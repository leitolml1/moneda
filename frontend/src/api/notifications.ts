import { get, patch } from './client.js';

export interface NotificationRow {
  id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export function getNotifications() {
  return get<{ data: NotificationRow[]; unreadCount: number }>('/notifications');
}

export function getUnreadCount() {
  return get<{ data: { count: number } }>('/notifications/unread-count');
}

export function markAsRead(notificationId: string) {
  return patch<{ data: { ok: boolean } }>(`/notifications/${encodeURIComponent(notificationId)}/read`, {});
}

export function markAllAsRead() {
  return patch<{ data: { ok: boolean } }>('/notifications/read-all', {});
}
