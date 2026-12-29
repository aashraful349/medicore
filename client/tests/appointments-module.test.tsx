import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/App';
import { appointmentsService } from '@/services/appointments.service';
import { authService } from '@/services/auth.service';
import { branchesService } from '@/services/branches.service';
import { doctorsService } from '@/services/doctors.service';
import type { AppointmentRecord } from '@/types/appointment.types';
import type { AuthUser, RoleName } from '@/types/auth.types';
import type { BranchRecord } from '@/types/branch.types';
import type { DoctorRecord } from '@/types/doctor.types';

const BRANCH_HQ_ID = '11111111-1111-4111-8111-111111111111';
const DOCTOR_1_ID = '22222222-2222-4222-8222-222222222222';
const PATIENT_1_ID = '33333333-3333-4333-8333-333333333333';
const APPT_1_ID = '44444444-4444-4444-8444-444444444444';
const SCHED_1_ID = '55555555-5555-4555-8555-555555555555';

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

const sampleDoctor: DoctorRecord = {
  id: DOCTOR_1_ID,
  userId: 'doc-user-1',
  licenseNumber: 'MA-1001',
  qualification: 'MD, FACC',
  bio: null,
  yearsExperience: 10,
  consultationFee: '180.00',
  isActive: true,
  user: {
    id: 'doc-user-1',
    email: 'dr.rahman@medicore.local',
    phone: '+1-617-555-2001',
    firstName: 'Tariq',
    lastName: 'Rahman',
    isActive: true,
  },
  specializations: [],
  branches: [],
};

