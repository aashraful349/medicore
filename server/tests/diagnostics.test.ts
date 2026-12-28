import {
  DiagnosticReportStatus,
  OrderPriority,
  RoleName,
  SampleStatus,
  SampleType,
  TestCategory,
  TestOrderItemStatus,
  TestOrderStatus,
} from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const UUIDS = vi.hoisted(() => ({
  ADMIN_USER: '00000000-0000-4000-8000-000000000001',
  RECEP_USER: '00000000-0000-4000-8000-000000000002',
  DOC_USER: '00000000-0000-4000-8000-000000000003',
  TECH_USER: '00000000-0000-4000-8000-000000000004',
  REVIEWER_USER: '00000000-0000-4000-8000-000000000005',
  PAT1_USER: '00000000-0000-4000-8000-000000000006',
  PAT2_USER: '00000000-0000-4000-8000-000000000007',
  BRANCH_HQ: '11111111-1111-4111-8111-111111111111',
  DOCTOR_1: '44444444-4444-4444-8444-444444444444',
  PATIENT_1: '55555555-5555-4555-8555-555555555555',
  PATIENT_2: '66666666-6666-4666-8666-666666666666',
  TEST_CBC: '77777777-7777-4777-8777-777777777771',
  TEST_LIPID: '77777777-7777-4777-8777-777777777772',
}));

const store = vi.hoisted(() => ({
  seq: 1,
  tests: [] as Array<{
    id: string;
    code: string;
    name: string;
    category: TestCategory;
    description: string | null;
    sampleType: SampleType;
    unitPrice: string;
    turnaroundHours: number;
    referenceRangeText: string | null;
    requiresFasting: boolean;
    isActive: boolean;
  }>,
  orders: [] as Array<{
    id: string;
    orderNumber: string;
    patientId: string;
    branchId: string;
    doctorId: string | null;
    orderedById: string;
    priority: OrderPriority;
    status: TestOrderStatus;
    orderedAt: Date;
  }>,
  orderItems: [] as Array<{
    id: string;
    testOrderId: string;
    diagnosticTestId: string;
    priceAtOrder: string;
    status: TestOrderItemStatus;
    resultValue: string | null;
    resultUnit: string | null;
    referenceRange: string | null;
    abnormalFlag: string | null;
    technicianNotes: string | null;
    performedById: string | null;
    performedAt: Date | null;
  }>,
  samples: [] as Array<{
    id: string;
    sampleCode: string;
    testOrderId: string;
    testOrderItemId: string | null;
    sampleType: SampleType;
    status: SampleStatus;
    collectedById: string;
    collectedAt: Date;
    receivedById: string | null;
    receivedAt: Date | null;
    rejectedById: string | null;
    rejectedAt: Date | null;
    rejectionReason: string | null;
    storageLocation: string | null;
    notes: string | null;
  }>,
  reports: [] as Array<{
    id: string;
    reportNumber: string;
    testOrderId: string;
    version: number;
    isLatest: boolean;
    status: DiagnosticReportStatus;
    summary: string | null;
    findings: string | null;
    interpretation: string | null;
    attachmentUrl: string | null;
    authoredById: string;
    submittedAt: Date | null;
    reviewedById: string | null;
    reviewedAt: Date | null;
    approvedAt: Date | null;
    publishedAt: Date | null;
    reviewComments: string | null;
    rejectedReason: string | null;
    previousReportId: string | null;
    createdAt: Date;
  }>,
  reviews: [] as Array<{
    id: string;
    reportId: string;
    reviewerId: string;
    action: string;
    comments: string | null;
    createdAt: Date;
  }>,
  notifications: [] as Array<Record<string, unknown>>,
  files: new Map<string, Buffer>(),
}));

function nextUuid(): string {
  return `99999999-9999-4999-8999-${String(store.seq++).padStart(12, '0')}`;
}

