import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/App';
import { authService } from '@/services/auth.service';
import { branchesService } from '@/services/branches.service';
import { dashboardService } from '@/services/dashboard.service';
import { patientsService } from '@/services/patients.service';
import type { AuthUser, RoleName } from '@/types/auth.types';
import type { PatientRecord } from '@/types/patient.types';

const BRANCH_HQ_ID = '11111111-1111-4111-8111-111111111111';
const PATIENT_1_ID = '55555555-5555-4555-8555-555555555555';

const samplePatient: PatientRecord = {
  id: PATIENT_1_ID,
  userId: 'user-PATIENT',
  patientCode: 'MC-P-2026-0001',
  registeredBranchId: BRANCH_HQ_ID,
  firstName: 'Alice',
  lastName: 'Morgan',
  dateOfBirth: '1988-04-12T00:00:00.000Z',
  gender: 'FEMALE',
  bloodGroup: 'O_POSITIVE',
  phone: '+1-617-555-4001',
  email: 'alice.morgan@example.com',
  address: '24 Newbury St, Boston',
  emergencyContactName: 'Robert Morgan',
  emergencyContactPhone: '+1-617-555-4101',
  allergies: 'Penicillin',
  chronicConditions: 'Mild hypertension',
  isActive: true,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  registeredBranch: {
    id: BRANCH_HQ_ID,
    code: 'MC-HQ',
    name: 'Downtown Medical Center',
    city: 'Boston',
  },
};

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
    patientId: role === 'PATIENT' ? PATIENT_1_ID : null,
    doctorId: role === 'DOCTOR' ? 'doc-1' : null,
    branches:
      role === 'PATIENT'
        ? []
        : [
            {
              branchId: BRANCH_HQ_ID,
              branchCode: 'MC-HQ',
              branchName: 'Downtown Medical Center',
              isPrimary: true,
            },
          ],
  };
}

