import {
  InvoiceItemType,
  InvoiceStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  RefundStatus,
  RoleName,
} from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const UUIDS = vi.hoisted(() => ({
  ADMIN_USER: '00000000-0000-4000-8000-000000000001',
  RECEP_USER: '00000000-0000-4000-8000-000000000002',
  PAT1_USER: '00000000-0000-4000-8000-000000000006',
  PAT2_USER: '00000000-0000-4000-8000-000000000007',
  BRANCH_HQ: '11111111-1111-4111-8111-111111111111',
  BRANCH_NORTH: '22222222-2222-4222-8222-222222222222',
  PATIENT_1: '55555555-5555-4555-8555-555555555555',
  PATIENT_2: '66666666-6666-4666-8666-666666666666',
}));

const store = vi.hoisted(() => ({
  seq: 1,
  invoices: [] as Array<{
    id: string;
    invoiceNumber: string;
    patientId: string;
    branchId: string;
    appointmentId: string | null;
    testOrderId: string | null;
    issuedById: string;
    status: InvoiceStatus;
    currency: string;
    subtotal: Prisma.Decimal;
    discountAmount: Prisma.Decimal;
    taxAmount: Prisma.Decimal;
    totalAmount: Prisma.Decimal;
    paidAmount: Prisma.Decimal;
    refundedAmount: Prisma.Decimal;
    balanceDue: Prisma.Decimal;
    issuedAt: Date | null;
    dueDate: Date | null;
    notes: string | null;
    voidedAt: Date | null;
    voidReason: string | null;
    createdAt: Date;
  }>,
  items: [] as Array<{
    id: string;
    invoiceId: string;
    itemType: InvoiceItemType;
    diagnosticTestId: string | null;
    description: string;
    quantity: number;
    unitPrice: Prisma.Decimal;
    discountAmount: Prisma.Decimal;
    taxAmount: Prisma.Decimal;
    lineTotal: Prisma.Decimal;
    createdAt: Date;
  }>,
  payments: [] as Array<{
    id: string;
    paymentNumber: string;
    invoiceId: string;
    branchId: string;
    receivedById: string;
    amount: Prisma.Decimal;
    method: PaymentMethod;
    status: PaymentStatus;
    transactionReference: string;
    paidAt: Date;
    notes: string | null;
  }>,
  refunds: [] as Array<{
    id: string;
    refundNumber: string;
    invoiceId: string;
    paymentId: string;
    branchId: string;
    requestedById: string;
    approvedById: string | null;
    amount: Prisma.Decimal;
    reason: string;
    status: RefundStatus;
    refundReference: string | null;
    processedAt: Date | null;
    rejectedReason: string | null;
    createdAt: Date;
  }>,
  notifications: [] as Array<Record<string, unknown>>,
}));

function nextUuid(): string {
  return `99999999-9999-4999-8999-${String(store.seq++).padStart(12, '0')}`;
}

function getPatientSummary(patientId: string) {
  const isPat1 = patientId === UUIDS.PATIENT_1;
  return {
    id: patientId,
    userId: isPat1 ? UUIDS.PAT1_USER : UUIDS.PAT2_USER,
    patientCode: isPat1 ? 'MC-P-0001' : 'MC-P-0002',
    firstName: isPat1 ? 'Alice' : 'Bob',
    lastName: isPat1 ? 'Morgan' : 'Smith',
    phone: '+1-617-555-4001',
    email: isPat1 ? 'alice@example.com' : 'bob@example.com',
  };
}

function enrichInvoice(inv: (typeof store.invoices)[number]) {
  return {
    ...inv,
    patient: getPatientSummary(inv.patientId),
    branch: { id: inv.branchId, code: 'MC-HQ', name: 'Downtown Medical Center', city: 'Boston' },
    items: store.items
      .filter((i) => i.invoiceId === inv.id)
      .map((i) => ({ ...i, diagnosticTest: null })),
    payments: store.payments.filter((p) => p.invoiceId === inv.id),
    refunds: store.refunds.filter((r) => r.invoiceId === inv.id),
  };
}