function enrichOrder(order: (typeof store.orders)[number]) {
  const patUserId = order.patientId === UUIDS.PATIENT_1 ? UUIDS.PAT1_USER : UUIDS.PAT2_USER;
  return {
    ...order,
    patient: {
      id: order.patientId,
      userId: patUserId,
      patientCode: 'MC-P-0001',
      firstName: 'Alice',
      lastName: 'Morgan',
    },
    branch: { id: order.branchId, code: 'MC-HQ', name: 'Downtown Medical Center' },
    doctor: order.doctorId
      ? {
          id: order.doctorId,
          userId: UUIDS.DOC_USER,
          qualification: 'MD',
          user: { firstName: 'Tariq', lastName: 'Rahman' },
        }
      : null,
    items: store.orderItems
      .filter((i) => i.testOrderId === order.id)
      .map((i) => {
        const t = store.tests.find((tst) => tst.id === i.diagnosticTestId)!;
        return {
          ...i,
          diagnosticTest: {
            id: t.id,
            code: t.code,
            name: t.name,
            category: t.category,
            sampleType: t.sampleType,
            turnaroundHours: t.turnaroundHours,
            requiresFasting: t.requiresFasting,
          },
          performedBy: i.performedById ? { id: i.performedById, firstName: 'Nadia', lastName: 'Hossain' } : null,
        };
      }),
    samples: store.samples.filter((s) => s.testOrderId === order.id),
    reports: store.reports
      .filter((r) => r.testOrderId === order.id)
      .map((r) => ({
        id: r.id,
        reportNumber: r.reportNumber,
        version: r.version,
        isLatest: r.isLatest,
        status: r.status,
        publishedAt: r.publishedAt,
      })),
  };
}

function enrichReport(report: (typeof store.reports)[number]) {
  const order = store.orders.find((o) => o.id === report.testOrderId)!;
  const patUserId = order.patientId === UUIDS.PATIENT_1 ? UUIDS.PAT1_USER : UUIDS.PAT2_USER;
  return {
    ...report,
    testOrder: {
      id: order.id,
      orderNumber: order.orderNumber,
      branchId: order.branchId,
      patientId: order.patientId,
      doctorId: order.doctorId,
      patient: {
        id: order.patientId,
        userId: patUserId,
        patientCode: 'MC-P-0001',
        firstName: 'Alice',
        lastName: 'Morgan',
      },
      doctor: order.doctorId
        ? {
            id: order.doctorId,
            userId: UUIDS.DOC_USER,
            user: { firstName: 'Tariq', lastName: 'Rahman' },
          }
        : null,
      branch: { id: order.branchId, code: 'MC-HQ', name: 'Downtown Medical Center' },
      items: store.orderItems
        .filter((i) => i.testOrderId === order.id)
        .map((i) => {
          const t = store.tests.find((tst) => tst.id === i.diagnosticTestId)!;
          return {
            ...i,
            diagnosticTest: { id: t.id, code: t.code, name: t.name, category: t.category },
          };
        }),
    },
    authoredBy: { id: report.authoredById, firstName: 'Nadia', lastName: 'Hossain' },
    reviewedBy: report.reviewedById ? { id: report.reviewedById, firstName: 'Grace', lastName: 'Okafor' } : null,
    reviews: store.reviews
      .filter((rv) => rv.reportId === report.id)
      .map((rv) => ({
        ...rv,
        reviewer: { id: rv.reviewerId, firstName: 'Reviewer', lastName: 'User' },
      })),
  };
}

vi.mock('../src/utils/storage', async () => {
  const actual = await vi.importActual<typeof import('../src/utils/storage')>('../src/utils/storage');
  return {
    ...actual,
    fileStorage: {
      save: vi.fn(async ({ buffer, originalName, mimeType }: { buffer: Buffer; originalName: string; mimeType: string }) => {
        const key = `reports/${nextUuid()}.pdf`;
        store.files.set(key, buffer);
        return { storageKey: key, originalName, mimeType, sizeBytes: buffer.length };
      }),
      read: vi.fn(async (key: string) => {
        const buf = store.files.get(key);
        if (!buf) throw new Error('File not found');
        return buf;
      }),
      delete: vi.fn(async (key: string) => {
        store.files.delete(key);
      }),
      exists: vi.fn(async (key: string) => store.files.has(key)),
    },
  };
});

