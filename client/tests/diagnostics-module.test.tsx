import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/App';
import { authService } from '@/services/auth.service';
import { branchesService } from '@/services/branches.service';
import { diagnosticsService } from '@/services/diagnostics.service';
import { patientsService } from '@/services/patients.service';
import type { AuthUser, RoleName } from '@/types/auth.types';
import type { BranchRecord } from '@/types/branch.types';
import type {
  DiagnosticReportRecord,
  DiagnosticTestRecord,
  TestOrderRecord,
} from '@/types/diagnostic.types';
import type { PatientRecord } from '@/types/patient.types';

const BRANCH_HQ_ID = '11111111-1111-4111-8111-111111111111';
const PATIENT_1_ID = '22222222-2222-4222-8222-222222222222';
const TEST_1_ID = '33333333-3333-4333-8333-333333333333';
const ORDER_1_ID = '44444444-4444-4444-8444-444444444444';
const ITEM_1_ID = '55555555-5555-4555-8555-555555555555';
const REPORT_1_ID = '66666666-6666-4666-8666-666666666666';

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

const sampleTest: DiagnosticTestRecord = {
  id: TEST_1_ID,
  code: 'CBC',
  name: 'Complete Blood Count',
  category: 'HEMATOLOGY',
  description: 'Full blood panel',
  sampleType: 'BLOOD',
  unitPrice: '35.00',
  turnaroundHours: 6,
  referenceRangeText: null,
  requiresFasting: false,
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

const sampleOrder: TestOrderRecord = {
  id: ORDER_1_ID,
  orderNumber: 'ORD-2026-0001',
  patientId: PATIENT_1_ID,
  branchId: BRANCH_HQ_ID,
  doctorId: 'doc-1',
  priority: 'ROUTINE',
  status: 'ORDERED',
  clinicalIndication: 'Fatigue',
  notes: null,
  createdAt: '2026-12-29T00:00:00.000Z',
  updatedAt: '2026-12-29T00:00:00.000Z',
  patient: {
    id: PATIENT_1_ID,
    userId: 'patient-user-1',
    patientCode: 'PAT-0001',
    firstName: 'Amina',
    lastName: 'Begum',
  },
  branch: { id: BRANCH_HQ_ID, code: 'MC-HQ', name: 'Downtown Medical Center' },
  doctor: {
    id: 'doc-1',
    userId: 'doc-user-1',
    qualification: 'MD',
    user: { firstName: 'Tariq', lastName: 'Rahman' },
  },
  items: [
    {
      id: ITEM_1_ID,
      testOrderId: ORDER_1_ID,
      diagnosticTestId: TEST_1_ID,
      status: 'PENDING',
      unitPrice: '35.00',
      performedById: null,
      resultValue: null,
      resultUnit: null,
      referenceRange: null,
      abnormalFlag: null,
      technicianNotes: null,
      diagnosticTest: {
        id: TEST_1_ID,
        code: 'CBC',
        name: 'Complete Blood Count',
        category: 'HEMATOLOGY',
        sampleType: 'BLOOD',
        turnaroundHours: 6,
        requiresFasting: false,
      },
      performedBy: null,
    },
  ],
  samples: [],
  reports: [],
};

const sampleReport: DiagnosticReportRecord = {
  id: REPORT_1_ID,
  testOrderId: ORDER_1_ID,
  reportNumber: 'REP-2026-0001',
  version: 1,
  isLatest: true,
  status: 'SUBMITTED_FOR_REVIEW',
  summary: 'Normal CBC',
  findings: 'Hemoglobin 13.8 g/dL',
  interpretation: 'Within normal limits',
  attachmentUrl: null,
  submittedAt: '2026-12-29T01:00:00.000Z',
  reviewedAt: null,
  publishedAt: null,
  createdAt: '2026-12-29T00:30:00.000Z',
  updatedAt: '2026-12-29T01:00:00.000Z',
  testOrder: {
    id: ORDER_1_ID,
    orderNumber: 'ORD-2026-0001',
    branchId: BRANCH_HQ_ID,
    patientId: PATIENT_1_ID,
    doctorId: 'doc-1',
    patient: {
      id: PATIENT_1_ID,
      userId: 'patient-user-1',
      patientCode: 'PAT-0001',
      firstName: 'Amina',
      lastName: 'Begum',
    },
    doctor: {
      id: 'doc-1',
      userId: 'doc-user-1',
      user: { firstName: 'Tariq', lastName: 'Rahman' },
    },
    branch: { id: BRANCH_HQ_ID, code: 'MC-HQ', name: 'Downtown Medical Center' },
    items: [],
  },
  authoredBy: { id: 'tech-1', firstName: 'Lab', lastName: 'Tech' },
  reviewedBy: null,
  reviews: [],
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
    doctorId: role === 'DOCTOR' ? 'doc-1' : null,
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

describe('Diagnostics & Reports Frontend Module', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(branchesService, 'list').mockResolvedValue([sampleBranch]);
  });

  afterEach(() => {
    cleanup();
  });

  it('allows DOCTOR to view orders and create a new diagnostic order', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/doctor/diagnostics');

    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('DOCTOR'),
      accessToken: 'doc-token',
    });
    vi.spyOn(patientsService, 'search').mockResolvedValue({
      success: true,
      message: 'ok',
      data: [samplePatient],
      meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
    });
    vi.spyOn(diagnosticsService, 'listTests').mockResolvedValue({
      success: true,
      message: 'ok',
      data: [sampleTest],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
    });

    let store = [sampleOrder];
    vi.spyOn(diagnosticsService, 'listOrders').mockImplementation(async () => ({
      success: true,
      message: 'ok',
      data: store,
      meta: { page: 1, limit: 10, total: store.length, totalPages: 1 },
    }));
    const createSpy = vi.spyOn(diagnosticsService, 'createOrder').mockImplementation(async () => {
      const created = { ...sampleOrder, id: '77777777-7777-4777-8777-777777777777', orderNumber: 'ORD-2026-0002' };
      store = [...store, created];
      return created;
    });

    render(<App />);

    expect(await screen.findByText('ORD-2026-0001')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /new test order/i }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText(/^patient$/i), PATIENT_1_ID);
    await user.click(within(dialog).getByLabelText(/complete blood count/i));
    await user.click(within(dialog).getByRole('button', { name: /create order/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          patientId: PATIENT_1_ID,
          diagnosticTestIds: [TEST_1_ID],
        }),
      );
    });
    expect(await screen.findByText(/diagnostic order ORD-2026-0002 created/i)).toBeInTheDocument();
  });

  it('allows LAB_TECHNICIAN to collect sample and enter test result', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', `/laboratory/samples/${ORDER_1_ID}`);

    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('LAB_TECHNICIAN'),
      accessToken: 'tech-token',
    });

    let currentOrder = { ...sampleOrder };
    vi.spyOn(diagnosticsService, 'getOrderById').mockImplementation(async () => currentOrder);

    const collectSpy = vi.spyOn(diagnosticsService, 'collectSample').mockImplementation(async () => {
      const s = {
        id: 'sample-1',
        testOrderId: ORDER_1_ID,
        testOrderItemId: ITEM_1_ID,
        sampleCode: 'SMP-001',
        sampleType: 'BLOOD' as const,
        status: 'COLLECTED' as const,
        collectedAt: '2026-12-29T02:00:00.000Z',
        storageLocation: 'Rack A-1',
        rejectionReason: null,
        notes: null,
      };
      currentOrder = { ...currentOrder, samples: [s] };
      return s;
    });

    const resultSpy = vi.spyOn(diagnosticsService, 'enterItemResult').mockImplementation(async () => {
      const updatedItem = {
        ...sampleOrder.items[0]!,
        resultValue: '13.8',
        resultUnit: 'g/dL',
        abnormalFlag: 'NORMAL' as const,
      };
      currentOrder = { ...currentOrder, items: [updatedItem] };
      return updatedItem;
    });

    render(<App />);

    expect(await screen.findByText('ORD-2026-0001')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /collect sample/i }));
    const sampleDialog = await screen.findByRole('dialog');
    await user.click(within(sampleDialog).getByRole('button', { name: /record sample/i }));

    await waitFor(() => {
      expect(collectSpy).toHaveBeenCalled();
    });
    expect(await screen.findByText(/sample SMP-001 collected/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /enter result/i }));
    const resultDialog = await screen.findByRole('dialog');
    await user.type(within(resultDialog).getByLabelText(/result value/i), '13.8');
    await user.click(within(resultDialog).getByRole('button', { name: /save result/i }));

    await waitFor(() => {
      expect(resultSpy).toHaveBeenCalledWith(
        ORDER_1_ID,
        ITEM_1_ID,
        expect.objectContaining({ resultValue: '13.8' }),
      );
    });
    expect(await screen.findByText(/saved result for complete blood count/i)).toBeInTheDocument();
  });

  it('allows LAB_REVIEWER to approve and publish a submitted report', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/laboratory/approvals');

    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('LAB_REVIEWER'),
      accessToken: 'rev-token',
    });

    let currentReport = { ...sampleReport };
    vi.spyOn(diagnosticsService, 'listReports').mockImplementation(async () => ({
      success: true,
      message: 'ok',
      data: [currentReport],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    }));

    const reviewSpy = vi.spyOn(diagnosticsService, 'reviewReport').mockImplementation(async () => {
      currentReport = { ...currentReport, status: 'APPROVED' };
      return currentReport;
    });

    const publishSpy = vi.spyOn(diagnosticsService, 'publishReport').mockImplementation(async () => {
      currentReport = { ...currentReport, publishedAt: '2026-12-29T03:00:00.000Z' };
      return currentReport;
    });

    render(<App />);

    expect(await screen.findByText('REP-2026-0001')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^review$/i }));

    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/reviewer comments/i), 'Verified results');
    await user.click(within(dialog).getByRole('button', { name: /submit review/i }));

    await waitFor(() => {
      expect(reviewSpy).toHaveBeenCalledWith(REPORT_1_ID, {
        decision: 'APPROVED',
        reviewComments: 'Verified results',
      });
    });

    const publishBtn = await screen.findByRole('button', { name: /^publish$/i });
    await user.click(publishBtn);
    await waitFor(() => {
      expect(publishSpy).toHaveBeenCalledWith(REPORT_1_ID);
    });
    expect(await screen.findByText(/report REP-2026-0001 published/i)).toBeInTheDocument();
  });

  it('allows PATIENT to view published reports', async () => {
    window.history.pushState({}, '', '/patient/reports');

    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('PATIENT'),
      accessToken: 'pat-token',
    });

    vi.spyOn(diagnosticsService, 'listReports').mockResolvedValue({
      success: true,
      message: 'ok',
      data: [{ ...sampleReport, status: 'APPROVED', publishedAt: '2026-12-29T03:00:00.000Z' }],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    render(<App />);

    expect(await screen.findByText('REP-2026-0001')).toBeInTheDocument();
    expect(screen.getByText('Published')).toBeInTheDocument();
  });
});
