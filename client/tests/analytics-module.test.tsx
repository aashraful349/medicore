import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/App';
import { analyticsService } from '@/services/analytics.service';
import { authService } from '@/services/auth.service';
import { branchesService } from '@/services/branches.service';
import type { AuthUser, RoleName } from '@/types/auth.types';
import type { BranchRecord } from '@/types/branch.types';

const BRANCH_HQ_ID = '11111111-1111-4111-8111-111111111111';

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

describe('Admin Analytics Frontend Module', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/admin/analytics');
    vi.spyOn(branchesService, 'list').mockResolvedValue([sampleBranch]);
    vi.spyOn(analyticsService, 'getOverview').mockResolvedValue({
      totalPatients: 42,
      totalAppointments: 120,
      appointmentsByStatus: [{ status: 'COMPLETED', count: 80 }],
      totalTestOrders: 35,
      financials: {
        invoiceCount: 50,
        totalBilled: '12500.00',
        totalPaid: '10200.00',
        totalRefunded: '150.00',
        outstandingBalance: '2300.00',
        succeededPaymentsCount: 45,
        succeededPaymentsTotal: '10200.00',
      },
    });
    vi.spyOn(analyticsService, 'getDailyAppointments').mockResolvedValue([
      { period: '2026-12-28', total: 10, completed: 8, cancelled: 1, noShow: 1 },
    ]);
    vi.spyOn(analyticsService, 'getMonthlyAppointments').mockResolvedValue([
      { period: '2026-12', total: 120, completed: 80, cancelled: 12, noShow: 5 },
    ]);
    vi.spyOn(analyticsService, 'getRevenue').mockResolvedValue({
      invoicesCount: 50,
      grossSubtotal: '13000.00',
      totalDiscounts: '500.00',
      totalTax: '0.00',
      totalBilled: '12500.00',
      totalCollected: '10200.00',
      totalRefunded: '150.00',
      refundsCount: 1,
      outstandingInvoicesCount: 5,
      outstandingBalanceTotal: '2300.00',
      collectionsByMethod: [{ method: 'CARD', count: 30, totalAmount: '7200.00' }],
    });
    vi.spyOn(analyticsService, 'getDiagnostics').mockResolvedValue({
      ordersByStatus: [{ status: 'COMPLETED', count: 35 }],
      reportsByStatus: [{ status: 'APPROVED', count: 30 }],
      topTests: [
        {
          diagnosticTestId: 't-1',
          code: 'CBC',
          name: 'Complete Blood Count',
          category: 'HEMATOLOGY',
          orderCount: 18,
          totalRevenue: '630.00',
        },
      ],
    });
    vi.spyOn(analyticsService, 'getDoctors').mockResolvedValue([
      {
        doctorId: 'd-1',
        doctorName: 'Dr. Tariq Rahman',
        qualification: 'MD, FACC',
        totalAppointments: 40,
        completed: 35,
        cancelled: 3,
        noShow: 2,
      },
    ]);
    vi.spyOn(analyticsService, 'getBranches').mockResolvedValue([
      {
        branchId: BRANCH_HQ_ID,
        branchCode: 'MC-HQ',
        branchName: 'Downtown Medical Center',
        city: 'Boston',
        appointmentsCount: 120,
        diagnosticOrdersCount: 35,
        invoicesCount: 50,
        totalBilled: '12500.00',
        totalCollected: '10200.00',
        outstandingBalance: '2300.00',
      },
    ]);
  });

  afterEach(() => {
    cleanup();
  });

  it('renders analytics KPIs, branch/doctor/test tables, and switches granularity', async () => {
    const user = userEvent.setup();
    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('ADMIN'),
      accessToken: 'admin-token',
    });

    const monthlySpy = vi.spyOn(analyticsService, 'getMonthlyAppointments');

    render(<App />);

    expect(await screen.findByRole('heading', { name: /analytics & insights/i })).toBeInTheDocument();
    expect(await screen.findByText('42')).toBeInTheDocument();
    expect(screen.getByText('Dr. Tariq Rahman')).toBeInTheDocument();
    expect(screen.getByText('Complete Blood Count')).toBeInTheDocument();
    expect(screen.getAllByText('$10200.00').length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: /^monthly$/i }));
    await waitFor(() => {
      expect(monthlySpy).toHaveBeenCalled();
    });
  });

  it('blocks non-ADMIN users from /admin/analytics', async () => {
    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('PATIENT'),
      accessToken: 'pat-token',
    });

    render(<App />);

    expect(await screen.findByText(/access denied/i)).toBeInTheDocument();
  });
});