vi.mock('../src/config/database', () => {
  const prismaMock = {
    userBranchAccess: {
      findUnique: vi.fn(async ({ where }: { where: { userId_branchId: { userId: string; branchId: string } } }) => {
        const { userId, branchId } = where.userId_branchId;
        const staff = [UUIDS.RECEP_USER, UUIDS.DOC_USER, UUIDS.TECH_USER, UUIDS.REVIEWER_USER];
        if (staff.includes(userId) && branchId === UUIDS.BRANCH_HQ) {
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
        if (where.userId === UUIDS.PAT1_USER) return { id: UUIDS.PATIENT_1, userId: UUIDS.PAT1_USER };
        if (where.userId === UUIDS.PAT2_USER) return { id: UUIDS.PATIENT_2, userId: UUIDS.PAT2_USER };
        if (where.id === UUIDS.PATIENT_1) return { id: UUIDS.PATIENT_1, userId: UUIDS.PAT1_USER };
        if (where.id === UUIDS.PATIENT_2) return { id: UUIDS.PATIENT_2, userId: UUIDS.PAT2_USER };
        return null;
      }),
    },
    doctor: {
      findFirst: vi.fn(async ({ where }: { where: { id?: string; userId?: string } }) => {
        if (where.id === UUIDS.DOCTOR_1 || where.userId === UUIDS.DOC_USER) {
          return { id: UUIDS.DOCTOR_1, userId: UUIDS.DOC_USER, isActive: true };
        }
        return null;
      }),
    },
    user: {
      findFirst: vi.fn(async ({ where }: { where: { id?: string } }) => {
        return where.id === UUIDS.TECH_USER ? { id: UUIDS.TECH_USER, firstName: 'Nadia', lastName: 'Hossain' } : null;
      }),
    },
    diagnosticTest: {
      findUnique: vi.fn(async ({ where }: { where: { id?: string; code?: string } }) => {
        return store.tests.find((t) => (where.id && t.id === where.id) || (where.code && t.code === where.code)) ?? null;
      }),
      findMany: vi.fn(async ({ where }: { where?: { id?: { in: string[] }; isActive?: boolean; category?: TestCategory } }) => {
        return store.tests.filter((t) => {
          if (where?.id?.in && !where.id.in.includes(t.id)) return false;
          if (where?.isActive !== undefined && t.isActive !== where.isActive) return false;
          if (where?.category && t.category !== where.category) return false;
          return true;
        });
      }),
      count: vi.fn(async () => store.tests.length),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const test = {
          id: nextUuid(),
          code: data.code as string,
          name: data.name as string,
          category: data.category as TestCategory,
          description: (data.description as string | undefined) ?? null,
          sampleType: data.sampleType as SampleType,
          unitPrice: String(data.unitPrice),
          turnaroundHours: Number(data.turnaroundHours ?? 24),
          referenceRangeText: (data.referenceRangeText as string | undefined) ?? null,
          requiresFasting: Boolean(data.requiresFasting),
          isActive: true,
        };
        store.tests.push(test);
        return test;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const t = store.tests.find((item) => item.id === where.id)!;
        Object.assign(t, data);
        return t;
      }),
    },
    testOrder: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const id = nextUuid();
        const order = {
          id,
          orderNumber: data.orderNumber as string,
          patientId: data.patientId as string,
          branchId: data.branchId as string,
          doctorId: (data.doctorId as string | undefined) ?? null,
          orderedById: data.orderedById as string,
          priority: (data.priority as OrderPriority) ?? OrderPriority.ROUTINE,
          status: TestOrderStatus.ORDERED,
          orderedAt: new Date(),
        };
        store.orders.push(order);
        const itemsData = (data.items as { create: Array<Record<string, unknown>> }).create;
        for (const item of itemsData) {
          store.orderItems.push({
            id: nextUuid(),
            testOrderId: id,
            diagnosticTestId: item.diagnosticTestId as string,
            priceAtOrder: String(item.priceAtOrder),
            status: TestOrderItemStatus.PENDING,
            resultValue: null,
            resultUnit: null,
            referenceRange: (item.referenceRange as string | undefined) ?? null,
            abnormalFlag: null,
            technicianNotes: null,
            performedById: null,
            performedAt: null,
          });
        }
        return enrichOrder(order);
      }),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const o = store.orders.find((item) => item.id === where.id);
        return o ? enrichOrder(o) : null;
      }),
      findMany: vi.fn(async () => store.orders.map(enrichOrder)),
      count: vi.fn(async () => store.orders.length),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const o = store.orders.find((item) => item.id === where.id)!;
        Object.assign(o, data);
        return enrichOrder(o);
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const o = store.orders.find((item) => item.id === where.id);
        if (o) Object.assign(o, data);
        return { count: o ? 1 : 0 };
      }),
    },
    testOrderItem: {
      findFirst: vi.fn(async ({ where }: { where: { id: string; testOrderId: string } }) => {
        const item = store.orderItems.find((i) => i.id === where.id && i.testOrderId === where.testOrderId);
        if (!item) return null;
        const order = store.orders.find((o) => o.id === item.testOrderId)!;
        return { ...item, testOrder: { id: order.id, branchId: order.branchId, status: order.status } };
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const item = store.orderItems.find((i) => i.id === where.id)!;
        Object.assign(item, data);
        const t = store.tests.find((tst) => tst.id === item.diagnosticTestId)!;
        return {
          ...item,
          diagnosticTest: { id: t.id, code: t.code, name: t.name },
          performedBy: item.performedById ? { id: item.performedById, firstName: 'Nadia', lastName: 'Hossain' } : null,
        };
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { id?: string; testOrderId?: string }; data: Record<string, unknown> }) => {
        for (const item of store.orderItems) {
          if ((where.id && item.id === where.id) || (where.testOrderId && item.testOrderId === where.testOrderId)) {
            Object.assign(item, data);
          }
        }
        return { count: 1 };
      }),
    },
    testSample: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const s = {
          id: nextUuid(),
          sampleCode: data.sampleCode as string,
          testOrderId: data.testOrderId as string,
          testOrderItemId: (data.testOrderItemId as string | undefined) ?? null,
          sampleType: data.sampleType as SampleType,
          status: data.status as SampleStatus,
          collectedById: data.collectedById as string,
          collectedAt: new Date(),
          receivedById: null,
          receivedAt: null,
          rejectedById: null,
          rejectedAt: null,
          rejectionReason: null,
          storageLocation: (data.storageLocation as string | undefined) ?? null,
          notes: (data.notes as string | undefined) ?? null,
        };
        store.samples.push(s);
        return s;
      }),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const s = store.samples.find((item) => item.id === where.id);
        if (!s) return null;
        const order = store.orders.find((o) => o.id === s.testOrderId)!;
        return { ...s, testOrder: { id: order.id, branchId: order.branchId, status: order.status } };
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const s = store.samples.find((item) => item.id === where.id)!;
        Object.assign(s, data);
        return s;
      }),
    },
    diagnosticReport: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const r = store.reports.find((item) => item.id === where.id);
        return r ? enrichReport(r) : null;
      }),
      findFirst: vi.fn(async ({ where }: { where: { testOrderId: string; isLatest: boolean } }) => {
        return store.reports.find((r) => r.testOrderId === where.testOrderId && r.isLatest === where.isLatest) ?? null;
      }),
      findMany: vi.fn(async () => store.reports.map(enrichReport)),
      count: vi.fn(async () => store.reports.length),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const r = {
          id: nextUuid(),
          reportNumber: data.reportNumber as string,
          testOrderId: data.testOrderId as string,
          version: Number(data.version ?? 1),
          isLatest: Boolean(data.isLatest ?? true),
          status: (data.status as DiagnosticReportStatus) ?? DiagnosticReportStatus.DRAFT,
          summary: (data.summary as string | undefined) ?? null,
          findings: (data.findings as string | undefined) ?? null,
          interpretation: (data.interpretation as string | undefined) ?? null,
          attachmentUrl: null,
          authoredById: data.authoredById as string,
          submittedAt: null,
          reviewedById: null,
          reviewedAt: null,
          approvedAt: null,
          publishedAt: null,
          reviewComments: null,
          rejectedReason: null,
          previousReportId: (data.previousReportId as string | undefined) ?? null,
          createdAt: new Date(),
        };
        store.reports.push(r);
        return enrichReport(r);
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const r = store.reports.find((item) => item.id === where.id)!;
        Object.assign(r, data);
        return enrichReport(r);
      }),
    },
    diagnosticReportReview: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const rv = {
          id: nextUuid(),
          reportId: data.reportId as string,
          reviewerId: data.reviewerId as string,
          action: data.action as string,
          comments: (data.comments as string | undefined) ?? null,
          createdAt: new Date(),
        };
        store.reviews.push(rv);
        return rv;
      }),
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