function enrichPayment(p: (typeof store.payments)[number]) {
  const inv = store.invoices.find((i) => i.id === p.invoiceId)!;
  return {
    ...p,
    invoice: {
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      status: inv.status,
      currency: inv.currency,
      totalAmount: inv.totalAmount,
      paidAmount: inv.paidAmount,
      refundedAmount: inv.refundedAmount,
      balanceDue: inv.balanceDue,
      patient: getPatientSummary(inv.patientId),
    },
    branch: { id: p.branchId, code: 'MC-HQ', name: 'Downtown Medical Center' },
    receivedBy: { id: p.receivedById, firstName: 'Hannah', lastName: 'Brooks' },
    refunds: store.refunds.filter((r) => r.paymentId === p.id),
  };
}

function enrichRefund(r: (typeof store.refunds)[number]) {
  const inv = store.invoices.find((i) => i.id === r.invoiceId)!;
  const pay = store.payments.find((p) => p.id === r.paymentId)!;
  return {
    ...r,
    invoice: {
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      status: inv.status,
      currency: inv.currency,
      totalAmount: inv.totalAmount,
      paidAmount: inv.paidAmount,
      refundedAmount: inv.refundedAmount,
      balanceDue: inv.balanceDue,
      patient: getPatientSummary(inv.patientId),
    },
    payment: {
      id: pay.id,
      paymentNumber: pay.paymentNumber,
      amount: pay.amount,
      method: pay.method,
      transactionReference: pay.transactionReference,
    },
    branch: { id: r.branchId, code: 'MC-HQ', name: 'Downtown Medical Center' },
    requestedBy: { id: r.requestedById, firstName: 'Hannah', lastName: 'Brooks' },
    approvedBy: r.approvedById ? { id: r.approvedById, firstName: 'Eleanor', lastName: 'Vance' } : null,
  };
}

