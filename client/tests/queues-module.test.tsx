import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/App';
import { authService } from '@/services/auth.service';
import { branchesService } from '@/services/branches.service';
import { doctorsService } from '@/services/doctors.service';
import { patientsService } from '@/services/patients.service';
import { queuesService } from '@/services/queues.service';
import type { AuthUser, RoleName } from '@/types/auth.types';
import type { BranchRecord } from '@/types/branch.types';
import type { PatientRecord } from '@/types/patient.types';
import type { QueueEntryRecord, QueueSnapshotResponse } from '@/types/queue.types';

vi.mock('socket.io-client', () => ({
  io: () => ({
    on: vi.fn(),
    off: vi.fn(),
    emit: vi.fn(),
    disconnect: vi.fn(),
  }),
}));

const BRANCH_HQ_ID = '11111111-1111-4111-8111-111111111111';
const PATIENT_1_ID = '22222222-2222-4222-8222-222222222222';
const DOCTOR_1_ID = '33333333-3333-4333-8333-333333333333';
const ENTRY_1_ID = '44444444-4444-4444-8444-444444444444';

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

const samplePatient: PatientRecord = {
  id: PATIENT_1_ID,
  userId: 'patient-user-1',
  patientCode: 'PAT-0001',
  registeredBranchId: BRANCH_HQ_ID,
  firstName: 'Amina',
  lastName: 'Begum',
  dateOfBirth: '1992-05-14',
  gender: 'FEMALE',
  bloodGroup: 'O_POSITIVE',
  phone: '+1-617-555-3001',
  email: 'amina@medicore.local',
  address: null,
  emergencyContactName: null,
  emergencyContactPhone: null,
  allergies: null,
  chronicConditions: null,
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  registeredBranch: { id: BRANCH_HQ_ID, code: 'MC-HQ', name: 'Downtown Medical Center', city: 'Boston' },
};

const waitingEntry: QueueEntryRecord = {
  id: ENTRY_1_ID,
  branchId: BRANCH_HQ_ID,
  patientId: PATIENT_1_ID,
  doctorId: DOCTOR_1_ID,
  appointmentId: null,
  testOrderId: null,
  queueDate: '2026-12-29',
  serialNumber: 1,
  tokenCode: 'C-001',
  queueType: 'CONSULTATION',
  priority: 'NORMAL',
  status: 'WAITING',
  roomNumber: '301',
  notes: null,
  calledAt: null,
  startedAt: null,
  completedAt: null,
  createdAt: '2026-12-29T02:00:00.000Z',
  updatedAt: '2026-12-29T02:00:00.000Z',
  queuePosition: 1,
  estimatedWaitMinutes: 0,
  branch: { id: BRANCH_HQ_ID, code: 'MC-HQ', name: 'Downtown Medical Center', timezone: 'UTC' },
  patient: { id: PATIENT_1_ID, userId: 'patient-user-1', patientCode: 'PAT-0001', firstName: 'Amina', lastName: 'Begum' },
  doctor: {
    id: DOCTOR_1_ID,
    userId: 'doc-user-1',
    qualification: 'MD',
    user: { firstName: 'Tariq', lastName: 'Rahman' },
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

function makeSnapshot(entries: QueueEntryRecord[]): QueueSnapshotResponse {
  return {
    branchId: BRANCH_HQ_ID,
    branchCode: 'MC-HQ',
    branchName: 'Downtown Medical Center',
    queueDate: '2026-12-29',
    averageServiceMinutes: 12,
    summary: {
      total: entries.length,
      waiting: entries.filter((e) => e.status === 'WAITING').length,
      called: entries.filter((e) => e.status === 'CALLED').length,
      inService: entries.filter((e) => e.status === 'IN_SERVICE').length,
      completed: entries.filter((e) => e.status === 'COMPLETED').length,
      skipped: 0,
      cancelled: 0,
    },
    entries,
  };
}

describe('Queue Management Frontend Module', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(branchesService, 'list').mockResolvedValue([sampleBranch]);
    vi.spyOn(doctorsService, 'list').mockResolvedValue({
      success: true,
      message: 'ok',
      data: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 1 },
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('allows RECEPTIONIST to view queue, issue token, and call next patient', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/receptionist/queues');

    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('RECEPTIONIST'),
      accessToken: 'rec-token',
    });

    vi.spyOn(patientsService, 'search').mockResolvedValue({
      success: true,
      message: 'ok',
      data: [samplePatient],
      meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
    });

    let store: QueueEntryRecord[] = [waitingEntry];
    vi.spyOn(queuesService, 'getSnapshot').mockImplementation(async () => makeSnapshot(store));

    const createSpy = vi.spyOn(queuesService, 'createEntry').mockImplementation(async () => {
      const created: QueueEntryRecord = {
        ...waitingEntry,
        id: '55555555-5555-4555-8555-555555555555',
        serialNumber: 2,
        tokenCode: 'C-002',
      };
      store = [...store, created];
      return created;
    });

    const callNextSpy = vi.spyOn(queuesService, 'callNext').mockImplementation(async () => {
      const called: QueueEntryRecord = { ...waitingEntry, status: 'CALLED' };
      store = [called, ...store.slice(1)];
      return called;
    });

    render(<App />);

    expect(await screen.findByText('C-001')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /issue token/i }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText(/^patient$/i), PATIENT_1_ID);
    await user.click(within(dialog).getByRole('button', { name: /^issue token$/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({ branchId: BRANCH_HQ_ID, patientId: PATIENT_1_ID }),
      );
    });
    expect(await screen.findByText(/issued token C-002/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /call next/i }));
    await waitFor(() => {
      expect(callNextSpy).toHaveBeenCalled();
    });
    expect(await screen.findByText(/called token C-001/i)).toBeInTheDocument();
  });

  it('allows DOCTOR to start consultation from live queue', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/doctor/queue');

    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('DOCTOR'),
      accessToken: 'doc-token',
    });

    let current: QueueEntryRecord = { ...waitingEntry, status: 'CALLED' };
    vi.spyOn(queuesService, 'getSnapshot').mockImplementation(async () => makeSnapshot([current]));
    const startSpy = vi.spyOn(queuesService, 'startConsultation').mockImplementation(async () => {
      current = { ...current, status: 'IN_SERVICE' };
      return current;
    });

    render(<App />);

    expect(await screen.findByText('C-001')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /issue token/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^start$/i }));
    await waitFor(() => {
      expect(startSpy).toHaveBeenCalledWith(ENTRY_1_ID);
    });
    expect(await screen.findByText(/token C-001 updated to In Service/i)).toBeInTheDocument();
  });

  it('allows PATIENT to view live queue position and wait estimate', async () => {
    window.history.pushState({}, '', '/patient/queue');

    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('PATIENT'),
      accessToken: 'pat-token',
    });

    vi.spyOn(queuesService, 'getPatientPositions').mockResolvedValue([
      {
        queueEntryId: ENTRY_1_ID,
        branchId: BRANCH_HQ_ID,
        queueDate: '2026-12-29',
        tokenCode: 'C-001',
        serialNumber: 1,
        queueType: 'CONSULTATION',
        priority: 'NORMAL',
        status: 'WAITING',
        doctorId: DOCTOR_1_ID,
        roomNumber: '301',
        position: 2,
        patientsAhead: 1,
        estimatedWaitMinutes: 12,
        averageServiceMinutes: 12,
      },
    ]);

    render(<App />);

    expect(await screen.findByText('Token C-001')).toBeInTheDocument();
    expect(screen.getByText('#2')).toBeInTheDocument();
    expect(screen.getByText('12m')).toBeInTheDocument();
  });
});
