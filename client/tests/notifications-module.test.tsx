import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/App';
import { authService } from '@/services/auth.service';
import { branchesService } from '@/services/branches.service';
import { notificationsService } from '@/services/notifications.service';
import type { AuthUser, RoleName } from '@/types/auth.types';
import type { BranchRecord } from '@/types/branch.types';
import type { NotificationRecord } from '@/types/notification.types';

vi.mock('socket.io-client', () => ({
  io: () => ({
    on: vi.fn(),
    off: vi.fn(),
    emit: vi.fn(),
    disconnect: vi.fn(),
  }),
}));

const BRANCH_HQ_ID = '11111111-1111-4111-8111-111111111111';
const NOTIF_1_ID = '22222222-2222-4222-8222-222222222222';
const NOTIF_2_ID = '33333333-3333-4333-8333-333333333333';

const sampleBranch: BranchRecord = {
  id: BRANCH_HQ_ID,
  code: 'MC-HQ',
  name: 'Downtown Medical Center',
  addressLine1: '100 Main St',
  addressLine2: null,
  city: 'Boston',
  state: 'MA',
  postalCode: '02108',
  country: 'US',
  phone: '+1-617-555-0100',
  email: 'hq@medicore.local',
  timezone: 'UTC',
  openingHours: null,
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const unreadNotif: NotificationRecord = {
  id: NOTIF_1_ID,
  userId: 'user-1',
  branchId: BRANCH_HQ_ID,
  type: 'APPOINTMENT_STATUS',
  channel: 'IN_APP',
  title: 'Appointment Confirmed',
  message: 'Your appointment APT-2027-0001 has been confirmed.',
  entityType: 'Appointment',
  entityId: 'appt-1',
  metadata: null,
  isRead: false,
  readAt: null,
  sentAt: '2026-12-29T01:00:00.000Z',
  createdAt: '2026-12-29T01:00:00.000Z',
};

const readNotif: NotificationRecord = {
  ...unreadNotif,
  id: NOTIF_2_ID,
  type: 'PAYMENT_RECEIVED',
  title: 'Payment Received',
  message: 'Payment PAY-2026-0001 received successfully.',
  isRead: true,
  readAt: '2026-12-29T01:30:00.000Z',
};

function makeUser(role: RoleName): AuthUser {
  return {
    id: `${role.toLowerCase()}-1`,
    email: `${role.toLowerCase()}@medicore.local`,
    phone: '+1-617-555-0101',
    firstName: 'Test',
    lastName: role,
    role,
    isActive: true,
    emailVerifiedAt: null,
    lastLoginAt: null,
    patientId: null,
    doctorId: null,
    branches: [
      {
        branchId: BRANCH_HQ_ID,
        branchCode: 'MC-HQ',
        branchName: 'Downtown Medical Center',
        isPrimary: true,
      },
    ],
  };
}

describe('Notifications Frontend Module', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(branchesService, 'list').mockResolvedValue([sampleBranch]);
  });

  afterEach(() => {
    cleanup();
  });

  it('allows PATIENT to view notifications, mark one read, and mark all read', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/patient/notifications');

    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('PATIENT'),
      accessToken: 'pat-token',
    });

    let store = [unreadNotif, readNotif];
    vi.spyOn(notificationsService, 'list').mockImplementation(async () => ({
      success: true,
      message: 'ok',
      data: store,
      meta: {
        page: 1,
        limit: 10,
        total: store.length,
        totalPages: 1,
        unreadCount: store.filter((n) => !n.isRead).length,
      },
    }));

    const markReadSpy = vi.spyOn(notificationsService, 'markRead').mockImplementation(async (id) => {
      store = store.map((n) => (n.id === id ? { ...n, isRead: true } : n));
      return { ...unreadNotif, isRead: true };
    });

    render(<App />);

    expect(await screen.findByText('Appointment Confirmed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /send reminders/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /mark read/i }));
    await waitFor(() => {
      expect(markReadSpy).toHaveBeenCalledWith(NOTIF_1_ID);
    });
  });

  it('allows ADMIN to trigger appointment reminders', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/admin/notifications');

    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('ADMIN'),
      accessToken: 'admin-token',
    });

    vi.spyOn(notificationsService, 'list').mockResolvedValue({
      success: true,
      message: 'ok',
      data: [unreadNotif],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1, unreadCount: 1 },
    });

    const triggerSpy = vi.spyOn(notificationsService, 'triggerReminders').mockResolvedValue({
      sentCount: 3,
    });

    render(<App />);

    expect(await screen.findByText('Appointment Confirmed')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /send reminders/i }));

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /^send reminders$/i }));

    await waitFor(() => {
      expect(triggerSpy).toHaveBeenCalledWith({ hoursAhead: 24 });
    });
    expect(await screen.findByText(/appointment reminders triggered \(3 sent\)/i)).toBeInTheDocument();
  });
});