vi.mock('../src/config/database', () => {
  const prismaMock = {
    userBranchAccess: {
      findUnique: vi.fn(async ({ where }: { where: { userId_branchId: { userId: string; branchId: string } } }) => {
        if (where.userId_branchId.userId === UUIDS.RECEP_USER && where.userId_branchId.branchId === UUIDS.BRANCH_HQ) {
          return { revokedAt: null, branch: { isActive: true } };
        }
        return null;
      }),
      findMany: vi.fn(async () => [{ branchId: UUIDS.BRANCH_HQ }]),
    },
    branch: {
      findFirst: vi.fn(async ({ where }: { where: { id?: string } }) =>
        where.id === UUIDS.BRANCH_HQ ? { id: UUIDS.BRANCH_HQ, isActive: true } : null,
      ),
    },
    patient: {
      findFirst: vi.fn(async ({ where }: { where: { id?: string; userId?: string } }) => {
        if (where.userId === UUIDS.PAT1_USER || where.id === UUIDS.PATIENT_1) {
          return { id: UUIDS.PATIENT_1, userId: UUIDS.PAT1_USER };
        }
        if (where.userId === UUIDS.PAT2_USER || where.id === UUIDS.PATIENT_2) {
          return { id: UUIDS.PATIENT_2, userId: UUIDS.PAT2_USER };
        }
        return null;
      }),
    },
    invoice: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const id = nextUuid();
        const inv = {
          id,
          invoiceNumber: data.invoiceNumber as string,
          patientId: data.patientId as string,
          branchId: data.branchId as string,
          appointmentId: (data.appointmentId as string | undefined) ?? null,
          testOrderId: (data.testOrderId as string | undefined) ?? null,
          issuedById: data.issuedById as string,
          status: data.status as InvoiceStatus,
          currency: (data.currency as string) ?? 'USD',
          subtotal: data.subtotal as Prisma.Decimal,
          discountAmount: data.discountAmount as Prisma.Decimal,
          taxAmount: data.taxAmount as Prisma.Decimal,
          totalAmount: data.totalAmount as Prisma.Decimal,
          paidAmount: data.paidAmount as Prisma.Decimal,
          refundedAmount: data.refundedAmount as Prisma.Decimal,
          balanceDue: data.balanceDue as Prisma.Decimal,
          issuedAt: (data.issuedAt as Date | undefined) ?? null,
          dueDate: null,
          notes: (data.notes as string | undefined) ?? null,
          voidedAt: null,
          voidReason: null,
          createdAt: new Date(),
        };
        store.invoices.push(inv);
        const itemsCreate = (data.items as { create: Array<Record<string, unknown>> }).create;
        for (const item of itemsCreate) {
          store.items.push({
            id: nextUuid(),
            invoiceId: id,
            itemType: item.itemType as InvoiceItemType,
            diagnosticTestId: (item.diagnosticTestId as string | undefined) ?? null,
            description: item.description as string,
            quantity: Number(item.quantity),
            unitPrice: item.unitPrice as Prisma.Decimal,
            discountAmount: item.discountAmount as Prisma.Decimal,
            taxAmount: item.taxAmount as Prisma.Decimal,
            lineTotal: item.lineTotal as Prisma.Decimal,
            createdAt: new Date(),
          });
        }
        return enrichInvoice(inv);
      }),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const inv = store.invoices.find((i) => i.id === where.id);
        return inv ? enrichInvoice(inv) : null;
      }),
      findMany: vi.fn(async () => store.invoices.map(enrichInvoice)),
      count: vi.fn(async () => store.invoices.length),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const inv = store.invoices.find((i) => i.id === where.id)!;
        Object.assign(inv, data);
        return enrichInvoice(inv);
      }),
    },
    invoiceItem: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const item = {
          id: nextUuid(),
          invoiceId: data.invoiceId as string,
          itemType: data.itemType as InvoiceItemType,
          diagnosticTestId: (data.diagnosticTestId as string | undefined) ?? null,
          description: data.description as string,
          quantity: Number(data.quantity),
          unitPrice: data.unitPrice as Prisma.Decimal,
          discountAmount: data.discountAmount as Prisma.Decimal,
          taxAmount: data.taxAmount as Prisma.Decimal,
          lineTotal: data.lineTotal as Prisma.Decimal,
          createdAt: new Date(),
        };
        store.items.push(item);
        return item;
      }),
    },
    payment: {
      findUnique: vi.fn(async ({ where }: { where: { id?: string; transactionReference?: string } }) => {
        const p = store.payments.find(
          (item) =>
            (where.id && item.id === where.id) ||
            (where.transactionReference && item.transactionReference === where.transactionReference),
        );
        return p ? enrichPayment(p) : null;
      }),
      findUniqueOrThrow: vi.fn(async ({ where }: { where: { id: string } }) => {
        const p = store.payments.find((item) => item.id === where.id)!;
        return enrichPayment(p);
      }),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const p = {
          id: nextUuid(),
          paymentNumber: data.paymentNumber as string,
          invoiceId: data.invoiceId as string,
          branchId: data.branchId as string,
          receivedById: data.receivedById as string,
          amount: data.amount as Prisma.Decimal,
          method: data.method as PaymentMethod,
          status: data.status as PaymentStatus,
          transactionReference: data.transactionReference as string,
          paidAt: new Date(),
          notes: (data.notes as string | undefined) ?? null,
        };
        store.payments.push(p);
        return enrichPayment(p);
      }),
      findMany: vi.fn(async () => store.payments.map(enrichPayment)),
      count: vi.fn(async () => store.payments.length),
    },
    refund: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const r = store.refunds.find((item) => item.id === where.id);
        return r ? enrichRefund(r) : null;
      }),
      findUniqueOrThrow: vi.fn(async ({ where }: { where: { id: string } }) => {
        const r = store.refunds.find((item) => item.id === where.id)!;
        return enrichRefund(r);
      }),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const r = {
          id: nextUuid(),
          refundNumber: data.refundNumber as string,
          invoiceId: data.invoiceId as string,
          paymentId: data.paymentId as string,
          branchId: data.branchId as string,
          requestedById: data.requestedById as string,
          approvedById: null,
          amount: data.amount as Prisma.Decimal,
          reason: data.reason as string,
          status: data.status as RefundStatus,
          refundReference: null,
          processedAt: null,
          rejectedReason: null,
          createdAt: new Date(),
        };
        store.refunds.push(r);
        return enrichRefund(r);
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const r = store.refunds.find((item) => item.id === where.id)!;
        Object.assign(r, data);
        return enrichRefund(r);
      }),
      findMany: vi.fn(async () => store.refunds.map(enrichRefund)),
      count: vi.fn(async () => store.refunds.length),
    },
    notification: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        store.notifications.push(data);
        return data;
      }),
    },
    auditLog: {
      create: vi.fn(async () => ({})),
    },
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(prismaMock)),
  };

  return {
    prisma: prismaMock,
    checkDatabaseConnection: vi.fn(async () => true),
  };
});