const pendingAppointment: AppointmentRecord = {
  id: APPT_1_ID,
  appointmentNumber: 'APT-2027-0001',
  patientId: PATIENT_1_ID,
  doctorId: DOCTOR_1_ID,
  branchId: BRANCH_HQ_ID,
  scheduleId: SCHED_1_ID,
  scheduledStartAt: '2027-01-04T09:00:00.000Z',
  scheduledEndAt: '2027-01-04T09:20:00.000Z',
  type: 'IN_PERSON',
  status: 'PENDING',
  reason: 'Routine checkup',
  notes: null,
  cancellationReason: null,
  cancelledAt: null,
  createdAt: '2026-12-28T00:00:00.000Z',
  updatedAt: '2026-12-28T00:00:00.000Z',
  patient: {
    id: PATIENT_1_ID,
    userId: 'patient-1',
    patientCode: 'PAT-0001',
    firstName: 'Amina',
    lastName: 'Begum',
    phone: '+1-617-555-3001',
  },
  doctor: {
    id: DOCTOR_1_ID,
    userId: 'doc-user-1',
    qualification: 'MD, FACC',
    consultationFee: '180.00',
    user: { firstName: 'Tariq', lastName: 'Rahman' },
  },
  branch: {
    id: BRANCH_HQ_ID,
    code: 'MC-HQ',
    name: 'Downtown Medical Center',
    city: 'Boston',
    timezone: 'UTC',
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
    patientId: role === 'PATIENT' ? PATIENT_1_ID : null,
    doctorId: role === 'DOCTOR' ? DOCTOR_1_ID : null,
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

describe('Appointment Management Frontend Module', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(branchesService, 'list').mockResolvedValue([sampleBranch]);
  });

  afterEach(() => {
    cleanup();
  });

  it('allows PATIENT to view appointments and book a new slot', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/patient/appointments');

    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('PATIENT'),
      accessToken: 'patient-token',
    });

    let store: AppointmentRecord[] = [pendingAppointment];
    vi.spyOn(appointmentsService, 'list').mockImplementation(async () => ({
      success: true,
      message: 'Appointments retrieved successfully',
      data: store,
      meta: { page: 1, limit: 10, total: store.length, totalPages: 1 },
    }));

    vi.spyOn(doctorsService, 'list').mockResolvedValue({
      success: true,
      message: 'Doctors retrieved',
      data: [sampleDoctor],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
    });

    vi.spyOn(doctorsService, 'getAvailability').mockResolvedValue([
      {
        scheduleId: SCHED_1_ID,
        startTime: '10:00',
        endTime: '10:20',
        startAt: '2027-01-04T10:00:00.000Z',
        endAt: '2027-01-04T10:20:00.000Z',
        roomNumber: '301',
      },
    ]);

    const bookSpy = vi.spyOn(appointmentsService, 'book').mockImplementation(async () => {
      const created: AppointmentRecord = {
        ...pendingAppointment,
        id: '66666666-6666-4666-8666-666666666666',
        appointmentNumber: 'APT-2027-0002',
      };
      store = [...store, created];
      return created;
    });

    render(<App />);

    expect(await screen.findByText('APT-2027-0001')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /book appointment/i }));
    const dialog = await screen.findByRole('dialog');

    await user.selectOptions(within(dialog).getByLabelText(/^branch$/i), BRANCH_HQ_ID);
    await waitFor(() => {
      expect(within(dialog).getByLabelText(/^doctor$/i)).not.toBeDisabled();
    });
    await user.selectOptions(within(dialog).getByLabelText(/^doctor$/i), DOCTOR_1_ID);

    const slotBtn = await within(dialog).findByRole('button', { name: /10:00 - 10:20/i });
    await user.click(slotBtn);
    await user.type(within(dialog).getByLabelText(/reason for visit/i), 'Annual cardiac check');
    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(bookSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          branchId: BRANCH_HQ_ID,
          doctorId: DOCTOR_1_ID,
          scheduledStartAt: '2027-01-04T10:00:00.000Z',
          reason: 'Annual cardiac check',
        }),
      );
    });

    expect(await screen.findByText(/APT-2027-0002 booked successfully/i)).toBeInTheDocument();
  });

  it('allows RECEPTIONIST to confirm a pending appointment', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/receptionist/appointments');

    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('RECEPTIONIST'),
      accessToken: 'receptionist-token',
    });

    let current = { ...pendingAppointment };
    vi.spyOn(appointmentsService, 'list').mockImplementation(async () => ({
      success: true,
      message: 'ok',
      data: [current],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    }));

    const confirmSpy = vi.spyOn(appointmentsService, 'confirm').mockImplementation(async () => {
      current = { ...current, status: 'CONFIRMED' };
      return current;
    });

    render(<App />);

    expect(await screen.findByText('APT-2027-0001')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: /^confirm$/i })[0]!);

    await waitFor(() => {
      expect(confirmSpy).toHaveBeenCalledWith(APPT_1_ID);
    });
    expect(await screen.findByText(/APT-2027-0001 confirmed/i)).toBeInTheDocument();
  });

  it('allows PATIENT to cancel an appointment with a reason', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/patient/appointments');

    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('PATIENT'),
      accessToken: 'patient-token',
    });

    let current = { ...pendingAppointment };
    vi.spyOn(appointmentsService, 'list').mockImplementation(async () => ({
      success: true,
      message: 'ok',
      data: [current],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    }));

    const cancelSpy = vi.spyOn(appointmentsService, 'cancel').mockImplementation(async () => {
      current = { ...current, status: 'CANCELLED', cancellationReason: 'Travel conflict' };
      return current;
    });

    render(<App />);

    expect(await screen.findByText('APT-2027-0001')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: /^cancel$/i })[0]!);

    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/cancellation reason/i), 'Travel conflict');
    await user.click(within(dialog).getByRole('button', { name: /cancel appointment/i }));

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith(APPT_1_ID, {
        cancellationReason: 'Travel conflict',
      });
    });
    expect(await screen.findByText(/APT-2027-0001 cancelled/i)).toBeInTheDocument();
  });

  it('hides Book appointment button for DOCTOR role', async () => {
    window.history.pushState({}, '', '/doctor/appointments');

    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('DOCTOR'),
      accessToken: 'doctor-token',
    });
    vi.spyOn(appointmentsService, 'list').mockResolvedValue({
      success: true,
      message: 'ok',
      data: [pendingAppointment],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    render(<App />);

    expect(await screen.findByText('APT-2027-0001')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /book appointment/i })).not.toBeInTheDocument();
  });
});
