import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/App';
import { authService } from '@/services/auth.service';
import { branchesService } from '@/services/branches.service';
import { dashboardService } from '@/services/dashboard.service';
import { doctorsService } from '@/services/doctors.service';
import type { AuthUser, RoleName } from '@/types/auth.types';
import type { DoctorRecord, SpecializationItem } from '@/types/doctor.types';

const BRANCH_HQ_ID = '11111111-1111-4111-8111-111111111111';
const SPEC_CARD_ID = '33333333-3333-4333-8333-333333333333';
const DOCTOR_1_ID = '44444444-4444-4444-8444-444444444444';
const DOC_USER_ID = '00000000-0000-4000-8000-000000000003';

const sampleSpecs: SpecializationItem[] = [
  { id: SPEC_CARD_ID, code: 'CARD', name: 'Cardiology', description: 'Heart care', isActive: true },
];

const sampleDoctor: DoctorRecord = {
  id: DOCTOR_1_ID,
  userId: DOC_USER_ID,
  licenseNumber: 'MA-MED-100245',
  qualification: 'MD, FACC',
  bio: 'Cardiology specialist.',
  yearsExperience: 14,
  consultationFee: '180.00',
  isActive: true,
  user: {
    id: DOC_USER_ID,
    email: 'dr.rahman@medicore.local',
    phone: '+1-617-555-2001',
    firstName: 'Tariq',
    lastName: 'Rahman',
    isActive: true,
  },
  specializations: [
    {
      id: 'ds-1',
      isPrimary: true,
      specialization: { id: SPEC_CARD_ID, code: 'CARD', name: 'Cardiology' },
    },
  ],
  branches: [
    {
      id: 'db-1',
      doctorId: DOCTOR_1_ID,
      branchId: BRANCH_HQ_ID,
      roomNumber: '301',
      consultationFee: null,
      isActive: true,
      branch: {
        id: BRANCH_HQ_ID,
        code: 'MC-HQ',
        name: 'Downtown Medical Center',
        city: 'Boston',
        timezone: 'UTC',
      },
    },
  ],
};