import { app } from '../src/app';
import { signAccessToken } from '../src/utils/jwt';

describe('Billing, Payments & Refunds (/api/v1/billing)', () => {
  const adminToken = signAccessToken({ sub: UUIDS.ADMIN_USER, role: RoleName.ADMIN });
  const recepToken = signAccessToken({ sub: UUIDS.RECEP_USER, role: RoleName.RECEPTIONIST });
  const pat1Token = signAccessToken({ sub: UUIDS.PAT1_USER, role: RoleName.PATIENT });
  const pat2Token = signAccessToken({ sub: UUIDS.PAT2_USER, role: RoleName.PATIENT });

  beforeEach(() => {
    store.seq = 1;
    store.invoices = [];
    store.items = [];
    store.payments = [];
    store.refunds = [];
    store.notifications = [];
  });

  it('calculates exact Decimal subtotals, discounts, taxes, and adds line items accurately', async () => {
    // 0.1 + 0.2 floating point trap test: 100.10 + 50.20 = 150.30, discount 10.05 -> 140.25
    const createRes = await request(app)
      .post('/api/v1/billing/invoices')
      .set('Authorization', `Bearer ${recepToken}`)
      .send({
        patientId: UUIDS.PATIENT_1,
        branchId: UUIDS.BRANCH_HQ,
        discountAmount: '10.05',
        items: [
          {
            itemType: 'CONSULTATION',
            description: 'Cardiology Consultation',
            quantity: 1,
            unitPrice: '100.10',
          },
          {
            itemType: 'DIAGNOSTIC_TEST',
            description: 'Lipid Panel',
            quantity: 1,
            unitPrice: '50.20',
          },
        ],
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.subtotal).toBe('150.3');
    expect(createRes.body.data.totalAmount).toBe('140.25');
    expect(createRes.body.data.balanceDue).toBe('140.25');

    // Add another item before payment: + 2 * 25.00 = +50.00 -> subtotal 200.30, total 190.25
    const addRes = await request(app)
      .post(`/api/v1/billing/invoices/${createRes.body.data.id}/items`)
      .set('Authorization', `Bearer ${recepToken}`)
      .send({
        itemType: 'DIAGNOSTIC_TEST',
        description: 'Urinalysis',
        quantity: 2,
        unitPrice: '25.00',
      });

    expect(addRes.status).toBe(200);
    expect(addRes.body.data.totalAmount).toBe('190.25');
    expect(addRes.body.data.balanceDue).toBe('190.25');
  });

  it('supports partial payments, prevents duplicate idempotent payments, and generates receipts', async () => {
    const invRes = await request(app)
      .post('/api/v1/billing/invoices')
      .set('Authorization', `Bearer ${recepToken}`)
      .send({
        patientId: UUIDS.PATIENT_1,
        branchId: UUIDS.BRANCH_HQ,
        items: [
          { itemType: 'CONSULTATION', description: 'Consultation', quantity: 1, unitPrice: '200.00' },
        ],
      });
    const invoiceId = invRes.body.data.id as string;

    // 1. First partial payment via CASH with Idempotency-Key
    const pay1 = await request(app)
      .post(`/api/v1/billing/invoices/${invoiceId}/payments`)
      .set('Authorization', `Bearer ${recepToken}`)
      .set('Idempotency-Key', 'cash-step-1')
      .send({ amount: '75.00', method: 'CASH' });

    expect(pay1.status).toBe(201);
    expect(pay1.body.data.invoice.status).toBe('PARTIALLY_PAID');
    expect(pay1.body.data.invoice.paidAmount).toBe('75');
    expect(pay1.body.data.invoice.balanceDue).toBe('125');

    // Replay same Idempotency-Key -> returns existing payment without double-charging
    const pay1Replay = await request(app)
      .post(`/api/v1/billing/invoices/${invoiceId}/payments`)
      .set('Authorization', `Bearer ${recepToken}`)
      .set('Idempotency-Key', 'cash-step-1')
      .send({ amount: '75.00', method: 'CASH' });

    expect(pay1Replay.status).toBe(201);
    expect(pay1Replay.body.data.id).toBe(pay1.body.data.id);
    expect(store.payments).toHaveLength(1);

    // 2. Second partial payment via MOBILE_BANKING (maps to MOBILE_MONEY)
    const pay2 = await request(app)
      .post(`/api/v1/billing/invoices/${invoiceId}/payments`)
      .set('Authorization', `Bearer ${recepToken}`)
      .send({ amount: '50.00', method: 'MOBILE_BANKING', idempotencyKey: 'mobile-step-2' });

    expect(pay2.status).toBe(201);
    expect(pay2.body.data.method).toBe('MOBILE_MONEY');
    expect(pay2.body.data.invoice.balanceDue).toBe('75');

    // 3. Overpayment rejected
    const overpay = await request(app)
      .post(`/api/v1/billing/invoices/${invoiceId}/payments`)
      .set('Authorization', `Bearer ${recepToken}`)
      .send({ amount: '100.00', method: 'CARD' });
    expect(overpay.status).toBe(400);

    // 4. Final online payment by patient via simulated gateway
    const pay3 = await request(app)
      .post(`/api/v1/billing/invoices/${invoiceId}/payments`)
      .set('Authorization', `Bearer ${pat1Token}`)
      .send({ amount: '75.00', method: 'ONLINE', idempotencyKey: 'online-step-3' });

    expect(pay3.status).toBe(201);
    expect(pay3.body.data.invoice.status).toBe('PAID');
    expect(pay3.body.data.invoice.balanceDue).toBe('0');

    // 5. Receipt generation & ownership check
    const receiptRes = await request(app)
      .get(`/api/v1/billing/payments/${pay3.body.data.id}/receipt`)
      .set('Authorization', `Bearer ${pat1Token}`);
    expect(receiptRes.status).toBe(200);
    expect(receiptRes.body.data.receiptNumber).toContain('RCP-PAY-');
    expect(receiptRes.body.data.invoice.outstandingBalance).toBe('0.00');

    const otherPatientReceipt = await request(app)
      .get(`/api/v1/billing/payments/${pay3.body.data.id}/receipt`)
      .set('Authorization', `Bearer ${pat2Token}`);
    expect(otherPatientReceipt.status).toBe(403);
  });

  it('supports refund request, ADMIN approval/processing, and immutability', async () => {
    const invRes = await request(app)
      .post('/api/v1/billing/invoices')
      .set('Authorization', `Bearer ${recepToken}`)
      .send({
        patientId: UUIDS.PATIENT_1,
        branchId: UUIDS.BRANCH_HQ,
        items: [{ itemType: 'DIAGNOSTIC_TEST', description: 'MRI', quantity: 1, unitPrice: '300.00' }],
      });
    const invoiceId = invRes.body.data.id as string;

    const payRes = await request(app)
      .post(`/api/v1/billing/invoices/${invoiceId}/payments`)
      .set('Authorization', `Bearer ${recepToken}`)
      .send({ amount: '300.00', method: 'ONLINE', idempotencyKey: 'mri-pay-1' });
    const paymentId = payRes.body.data.id as string;

    // Request partial refund of 100.00
    const reqRefund = await request(app)
      .post(`/api/v1/billing/invoices/${invoiceId}/refunds`)
      .set('Authorization', `Bearer ${recepToken}`)
      .send({ paymentId, amount: '100.00', reason: 'Overcharged test package' });
    expect(reqRefund.status).toBe(201);
    const refundId = reqRefund.body.data.id as string;

    // Receptionist CANNOT approve refunds (ADMIN only)
    const recepApprove = await request(app)
      .post(`/api/v1/billing/refunds/${refundId}/review`)
      .set('Authorization', `Bearer ${recepToken}`)
      .send({ decision: 'APPROVED' });
    expect(recepApprove.status).toBe(403);

    // ADMIN approves & processes refund
    const adminApprove = await request(app)
      .post(`/api/v1/billing/refunds/${refundId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'APPROVED' });
    expect(adminApprove.status).toBe(200);
    expect(adminApprove.body.data.status).toBe('PROCESSED');
    expect(adminApprove.body.data.refundReference).toContain('SIM-RFD-');
    expect(adminApprove.body.data.invoice.status).toBe('PARTIALLY_REFUNDED');

    // Processed refund cannot be modified again
    const doubleReview = await request(app)
      .post(`/api/v1/billing/refunds/${refundId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'REJECTED', rejectedReason: 'Changed mind' });
    expect(doubleReview.status).toBe(400);
  });
});
