import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/App';
import { authService } from '@/services/auth.service';
import { billingService } from '@/services/billing.service';
import { branchesService } from '@/services/branches.service';
import { patientsService } from '@/services/patients.service';
import type { AuthUser, RoleName } from '@/types/auth.types';
import type { InvoiceRecord, PaymentRecord, RefundRecord } from '@/types/billing.types';
import type { BranchRecord } from '@/types/branch.types';
import type { PatientRecord } from '@/types/patient.types';

const BRANCH_HQ_ID = '11111111-1111-4111-8111-111111111111';
const PATIENT_1_ID = '22222222-2222-4222-8222-222222222222';
const INVOICE_1_ID = '33333333-3333-4333-8333-333333333333';
const PAYMENT_1_ID = '44444444-4444-4444-8444-444444444444';
const REFUND_1_ID = '55555555-5555-4555-8555-555555555555';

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

const sampleInvoice: InvoiceRecord = {
  id: INVOICE_1_ID,
  invoiceNumber: 'INV-2026-0001',
  patientId: PATIENT_1_ID,
  branchId: BRANCH_HQ_ID,
  appointmentId: null,
  testOrderId: null,
  status: 'ISSUED',
  currency: 'USD',
  subtotal: '200.00',
  discountAmount: '0.00',
  taxAmount: '0.00',
  totalAmount: '200.00',
  paidAmount: '0.00',
  refundedAmount: '0.00',
  balanceDue: '200.00',
  dueDate: null,
  notes: null,
  issuedAt: '2026-12-29T00:00:00.000Z',
  voidedAt: null,
  voidReason: null,
  createdAt: '2026-12-29T00:00:00.000Z',
  updatedAt: '2026-12-29T00:00:00.000Z',
  patient: {
    id: PATIENT_1_ID,
    userId: 'patient-user-1',
    patientCode: 'PAT-0001',
    firstName: 'Amina',
    lastName: 'Begum',
    phone: '+1-617-555-3001',
    email: 'amina@medicore.local',
  },
  branch: { id: BRANCH_HQ_ID, code: 'MC-HQ', name: 'Downtown Medical Center', city: 'Boston' },
  items: [
    {
      id: 'item-1',
      invoiceId: INVOICE_1_ID,
      itemType: 'CONSULTATION',
      diagnosticTestId: null,
      description: 'Cardiology Consultation',
      quantity: 1,
      unitPrice: '200.00',
      discountAmount: '0.00',
      taxAmount: '0.00',
      lineTotal: '200.00',
      createdAt: '2026-12-29T00:00:00.000Z',
    },
  ],
  payments: [],
  refunds: [],
};

const samplePayment: PaymentRecord = {
  id: PAYMENT_1_ID,
  invoiceId: INVOICE_1_ID,
  branchId: BRANCH_HQ_ID,
  paymentNumber: 'PAY-2026-0001',
  amount: '100.00',
  currency: 'USD',
  method: 'CASH',
  status: 'SUCCEEDED',
  transactionReference: 'REF-100',
  idempotencyKey: 'idem-1',
  notes: null,
  paidAt: '2026-12-29T01:00:00.000Z',
  createdAt: '2026-12-29T01:00:00.000Z',
  invoice: {
    id: INVOICE_1_ID,
    invoiceNumber: 'INV-2026-0001',
    status: 'PARTIALLY_PAID',
    currency: 'USD',
    totalAmount: '200.00',
    paidAmount: '100.00',
    refundedAmount: '0.00',
    balanceDue: '100.00',
    patient: {
      id: PATIENT_1_ID,
      userId: 'patient-user-1',
      patientCode: 'PAT-0001',
      firstName: 'Amina',
      lastName: 'Begum',
    },
  },
  branch: { id: BRANCH_HQ_ID, code: 'MC-HQ', name: 'Downtown Medical Center' },
  receivedBy: { id: 'rec-1', firstName: 'Nadia', lastName: 'Karim' },
};