function makeUser(role: RoleName): AuthUser {
  return {
    id: role === 'DOCTOR' ? DOC_USER_ID : `user-${role}`,
    email: `${role.toLowerCase()}@medicore.local`,
    phone: '+1-617-555-0001',
    firstName: 'Test',
    lastName: role,
    role,
    isActive: true,
    emailVerifiedAt: null,
    lastLoginAt: null,
    patientId: role === 'PATIENT' ? 'pat-1' : null,
    doctorId: role === 'DOCTOR' ? DOCTOR_1_ID : null,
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

describe('Doctor Management Frontend Module', () => {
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

    vi.spyOn(doctorsService, 'listSpecializations').mockResolvedValue(sampleSpecs);
    vi.spyOn(dashboardService, 'getAppointments').mockResolvedValue({
      success: true,
      message: 'OK',
      data: [],
      meta: { total: 0 },
    });
    vi.spyOn(dashboardService, 'getQueueSnapshot').mockResolvedValue({
      branchId: BRANCH_HQ_ID,
      branchCode: 'MC-HQ',
      branchName: 'Downtown Medical Center',
      queueDate: '2026-12-29',
      averageServiceMinutes: 15,
      summary: { total: 0, waiting: 0, called: 0, inService: 0, completed: 0, skipped: 0, cancelled: 0 },
      entries: [],
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('allows ADMIN to browse doctors, create specialization, and create doctor profile', async () => {
    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('ADMIN'),
      accessToken: 'token-admin',
    });

    vi.spyOn(doctorsService, 'list').mockResolvedValue({
      success: true,
      message: 'OK',
      data: [sampleDoctor],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    const createSpecSpy = vi.spyOn(doctorsService, 'createSpecialization').mockResolvedValue({
      id: 'spec-new',
      code: 'DERM',
      name: 'Dermatology',
      description: null,
      isActive: true,
    });

    const createDocSpy = vi.spyOn(doctorsService, 'create').mockResolvedValue(sampleDoctor);

    window.history.pushState({}, '', '/admin/staff');
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('Dr. Tariq Rahman')).toBeInTheDocument();

    // Open Specializations modal
    await user.click(screen.getByRole('button', { name: /specializations/i }));
    const specDialog = await screen.findByRole('dialog');
    await user.type(within(specDialog).getByLabelText(/^code$/i), 'DERM');
    await user.type(within(specDialog).getByLabelText(/specialization name/i), 'Dermatology');
    await user.click(within(specDialog).getByRole('button', { name: /add specialization/i }));

    await waitFor(() => {
      expect(createSpecSpy).toHaveBeenCalledWith(
        expect.objectContaining({ code: 'DERM', name: 'Dermatology' }),
      );
    });
    await user.click(within(specDialog).getByRole('button', { name: /close dialog/i }));

    // Open Create Doctor modal
    await user.click(screen.getByRole('button', { name: /add doctor/i }));
    const docDialog = await screen.findByRole('dialog');
    await user.type(within(docDialog).getByLabelText(/user id/i), DOC_USER_ID);
    await user.type(within(docDialog).getByLabelText(/medical license number/i), 'MA-MED-100245');
    await user.type(within(docDialog).getByLabelText(/qualification/i), 'MD, FACC');
    await user.click(within(docDialog).getByLabelText('Cardiology'));
    await user.click(within(docDialog).getByRole('button', { name: /create doctor/i }));

    await waitFor(() => {
      expect(createDocSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: DOC_USER_ID,
          licenseNumber: 'MA-MED-100245',
          specializationIds: [SPEC_CARD_ID],
        }),
      );
    });
  });

  it('allows RECEPTIONIST to create a branch schedule and view availability slots', async () => {
    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('RECEPTIONIST'),
      accessToken: 'token-recep',
    });

    vi.spyOn(doctorsService, 'getById').mockResolvedValue(sampleDoctor);
    vi.spyOn(doctorsService, 'listSchedules').mockResolvedValue([
      {
        id: 'sched-1',
        doctorId: DOCTOR_1_ID,
        branchId: BRANCH_HQ_ID,
        dayOfWeek: 1,
        startTime: '09:00',
        endTime: '12:00',
        slotDurationMinutes: 30,
        roomNumber: '301',
        effectiveFrom: null,
        effectiveTo: null,
        isActive: true,
        branch: { id: BRANCH_HQ_ID, code: 'MC-HQ', name: 'Downtown Medical Center', timezone: 'UTC' },
      },
    ]);
    vi.spyOn(doctorsService, 'getAvailability').mockResolvedValue([
      {
        scheduleId: 'sched-1',
        startTime: '09:00',
        endTime: '09:30',
        startAt: '2027-01-04T09:00:00.000Z',
        endAt: '2027-01-04T09:30:00.000Z',
        roomNumber: '301',
      },
    ]);
    vi.spyOn(doctorsService, 'getAppointments').mockResolvedValue({
      success: true,
      message: 'OK',
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    const createSchedSpy = vi.spyOn(doctorsService, 'createSchedule').mockResolvedValue({
      id: 'sched-2',
      doctorId: DOCTOR_1_ID,
      branchId: BRANCH_HQ_ID,
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '13:00',
      slotDurationMinutes: 20,
      roomNumber: null,
      effectiveFrom: null,
      effectiveTo: null,
      isActive: true,
      branch: { id: BRANCH_HQ_ID, code: 'MC-HQ', name: 'Downtown Medical Center', timezone: 'UTC' },
    });

    window.history.pushState({}, '', `/receptionist/doctors/${DOCTOR_1_ID}`);
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('Dr. Tariq Rahman')).toBeInTheDocument();
    expect(screen.getByText(/09:00 – 09:30/)).toBeInTheDocument();
    // Receptionist does not see Assign branch (ADMIN-only)
    expect(screen.queryByRole('button', { name: /assign branch/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add schedule/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /create schedule/i }));

    await waitFor(() => {
      expect(createSchedSpy).toHaveBeenCalledWith(
        DOCTOR_1_ID,
        expect.objectContaining({ branchId: BRANCH_HQ_ID, startTime: '09:00', endTime: '13:00' }),
      );
    });
  });

  it('allows PATIENT to view doctor availability while hiding management controls and appointment history', async () => {
    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('PATIENT'),
      accessToken: 'token-patient',
    });

    vi.spyOn(doctorsService, 'getById').mockResolvedValue(sampleDoctor);
    vi.spyOn(doctorsService, 'listSchedules').mockResolvedValue([]);
    vi.spyOn(doctorsService, 'getAvailability').mockResolvedValue([]);

    window.history.pushState({}, '', `/patient/doctors/${DOCTOR_1_ID}`);
    render(<App />);

    expect(await screen.findByText('Dr. Tariq Rahman')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /edit profile/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add schedule/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Doctor Appointment History')).not.toBeInTheDocument();
  });

  it('allows DOCTOR to view their own schedule and edit profile on /doctor/schedule', async () => {
    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('DOCTOR'),
      accessToken: 'token-doc',
    });

    vi.spyOn(doctorsService, 'getById').mockResolvedValue(sampleDoctor);
    vi.spyOn(doctorsService, 'listSchedules').mockResolvedValue([]);
    vi.spyOn(doctorsService, 'getAvailability').mockResolvedValue([]);
    vi.spyOn(doctorsService, 'getAppointments').mockResolvedValue({
      success: true,
      message: 'OK',
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });

    window.history.pushState({}, '', '/doctor/schedule');
    render(<App />);

    expect(await screen.findByText('Dr. Tariq Rahman')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /edit profile/i })).toBeInTheDocument();
    expect(screen.getByText('Doctor Appointment History')).toBeInTheDocument();
  });
});
