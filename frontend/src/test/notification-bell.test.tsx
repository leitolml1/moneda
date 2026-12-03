import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationBell } from '../components/layout/NotificationBell.js';
import { getNotifications, getUnreadCount, markAllAsRead, markAsRead } from '../api/notifications.js';
import { renderWithQuery } from './test-utils.js';

vi.mock('../api/notifications.js', () => ({
  getNotifications: vi.fn(),
  getUnreadCount: vi.fn(),
  markAsRead: vi.fn(),
  markAllAsRead: vi.fn(),
}));

const notifications = { data: [
  { id: 'n1', type: 'OPPORTUNITY_STRONG', title: 'BTC Strong', message: 'msg1', read: false, createdAt: '2026-01-01T00:00:00Z' },
  { id: 'n2', type: 'VOLUME_SPIKE', title: 'ETH Spike', message: 'msg2', read: true, createdAt: '2026-01-01T00:00:00Z' },
], unreadCount: 1 };

describe('NotificationBell', () => {
  beforeEach(() => {
    localStorage.setItem('moneda-lang', 'en');
    vi.mocked(getNotifications).mockReset();
    vi.mocked(getUnreadCount).mockReset();
    vi.mocked(markAsRead).mockReset();
    vi.mocked(markAllAsRead).mockReset();
  });

  it('shows unread badge, loads list, marks read and mark all', async () => {
    const user = userEvent.setup();
    vi.mocked(getUnreadCount).mockResolvedValue({ data: { count: 1 } } as any);
    vi.mocked(getNotifications).mockResolvedValue(notifications as any);
    vi.mocked(markAsRead).mockResolvedValue({ data: { ok: true } } as any);
    vi.mocked(markAllAsRead).mockResolvedValue({ data: { ok: true } } as any);

    renderWithQuery(<NotificationBell />);
    expect(await screen.findByText(/1 unread notifications/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /notifications/i }));
    expect(await screen.findByText('BTC Strong')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: /mark as read/i })[0]);
    await waitFor(() => expect(markAsRead).toHaveBeenCalled());
    expect(String(vi.mocked(markAsRead).mock.calls[0]?.[0])).toBe('n1');

    await user.click(screen.getByRole('button', { name: /mark all as read/i }));
    await waitFor(() => expect(markAllAsRead).toHaveBeenCalled());
  });

  it('shows empty state', async () => {
    const user = userEvent.setup();
    vi.mocked(getUnreadCount).mockResolvedValue({ data: { count: 0 } } as any);
    vi.mocked(getNotifications).mockResolvedValue({ data: [], unreadCount: 0 } as any);
    renderWithQuery(<NotificationBell />);
    await user.click(screen.getByRole('button', { name: /notifications/i }));
    expect(await screen.findByText(/no notifications/i)).toBeInTheDocument();
  });
});