const sampleRefund: RefundRecord = {
  id: REFUND_1_ID,
  invoiceId: INVOICE_1_ID,
  paymentId: PAYMENT_1_ID,
  branchId: BRANCH_HQ_ID,
  refundNumber: 'RFD-2026-0001',
  amount: '50.00',
  currency: 'USD',
  reason: 'Overpayment adjustment',
  status: 'REQUESTED',
  rejectedReason: null,
  processedAt: null,
  createdAt: '2026-12-29T02:00:00.000Z',
  invoice: samplePayment.invoice,
  payment: { id: PAYMENT_1_ID, paymentNumber: 'PAY-2026-0001', amount: '100.00', method: 'CASH' },
  branch: samplePayment.branch,
  requestedBy: samplePayment.receivedBy,
  approvedBy: null,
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

describe('Billing & Payments Frontend Module', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(branchesService, 'list').mockResolvedValue([sampleBranch]);
  });

  afterEach(() => {
    cleanup();
  });

  it('allows RECEPTIONIST to create an invoice and record a partial payment', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/receptionist/billing');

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

    let store = [sampleInvoice];
    vi.spyOn(billingService, 'listInvoices').mockImplementation(async () => ({
      success: true,
      message: 'ok',
      data: store,
      meta: { page: 1, limit: 10, total: store.length, totalPages: 1 },
    }));

    const createSpy = vi.spyOn(billingService, 'createInvoice').mockImplementation(async () => {
      const created = { ...sampleInvoice, id: '66666666-6666-4666-8666-666666666666', invoiceNumber: 'INV-2026-0002' };
      store = [...store, created];
      return created;
    });

    const paySpy = vi.spyOn(billingService, 'recordPayment').mockResolvedValue(samplePayment);

    render(<App />);

    expect(await screen.findByText('INV-2026-0001')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /new invoice/i }));
    const createDialog = await screen.findByRole('dialog');
    await user.selectOptions(within(createDialog).getByLabelText(/^patient$/i), PATIENT_1_ID);
    await user.type(within(createDialog).getByLabelText(/description/i), 'Consultation Fee');
    await user.clear(within(createDialog).getByLabelText(/unit price/i));
    await user.type(within(createDialog).getByLabelText(/unit price/i), '200.00');
    await user.click(within(createDialog).getByRole('button', { name: /create invoice/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          patientId: PATIENT_1_ID,
          branchId: BRANCH_HQ_ID,
        }),
      );
    });
    expect(await screen.findByText(/invoice INV-2026-0002 created/i)).toBeInTheDocument();

    const payButtons = screen.getAllByRole('button', { name: /^pay$/i });
    await user.click(payButtons[0]!);
    const payDialog = await screen.findByRole('dialog');
    await user.clear(within(payDialog).getByLabelText(/amount/i));
    await user.type(within(payDialog).getByLabelText(/amount/i), '100.00');
    await user.click(within(payDialog).getByRole('button', { name: /submit payment/i }));

    await waitFor(() => {
      expect(paySpy).toHaveBeenCalledWith(
        INVOICE_1_ID,
        expect.objectContaining({ amount: '100.00', method: 'CASH' }),
      );
    });
    expect(await screen.findByText(/payment PAY-2026-0001 succeeded/i)).toBeInTheDocument();
  });

  it('allows ADMIN to review and approve a refund request', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/admin/billing');

    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('ADMIN'),
      accessToken: 'admin-token',
    });
    vi.spyOn(billingService, 'listInvoices').mockResolvedValue({
      success: true,
      message: 'ok',
      data: [sampleInvoice],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    let currentRefund = { ...sampleRefund };
    vi.spyOn(billingService, 'listRefunds').mockImplementation(async () => ({
      success: true,
      message: 'ok',
      data: [currentRefund],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    }));

    const reviewSpy = vi.spyOn(billingService, 'reviewRefund').mockImplementation(async () => {
      currentRefund = { ...currentRefund, status: 'PROCESSED' };
      return currentRefund;
    });

    render(<App />);

    await user.click(await screen.findByRole('button', { name: /^refunds$/i }));
    expect(await screen.findByText('RFD-2026-0001')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^review$/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /submit decision/i }));

    await waitFor(() => {
      expect(reviewSpy).toHaveBeenCalledWith(REFUND_1_ID, { decision: 'APPROVED' });
    });
    expect(await screen.findByText(/refund RFD-2026-0001 updated to PROCESSED/i)).toBeInTheDocument();
  });

  it('hides New invoice button and Refunds tab for PATIENT role', async () => {
    window.history.pushState({}, '', '/patient/billing');

    vi.spyOn(authService, 'refresh').mockResolvedValue({
      user: makeUser('PATIENT'),
      accessToken: 'pat-token',
    });
    vi.spyOn(billingService, 'listInvoices').mockResolvedValue({
      success: true,
      message: 'ok',
      data: [sampleInvoice],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    render(<App />);

    expect(await screen.findByText('INV-2026-0001')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /new invoice/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^refunds$/i })).not.toBeInTheDocument();
  });
});
