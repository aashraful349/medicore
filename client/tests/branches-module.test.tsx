import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/App';
import { authService } from '@/services/auth.service';
import { branchesService } from '@/services/branches.service';
import { dashboardService } from '@/services/dashboard.service';
import type { AuthUser, RoleName } from '@/types/auth.types';
import type { BranchRecord, BranchUserAssignment } from '@/types/branch.types';

const BRANCH_HQ_ID = '11111111-1111-4111-8111-111111111111';
const BRANCH_NORTH_ID = '22222222-2222-4222-8222-222222222222';
const STAFF_USER_ID = '33333333-3333-4333-8333-333333333333';

const hqBranch: BranchRecord = {
  id: BRANCH_HQ_ID,
  code: 'MC-HQ',
  name: 'Downtown Medical Center',
  addressLine1: '100 Main Street',
  addressLine2: 'Suite 200',
  city: 'Boston',
  state: 'MA',
  postalCode: '02108',
  country: 'US',
  phone: '+1-617-555-0100',
  email: 'hq@medicore.local',
  timezone: 'America/New_York',
  openingHours: { monday: '08:00 - 18:00' },
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const northBranch: BranchRecord = {
  id: BRANCH_NORTH_ID,
  code: 'MC-NTH',
  name: 'North Diagnostic Wing',
  addressLine1: '450 North Ave',
  addressLine2: null,
  city: 'Cambridge',
  state: 'MA',
  postalCode: '02139',
  country: 'US',
  phone: '+1-617-555-0200',
  email: 'north@medicore.local',
  timezone: 'America/New_York',
  openingHours: null,
  isActive: true,
  createdAt: '2026-01-02T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};

const sampleAssignment: BranchUserAssignment = {
  id: 'assign-1',
  userId: STAFF_USER_ID,
  branchId: BRANCH_HQ_ID,
  isPrimary: true,
  grantedAt: '2026-01-03T00:00:00.000Z',
  revokedAt: null,
  grantedById: 'admin-1',
  user: {
    id: STAFF_USER_ID,
    email: 'reception.hq@medicore.local',
    firstName: 'Nadia',
    lastName: 'Karim',
    isActive: true,
    role: { name: 'RECEPTIONIST' },
  },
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

describe('Branch Management Frontend Module', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/admin/branches');
    vi.spyOn(dashboardService, 'getAnalyticsOverview').mockResolvedValue({
      totals: {
        totalPatients: 10,
        totalAppointments: 20,
        activeBranches: 2,
        totalDoctors: 5,
      },
      appointmentsByStatus: [],
      revenueSummary: {
        totalInvoiced: '0.00',
        totalPaid: '0.00',
        outstandingBalance: '0.00',
      },
      dailyAppointments: [],
      branchPerformance: [],
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('allows ADMIN to browse, search, and create a new branch', async () => {
    const user = userEvent.setup();
    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('ADMIN'),
      accessToken: 'admin-token',
    });

    let branchStore = [hqBranch];
    vi.spyOn(branchesService, 'listPaginated').mockImplementation(async (params) => {
      const filtered = branchStore.filter((b) =>
        params.search ? b.name.toLowerCase().includes(params.search.toLowerCase()) : true,
      );
      return {
        success: true,
        message: 'Branches retrieved successfully',
        data: filtered,
        meta: { page: 1, limit: 10, total: filtered.length, totalPages: 1 },
      };
    });

    const createSpy = vi.spyOn(branchesService, 'create').mockImplementation(async (payload) => {
      const created: BranchRecord = {
        ...northBranch,
        code: payload.code,
        name: payload.name,
        addressLine1: payload.addressLine1,
        city: payload.city,
        phone: payload.phone,
      };
      branchStore = [...branchStore, created];
      return created;
    });

    render(<App />);

    expect(await screen.findByText('Downtown Medical Center')).toBeInTheDocument();
    expect(screen.getByText('Primary Branch')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add branch/i }));
    const dialog = await screen.findByRole('dialog');

    await user.type(within(dialog).getByLabelText(/branch code/i), 'MC-NTH');
    await user.type(within(dialog).getByLabelText(/branch name/i), 'North Diagnostic Wing');
    await user.type(within(dialog).getByLabelText(/address line 1/i), '450 North Ave');
    await user.type(within(dialog).getByLabelText(/city/i), 'Cambridge');
    await user.type(within(dialog).getByLabelText(/phone/i), '+1-617-555-0200');
    await user.click(within(dialog).getByRole('button', { name: /create branch/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'MC-NTH',
          name: 'North Diagnostic Wing',
          city: 'Cambridge',
        }),
      );
    });

    expect(await screen.findByText(/MC-NTH \(North Diagnostic Wing\) created successfully/i)).toBeInTheDocument();
    expect(await screen.findByText('North Diagnostic Wing')).toBeInTheDocument();
  });

  it('allows ADMIN to view branch details, assign user access, and revoke access', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', `/admin/branches/${BRANCH_HQ_ID}`);

    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('ADMIN'),
      accessToken: 'admin-token',
    });
    vi.spyOn(branchesService, 'getById').mockResolvedValue(hqBranch);

    let assignments: BranchUserAssignment[] = [];
    vi.spyOn(branchesService, 'listUsers').mockImplementation(async () => assignments);

    const assignSpy = vi.spyOn(branchesService, 'assignUser').mockImplementation(async () => {
      assignments = [sampleAssignment];
      return sampleAssignment;
    });
    const revokeSpy = vi.spyOn(branchesService, 'revokeUser').mockImplementation(async () => {
      assignments = [];
    });

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Downtown Medical Center' })).toBeInTheDocument();
    expect(await screen.findByText(/no users assigned/i)).toBeInTheDocument();

    const assignButtons = screen.getAllByRole('button', { name: /assign user/i });
    await user.click(assignButtons[0]!);

    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/user id/i), STAFF_USER_ID);
    await user.click(within(dialog).getByLabelText(/set as primary branch/i));
    await user.click(within(dialog).getByRole('button', { name: /^assign user$/i }));

    await waitFor(() => {
      expect(assignSpy).toHaveBeenCalledWith(BRANCH_HQ_ID, {
        userId: STAFF_USER_ID,
        isPrimary: true,
      });
    });

    expect(await screen.findByText('Nadia Karim')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /revoke/i }));
    await waitFor(() => {
      expect(revokeSpy).toHaveBeenCalledWith(BRANCH_HQ_ID, STAFF_USER_ID);
    });
    expect(await screen.findByText(/user branch access revoked successfully/i)).toBeInTheDocument();
  });

  it('displays error state and retries when loading branches fails', async () => {
    const user = userEvent.setup();
    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('ADMIN'),
      accessToken: 'admin-token',
    });

    const listSpy = vi
      .spyOn(branchesService, 'listPaginated')
      .mockRejectedValueOnce(new Error('Network error'))
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce({
        success: true,
        message: 'Branches retrieved successfully',
        data: [hqBranch],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      });

    render(<App />);
    expect(await screen.findByText('Downtown Medical Center')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/search branches/i), 'RetryCheck');
    await user.click(screen.getByRole('button', { name: /apply/i }));

    expect(await screen.findByText('Unable to load branches', {}, { timeout: 4000 })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledTimes(3);
    });
    expect(await screen.findByText('Downtown Medical Center')).toBeInTheDocument();
  });

  it('redirects non-ADMIN users away from /admin/branches to /unauthorized', async () => {
    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('RECEPTIONIST'),
      accessToken: 'receptionist-token',
    });

    render(<App />);

    expect(await screen.findByText(/access denied/i)).toBeInTheDocument();
  });
});