describe('Diagnostic Tests & Laboratory Reports (/api/v1/diagnostics)', () => {
  const adminToken = signAccessToken({ sub: UUIDS.ADMIN_USER, role: RoleName.ADMIN });
  const recepToken = signAccessToken({ sub: UUIDS.RECEP_USER, role: RoleName.RECEPTIONIST });
  const docToken = signAccessToken({ sub: UUIDS.DOC_USER, role: RoleName.DOCTOR });
  const techToken = signAccessToken({ sub: UUIDS.TECH_USER, role: RoleName.LAB_TECHNICIAN });
  const reviewerToken = signAccessToken({ sub: UUIDS.REVIEWER_USER, role: RoleName.LAB_REVIEWER });
  const pat1Token = signAccessToken({ sub: UUIDS.PAT1_USER, role: RoleName.PATIENT });
  const pat2Token = signAccessToken({ sub: UUIDS.PAT2_USER, role: RoleName.PATIENT });

  beforeEach(() => {
    store.seq = 1;
    store.orders = [];
    store.orderItems = [];
    store.samples = [];
    store.reports = [];
    store.reviews = [];
    store.notifications = [];
    store.files.clear();

    store.tests = [
      {
        id: UUIDS.TEST_CBC,
        code: 'CBC',
        name: 'Complete Blood Count',
        category: TestCategory.HEMATOLOGY,
        description: 'Standard blood panel',
        sampleType: SampleType.BLOOD,
        unitPrice: '35.00',
        turnaroundHours: 6,
        referenceRangeText: 'WBC 4.5-11.0',
        requiresFasting: false,
        isActive: true,
      },
      {
        id: UUIDS.TEST_LIPID,
        code: 'LIPID',
        name: 'Lipid Profile',
        category: TestCategory.BIOCHEMISTRY,
        description: 'Cholesterol panel',
        sampleType: SampleType.BLOOD,
        unitPrice: '55.00',
        turnaroundHours: 12,
        referenceRangeText: 'Total <200 mg/dL',
        requiresFasting: true,
        isActive: true,
      },
    ];
  });

  it('allows ADMIN to manage test catalog and all users to search active tests', async () => {
    const denied = await request(app)
      .post('/api/v1/diagnostics/tests')
      .set('Authorization', `Bearer ${techToken}`)
      .send({
        code: 'TSH',
        name: 'Thyroid Stimulating Hormone',
        category: 'IMMUNOLOGY',
        sampleType: 'BLOOD',
        unitPrice: '50.00',
        turnaroundHours: 18,
      });
    expect(denied.status).toBe(403);

    const created = await request(app)
      .post('/api/v1/diagnostics/tests')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'TSH',
        name: 'Thyroid Stimulating Hormone',
        category: 'IMMUNOLOGY',
        sampleType: 'BLOOD',
        unitPrice: '50.00',
        turnaroundHours: 18,
      });
    expect(created.status).toBe(201);

    const listRes = await request(app)
      .get('/api/v1/diagnostics/tests?category=HEMATOLOGY')
      .set('Authorization', `Bearer ${pat1Token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].code).toBe('CBC');
  });

  it('executes full workflow: Order -> Sample -> Processing -> Result -> Submit -> Review -> Publish -> Attachment', async () => {
    // 1. Receptionist creates multi-test order
    const orderRes = await request(app)
      .post('/api/v1/diagnostics/orders')
      .set('Authorization', `Bearer ${recepToken}`)
      .send({
        patientId: UUIDS.PATIENT_1,
        branchId: UUIDS.BRANCH_HQ,
        doctorId: UUIDS.DOCTOR_1,
        priority: 'URGENT',
        diagnosticTestIds: [UUIDS.TEST_CBC, UUIDS.TEST_LIPID],
      });
    expect(orderRes.status).toBe(201);
    expect(orderRes.body.data.status).toBe('ORDERED');
    expect(orderRes.body.data.items).toHaveLength(2);
    const orderId = orderRes.body.data.id as string;
    const item1Id = orderRes.body.data.items[0].id as string;

    // 2. Assign lab technician
    const assignRes = await request(app)
      .patch(`/api/v1/diagnostics/orders/${orderId}/items/${item1Id}/assign-technician`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({ technicianUserId: UUIDS.TECH_USER });
    expect(assignRes.status).toBe(200);

    // 3. Collect sample -> Sample COLLECTED, Order SAMPLE_COLLECTED
    const sampleRes = await request(app)
      .post(`/api/v1/diagnostics/orders/${orderId}/samples`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({ sampleType: 'BLOOD', storageLocation: 'RACK-A1' });
    expect(sampleRes.status).toBe(201);
    expect(sampleRes.body.data.status).toBe('COLLECTED');
    const sampleId = sampleRes.body.data.id as string;

    // 4. Move sample to PROCESSING (maps to IN_TESTING)
    const procRes = await request(app)
      .patch(`/api/v1/diagnostics/samples/${sampleId}/status`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({ status: 'PROCESSING' });
    expect(procRes.status).toBe(200);
    expect(procRes.body.data.status).toBe('IN_TESTING');

    // 5. Enter test result
    const resultRes = await request(app)
      .patch(`/api/v1/diagnostics/orders/${orderId}/items/${item1Id}/result`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({
        resultValue: 'WBC 6.5, Hgb 14.0',
        resultUnit: 'panel',
        abnormalFlag: 'NORMAL',
      });
    expect(resultRes.status).toBe(200);
    expect(resultRes.body.data.status).toBe('AWAITING_REVIEW');

    // 6. Create draft report & attach valid PDF
    const reportRes = await request(app)
      .post('/api/v1/diagnostics/reports')
      .set('Authorization', `Bearer ${techToken}`)
      .send({
        testOrderId: orderId,
        summary: 'Normal hematology and lipid findings.',
        findings: 'All values within reference ranges.',
      });
    expect(reportRes.status).toBe(201);
    const reportId = reportRes.body.data.id as string;

    // Reject invalid file signature
    const badFileRes = await request(app)
      .post(`/api/v1/diagnostics/reports/${reportId}/attachment`)
      .set('Authorization', `Bearer ${techToken}`)
      .attach('file', Buffer.from('not-a-pdf'), { filename: 'fake.pdf', contentType: 'application/pdf' });
    expect(badFileRes.status).toBe(400);

    // Accept valid PDF header
    const goodFileRes = await request(app)
      .post(`/api/v1/diagnostics/reports/${reportId}/attachment`)
      .set('Authorization', `Bearer ${techToken}`)
      .attach('file', Buffer.from('%PDF-1.4\n%ValidPDF'), { filename: 'report.pdf', contentType: 'application/pdf' });
    expect(goodFileRes.status).toBe(200);
    expect(goodFileRes.body.data.attachmentUrl).toContain('reports/');

    // 7. Submit report for review
    const submitRes = await request(app)
      .post(`/api/v1/diagnostics/reports/${reportId}/submit`)
      .set('Authorization', `Bearer ${techToken}`);
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.status).toBe('SUBMITTED_FOR_REVIEW');

    // Patient CANNOT view unpublished report
    const prePublishPat = await request(app)
      .get(`/api/v1/diagnostics/reports/${reportId}`)
      .set('Authorization', `Bearer ${pat1Token}`);
    expect(prePublishPat.status).toBe(403);

    // Technician CANNOT approve their own report
    const selfApprove = await request(app)
      .post(`/api/v1/diagnostics/reports/${reportId}/review`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({ decision: 'APPROVED', reviewComments: 'Self approval attempt' });
    expect(selfApprove.status).toBe(403);

    // Reviewer approves report
    const approveRes = await request(app)
      .post(`/api/v1/diagnostics/reports/${reportId}/review`)
      .set('Authorization', `Bearer ${reviewerToken}`)
      .send({ decision: 'APPROVED', reviewComments: 'Verified and approved.' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('APPROVED');

    // 8. Publish report
    const publishRes = await request(app)
      .post(`/api/v1/diagnostics/reports/${reportId}/publish`)
      .set('Authorization', `Bearer ${reviewerToken}`);
    expect(publishRes.status).toBe(200);
    expect(publishRes.body.data.publishedAt).toBeTruthy();
    expect(store.notifications).toHaveLength(1);

    // Owning patient CAN now view report and download attachment
    const patView = await request(app)
      .get(`/api/v1/diagnostics/reports/${reportId}`)
      .set('Authorization', `Bearer ${pat1Token}`);
    expect(patView.status).toBe(200);

    const patDownload = await request(app)
      .get(`/api/v1/diagnostics/reports/${reportId}/attachment`)
      .set('Authorization', `Bearer ${pat1Token}`);
    expect(patDownload.status).toBe(200);
    expect(patDownload.headers['content-type']).toContain('application/pdf');

    // Other patient CANNOT view or download
    const otherPatView = await request(app)
      .get(`/api/v1/diagnostics/reports/${reportId}`)
      .set('Authorization', `Bearer ${pat2Token}`);
    expect(otherPatView.status).toBe(403);

    // Authorized doctor CAN view
    const docView = await request(app)
      .get(`/api/v1/diagnostics/reports/${reportId}`)
      .set('Authorization', `Bearer ${docToken}`);
    expect(docView.status).toBe(200);

    // Receptionist CANNOT access medical report details
    const recepView = await request(app)
      .get(`/api/v1/diagnostics/reports/${reportId}`)
      .set('Authorization', `Bearer ${recepToken}`);
    expect(recepView.status).toBe(403);
  });
});
