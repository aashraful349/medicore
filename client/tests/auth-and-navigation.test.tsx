import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/App';
import { authService } from '@/services/auth.service';
import { dashboardService } from '@/services/dashboard.service';
import { healthService } from '@/services/health.service';
import type { AuthUser, RoleName } from '@/types/auth.types';

function makeUser(role: RoleName): AuthUser {
  return {
    id: `user-${role}`,
    email: `${role.toLowerCase()}@medicore.local`,
    phone: '+1-617-555-0001',
    firstName: 'Test',
    lastName: role,
    role,
    isActive: true,
    emailVerifiedAt: null,
    lastLoginAt: null,
    patientId: role === 'PATIENT' ? 'pat-1' : null,
    doctorId: role === 'DOCTOR' ? 'doc-1' : null,
    branches:
      role === 'PATIENT'
        ? []
        : [
            {
              branchId: 'branch-hq',
              branchCode: 'MC-HQ',
              branchName: 'Downtown Medical Center',
              isPrimary: true,
            },
            {
              branchId: 'branch-north',
              branchCode: 'MC-NORTH',
              branchName: 'Northside Diagnostics',
              isPrimary: false,
            },
          ],
  };
}

describe('MediCore Frontend Authentication & Role Navigation', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/');

    vi.spyOn(healthService, 'check').mockResolvedValue({
      status: 'ok',
      service: 'medicore-server',
      environment: 'test',
      uptimeSeconds: 120,
      timestamp: new Date().toISOString(),
      checks: { database: 'connected' },
    });

    vi.spyOn(dashboardService, 'getAppointments').mockResolvedValue({
      success: true,
      message: 'OK',
      data: [],
      meta: { total: 0 },
    });

    vi.spyOn(dashboardService, 'getDiagnosticOrders').mockResolvedValue({
      success: true,
      message: 'OK',
      data: [],
      meta: { total: 0 },
    });

    vi.spyOn(dashboardService, 'getDiagnosticReports').mockResolvedValue({
      success: true,
      message: 'OK',
      data: [],
      meta: { total: 0 },
    });

    vi.spyOn(dashboardService, 'getInvoices').mockResolvedValue({
      success: true,
      message: 'OK',
      data: [],
      meta: { total: 0 },
    });

    vi.spyOn(dashboardService, 'getQueueSnapshot').mockResolvedValue({
      branchId: 'branch-hq',
      branchCode: 'MC-HQ',
      branchName: 'Downtown Medical Center',
      queueDate: '2026-12-29',
      averageServiceMinutes: 15,
      summary: {
        total: 3,
        waiting: 2,
        called: 0,
        inService: 1,
        completed: 0,
        skipped: 0,
        cancelled: 0,
      },
      entries: [],
    });

    vi.spyOn(dashboardService, 'getAnalyticsOverview').mockResolvedValue({
      totalPatients: 42,
      totalAppointments: 18,
      totalTestOrders: 9,
      financials: {
        invoiceCount: 10,
        totalBilled: '1200.00',
        totalPaid: '900.00',
        outstandingBalance: '300.00',
      },
    });

    vi.spyOn(dashboardService, 'getDailyAppointments').mockResolvedValue([
      { period: '2026-12-29', total: 6, completed: 4, cancelled: 1, noShow: 1 },
    ]);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated users to /login and logs in to role dashboard', async () => {
    vi.spyOn(authService, 'refresh').mockRejectedValue(new Error('No session'));
    vi.spyOn(authService, 'login').mockResolvedValue({
      user: makeUser('PATIENT'),
      accessToken: 'jwt-access-token',
    });

    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole('heading', { name: /sign in to your account/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email address/i), 'patient@medicore.local');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('heading', { name: /welcome back, test/i })).toBeInTheDocument();
    expect(screen.getAllByText('Patient Portal').length).toBeGreaterThan(0);
  });

  it('registers a new patient and navigates to patient dashboard', async () => {
    vi.spyOn(authService, 'refresh').mockRejectedValue(new Error('No session'));
    vi.spyOn(authService, 'register').mockResolvedValue({
      user: makeUser('PATIENT'),
      accessToken: 'jwt-register-token',
    });

    window.history.pushState({}, '', '/register');
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole('heading', { name: /patient registration/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/first name/i), 'Jane');
    await user.type(screen.getByLabelText(/last name/i), 'Doe');
    await user.type(screen.getByLabelText(/email address/i), 'jane@example.com');
    await user.type(screen.getByLabelText(/date of birth/i), '1990-05-15');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.type(screen.getByLabelText(/confirm password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('heading', { name: /welcome back, test/i })).toBeInTheDocument();
  });

  it('blocks unauthorized role navigation and shows /unauthorized', async () => {
    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('PATIENT'),
      accessToken: 'jwt-patient',
    });

    window.history.pushState({}, '', '/admin/dashboard');
    render(<App />);

    expect(await screen.findByRole('heading', { name: /access denied/i })).toBeInTheDocument();
  });

  it('confirms logout via dialog and returns to /login', async () => {
    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('RECEPTIONIST'),
      accessToken: 'jwt-recep',
    });
    const logoutSpy = vi.spyOn(authService, 'logout').mockResolvedValue();

    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole('heading', { name: /front desk operations/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /sign out/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm sign out/i }));
    await waitFor(() => {
      expect(logoutSpy).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByRole('heading', { name: /sign in to your account/i })).toBeInTheDocument();
  });

  it.each<{ role: RoleName; heading: RegExp; navLabel: string }>([
    { role: 'PATIENT', heading: /welcome back, test/i, navLabel: 'Lab Reports' },
    { role: 'RECEPTIONIST', heading: /front desk operations/i, navLabel: 'Live Queue' },
    { role: 'DOCTOR', heading: /clinical console/i, navLabel: 'My Schedule' },
    { role: 'LAB_TECHNICIAN', heading: /laboratory workbench/i, navLabel: 'Sample Queue' },
    { role: 'LAB_REVIEWER', heading: /diagnostic report review/i, navLabel: 'Pending Approvals' },
    { role: 'ADMIN', heading: /system administration/i, navLabel: 'Audit Logs' },
  ])('renders $role dashboard and role-specific navigation', async ({ role, heading, navLabel }) => {
    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser(role),
      accessToken: `jwt-${role}`,
    });

    render(<App />);

    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
    const roleNav = screen.getByRole('navigation', { name: /role navigation/i });
    expect(within(roleNav).getByRole('link', { name: navLabel })).toBeInTheDocument();

    if (role !== 'PATIENT') {
      expect(screen.getByLabelText(/active branch/i)).toBeInTheDocument();
    }
  });
});