describe('Patient Management Frontend Module', () => {
  beforeEach(() => {
    vi.spyOn(branchesService, 'list').mockResolvedValue([
      {
        id: BRANCH_HQ_ID,
        code: 'MC-HQ',
        name: 'Downtown Medical Center',
        city: 'Boston',
        timezone: 'UTC',
        isActive: true,
      },
    ]);

    vi.spyOn(dashboardService, 'getQueueSnapshot').mockResolvedValue({
      branchId: BRANCH_HQ_ID,
      branchCode: 'MC-HQ',
      branchName: 'Downtown Medical Center',
      queueDate: '2026-12-29',
      averageServiceMinutes: 15,
      summary: { total: 0, waiting: 0, called: 0, inService: 0, completed: 0, skipped: 0, cancelled: 0 },
      entries: [],
    });
    vi.spyOn(dashboardService, 'getAppointments').mockResolvedValue({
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
    vi.spyOn(dashboardService, 'getDiagnosticOrders').mockResolvedValue({
      success: true,
      message: 'OK',
      data: [],
      meta: { total: 0 },
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('lists, searches, and registers a new patient as RECEPTIONIST', async () => {
    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('RECEPTIONIST'),
      accessToken: 'token-recep',
    });

    const searchSpy = vi.spyOn(patientsService, 'search').mockResolvedValue({
      success: true,
      message: 'OK',
      data: [samplePatient],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    const createSpy = vi.spyOn(patientsService, 'create').mockResolvedValue({
      ...samplePatient,
      id: '66666666-6666-4666-8666-666666666666',
      patientCode: 'MC-P-2026-9999',
      firstName: 'Clara',
      lastName: 'Oswald',
    });

    window.history.pushState({}, '', '/receptionist/patients');
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('MC-P-2026-0001')).toBeInTheDocument();
    expect(screen.getByText('Alice Morgan')).toBeInTheDocument();

    // Search by patient code
    await user.type(screen.getByLabelText(/search patients/i), 'Morgan');
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledWith(
        expect.objectContaining({ search: 'Morgan', page: 1, limit: 10 }),
      );
    });

    // Open register modal & submit
    await user.click(screen.getByRole('button', { name: /register patient/i }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/first name/i), 'Clara');
    await user.type(within(dialog).getByLabelText(/last name/i), 'Oswald');
    await user.type(within(dialog).getByLabelText(/date of birth/i), '1991-09-10');
    await user.type(within(dialog).getByLabelText(/^phone number$/i), '+1-617-555-4999');
    await user.click(within(dialog).getByRole('button', { name: /^register patient$/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: 'Clara',
          lastName: 'Oswald',
          phone: '+1-617-555-4999',
          registeredBranchId: BRANCH_HQ_ID,
        }),
      );
    });

    expect(await screen.findByRole('status')).toHaveTextContent('MC-P-2026-9999');
  });

  it('hides Register and Edit buttons for DOCTOR while allowing profile and appointment history view', async () => {
    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('DOCTOR'),
      accessToken: 'token-doc',
    });

    vi.spyOn(patientsService, 'search').mockResolvedValue({
      success: true,
      message: 'OK',
      data: [samplePatient],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    vi.spyOn(patientsService, 'getById').mockResolvedValue(samplePatient);
    vi.spyOn(patientsService, 'getAppointments').mockResolvedValue({
      success: true,
      message: 'OK',
      data: [
        {
          id: 'appt-1',
          appointmentNumber: 'APT-2026-0001',
          scheduledStartAt: '2026-12-28T14:00:00.000Z',
          scheduledEndAt: '2026-12-28T14:30:00.000Z',
          type: 'IN_PERSON',
          status: 'COMPLETED',
          reason: 'Checkup',
          branch: { id: BRANCH_HQ_ID, code: 'MC-HQ', name: 'Downtown Medical Center', city: 'Boston' },
          doctor: { id: 'doc-1', qualification: 'MD', user: { firstName: 'Tariq', lastName: 'Rahman' } },
        },
      ],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    window.history.pushState({}, '', '/doctor/patients');
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('Alice Morgan')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /register patient/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /^view$/i }));

    expect(await screen.findByText('APT-2026-0001')).toBeInTheDocument();
    expect(screen.getByText('Penicillin')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /edit profile/i })).not.toBeInTheDocument();
  });

  it('allows PATIENT to view and update their own centralized medical profile without admin fields', async () => {
    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('PATIENT'),
      accessToken: 'token-patient',
    });

    vi.spyOn(patientsService, 'getById').mockResolvedValue(samplePatient);
    vi.spyOn(patientsService, 'getAppointments').mockResolvedValue({
      success: true,
      message: 'OK',
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    const updateSpy = vi.spyOn(patientsService, 'update').mockResolvedValue({
      ...samplePatient,
      address: '99 Beacon Street, Boston',
    });

    window.history.pushState({}, '', '/patient/medical-profile');
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('MC-P-2026-0001')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /edit profile/i }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    // Administrative fields must not be rendered for PATIENT
    expect(screen.queryByLabelText(/registered branch/i)).not.toBeInTheDocument();

    const addressInput = screen.getByLabelText(/address/i);
    await user.clear(addressInput);
    await user.type(addressInput, '99 Beacon Street, Boston');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        PATIENT_1_ID,
        expect.objectContaining({ address: '99 Beacon Street, Boston' }),
      );
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Patient profile updated successfully.');
  });

  it('displays error state and retries when patient search fails', async () => {
    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('ADMIN'),
      accessToken: 'token-admin',
    });

    const searchSpy = vi
      .spyOn(patientsService, 'search')
      .mockRejectedValueOnce(new Error('Network unavailable'))
      .mockRejectedValueOnce(new Error('Network unavailable'))
      .mockResolvedValueOnce({
        success: true,
        message: 'OK',
        data: [samplePatient],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      });

    window.history.pushState({}, '', '/admin/patients');
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('Failed to load patients', {}, { timeout: 3000 })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /try again/i }));

    expect(await screen.findByText('Alice Morgan')).toBeInTheDocument();
    expect(searchSpy).toHaveBeenCalledTimes(3);
  });
});
