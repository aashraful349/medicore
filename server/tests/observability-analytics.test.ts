import {
  AuditAction,
  NotificationChannel,
  NotificationType,
  Prisma,
  RoleName,
} from '@prisma/client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const UUIDS = vi.hoisted(() => ({
  ADMIN_USER: '00000000-0000-4000-8000-000000000001',
  RECEP_USER: '00000000-0000-4000-8000-000000000002',
  PAT1_USER: '00000000-0000-4000-8000-000000000006',
  PAT2_USER: '00000000-0000-4000-8000-000000000007',
  BRANCH_HQ: '11111111-1111-4111-8111-111111111111',
  BRANCH_NORTH: '22222222-2222-4222-8222-222222222222',
  DOCTOR_1: '44444444-4444-4444-8444-444444444444',
  TEST_CBC: '77777777-7777-4777-8777-777777777771',
}));

const store = vi.hoisted(() => ({
  seq: 1,
  notifications: [] as Array<{
    id: string;
    userId: string;
    branchId: string | null;
    type: NotificationType;
    channel: NotificationChannel;
    title: string;
    message: string;
    entityType: string | null;
    entityId: string | null;
    metadata: unknown;
    isRead: boolean;
    readAt: Date | null;
    sentAt: Date | null;
    createdAt: Date;
  }>,
  auditLogs: [] as Array<{
    id: string;
    actorId: string | null;
    branchId: string | null;
    action: AuditAction;
    entityType: string;
    entityId: string | null;
    description: string | null;
    oldValues: unknown;
    newValues: unknown;
    createdAt: Date;
  }>,
}));

function nextUuid(): string {
  return `99999999-9999-4999-8999-${String(store.seq++).padStart(12, '0')}`;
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
    notification: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const n = {
          id: nextUuid(),
          userId: data.userId as string,
          branchId: (data.branchId as string | undefined) ?? null,
          type: data.type as NotificationType,
          channel: (data.channel as NotificationChannel) ?? NotificationChannel.IN_APP,
          title: data.title as string,
          message: data.message as string,
          entityType: (data.entityType as string | undefined) ?? null,
          entityId: (data.entityId as string | undefined) ?? null,
          metadata: data.metadata ?? null,
          isRead: false,
          readAt: null,
          sentAt: (data.sentAt as Date | undefined) ?? new Date(),
          createdAt: new Date(),
        };
        store.notifications.push(n);
        return n;
      }),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return store.notifications.find((n) => n.id === where.id) ?? null;
      }),
      findMany: vi.fn(async ({ where }: { where: { userId: string; isRead?: boolean } }) => {
        return store.notifications.filter(
          (n) => n.userId === where.userId && (where.isRead === undefined || n.isRead === where.isRead),
        );
      }),
      count: vi.fn(async ({ where }: { where: { userId: string; isRead?: boolean } }) => {
        return store.notifications.filter(
          (n) => n.userId === where.userId && (where.isRead === undefined || n.isRead === where.isRead),
        ).length;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const n = store.notifications.find((item) => item.id === where.id)!;
        Object.assign(n, data);
        return n;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { userId: string; isRead?: boolean }; data: Record<string, unknown> }) => {
        let count = 0;
        for (const n of store.notifications) {
          if (n.userId === where.userId && (where.isRead === undefined || n.isRead === where.isRead)) {
            Object.assign(n, data);
            count += 1;
          }
        }
        return { count };
      }),
    },
    appointment: {
      findMany: vi.fn(async () => [
        {
          id: 'appt-1',
          appointmentNumber: 'APT-2026-0099',
          branchId: UUIDS.BRANCH_HQ,
          scheduledStartAt: new Date('2026-12-29T10:00:00.000Z'),
          patient: {
            id: 'pat-1',
            userId: UUIDS.PAT1_USER,
            firstName: 'Alice',
            lastName: 'Morgan',
            email: 'alice@example.com',
          },
          branch: { id: UUIDS.BRANCH_HQ, name: 'Downtown Medical Center' },
          doctor: { user: { firstName: 'Tariq', lastName: 'Rahman' } },
        },
      ]),
      count: vi.fn(async () => 12),
      groupBy: vi.fn(async ({ by }: { by: string[] }) => {
        if (by.includes('doctorId')) {
          return [{ doctorId: UUIDS.DOCTOR_1, status: 'COMPLETED', _count: { _all: 8 } }];
        }
        if (by.includes('branchId')) {
          return [{ branchId: UUIDS.BRANCH_HQ, _count: { _all: 12 } }];
        }
        return [{ status: 'COMPLETED', _count: { _all: 8 } }];
      }),
    },
    auditLog: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return store.auditLogs.find((l) => l.id === where.id) ?? null;
      }),
      findMany: vi.fn(async () => store.auditLogs),
      count: vi.fn(async () => store.auditLogs.length),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const log = {
          id: nextUuid(),
          actorId: (data.actorId as string | undefined) ?? null,
          branchId: (data.branchId as string | undefined) ?? null,
          action: data.action as AuditAction,
          entityType: data.entityType as string,
          entityId: (data.entityId as string | undefined) ?? null,
          description: (data.description as string | undefined) ?? null,
          oldValues: data.oldValues ?? null,
          newValues: data.newValues ?? null,
          createdAt: new Date(),
        };
        store.auditLogs.push(log);
        return log;
      }),
    },
    patient: {
      count: vi.fn(async () => 25),
    },
    invoice: {
      aggregate: vi.fn(async () => ({
        _sum: {
          subtotal: new Prisma.Decimal('1500.00'),
          discountAmount: new Prisma.Decimal('100.00'),
          taxAmount: new Prisma.Decimal('0.00'),
          totalAmount: new Prisma.Decimal('1400.00'),
          paidAmount: new Prisma.Decimal('1100.00'),
          refundedAmount: new Prisma.Decimal('50.00'),
          balanceDue: new Prisma.Decimal('300.00'),
        },
        _count: { _all: 10 },
      })),
      groupBy: vi.fn(async () => [
        {
          branchId: UUIDS.BRANCH_HQ,
          _sum: {
            totalAmount: new Prisma.Decimal('1400.00'),
            paidAmount: new Prisma.Decimal('1100.00'),
            balanceDue: new Prisma.Decimal('300.00'),
          },
          _count: { _all: 10 },
        },
      ]),
    },
    payment: {
      aggregate: vi.fn(async () => ({
        _sum: { amount: new Prisma.Decimal('1100.00') },
        _count: { _all: 12 },
      })),
      groupBy: vi.fn(async () => [
        { method: 'CASH', _count: { _all: 5 }, _sum: { amount: new Prisma.Decimal('500.00') } },
        { method: 'ONLINE', _count: { _all: 7 }, _sum: { amount: new Prisma.Decimal('600.00') } },
      ]),
    },
    refund: {
      aggregate: vi.fn(async () => ({
        _sum: { amount: new Prisma.Decimal('50.00') },
        _count: { _all: 1 },
      })),
    },
    testOrder: {
      count: vi.fn(async () => 18),
      groupBy: vi.fn(async ({ by }: { by: string[] }) => {
        if (by.includes('branchId')) {
          return [{ branchId: UUIDS.BRANCH_HQ, _count: { _all: 18 } }];
        }
        return [{ status: 'COMPLETED', _count: { _all: 15 } }];
      }),
    },
    testOrderItem: {
      groupBy: vi.fn(async () => [
        {
          diagnosticTestId: UUIDS.TEST_CBC,
          _count: { _all: 14 },
          _sum: { priceAtOrder: new Prisma.Decimal('490.00') },
        },
      ]),
    },
    diagnosticTest: {
      findMany: vi.fn(async () => [
        { id: UUIDS.TEST_CBC, code: 'CBC', name: 'Complete Blood Count', category: 'HEMATOLOGY' },
      ]),
    },
    diagnosticReport: {
      groupBy: vi.fn(async () => [{ status: 'APPROVED', _count: { _all: 14 } }]),
    },
    doctor: {
      findMany: vi.fn(async () => [
        { id: UUIDS.DOCTOR_1, qualification: 'MD, FACC', user: { firstName: 'Tariq', lastName: 'Rahman' } },
      ]),
    },
    branch: {
      findMany: vi.fn(async () => [
        { id: UUIDS.BRANCH_HQ, code: 'MC-HQ', name: 'Downtown Medical Center', city: 'Boston' },
      ]),
    },
    $queryRaw: vi.fn(async () => [
      {
        period: '2026-12-29',
        total: BigInt(6),
        completed: BigInt(4),
        cancelled: BigInt(1),
        no_show: BigInt(1),
      },
    ]),
  };

  return {
    prisma: prismaMock,
    checkDatabaseConnection: vi.fn(async () => true),
  };
});

import { app } from '../src/app';
import * as socketConfig from '../src/config/socket';
import { sanitizeAuditValues } from '../src/modules/audit-logs/audit-logs.service';
import { signAccessToken } from '../src/utils/jwt';

describe('Notifications, Audit Logs & Analytics', () => {
  const adminToken = signAccessToken({ sub: UUIDS.ADMIN_USER, role: RoleName.ADMIN });
  const recepToken = signAccessToken({ sub: UUIDS.RECEP_USER, role: RoleName.RECEPTIONIST });
  const pat1Token = signAccessToken({ sub: UUIDS.PAT1_USER, role: RoleName.PATIENT });
  const pat2Token = signAccessToken({ sub: UUIDS.PAT2_USER, role: RoleName.PATIENT });

  beforeEach(() => {
    store.seq = 1;
    store.notifications = [];
    store.auditLogs = [
      {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        actorId: UUIDS.ADMIN_USER,
        branchId: UUIDS.BRANCH_HQ,
        action: AuditAction.CREATE,
        entityType: 'Branch',
        entityId: UUIDS.BRANCH_HQ,
        description: 'Created branch MC-HQ',
        oldValues: null,
        newValues: { code: 'MC-HQ' },
        createdAt: new Date(),
      },
    ];
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Notifications (/api/v1/notifications)', () => {
    it('triggers appointment reminders, persists to DB, emits Socket.IO post-commit, and manages read state', async () => {
      const emitSpy = vi.spyOn(socketConfig, 'emitUserNotification');

      const reminderRes = await request(app)
        .post('/api/v1/notifications/reminders')
        .set('Authorization', `Bearer ${recepToken}`)
        .send({ branchId: UUIDS.BRANCH_HQ, hoursAhead: 24 });

      expect(reminderRes.status).toBe(200);
      expect(reminderRes.body.data.remindersSent).toBe(1);
      expect(store.notifications).toHaveLength(1);
      expect(emitSpy).toHaveBeenCalledTimes(1);
      expect(emitSpy).toHaveBeenCalledWith(
        UUIDS.PAT1_USER,
        expect.objectContaining({ type: 'APPOINTMENT_REMINDER' }),
      );

      // Patient 1 lists notifications
      const listRes = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${pat1Token}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data).toHaveLength(1);
      expect(listRes.body.meta.unreadCount).toBe(1);

      const notifId = listRes.body.data[0].id as string;

      // Patient 2 cannot mark Patient 1's notification as read
      const forbiddenRead = await request(app)
        .patch(`/api/v1/notifications/${notifId}/read`)
        .set('Authorization', `Bearer ${pat2Token}`);
      expect(forbiddenRead.status).toBe(403);

      // Patient 1 marks notification read
      const markRead = await request(app)
        .patch(`/api/v1/notifications/${notifId}/read`)
        .set('Authorization', `Bearer ${pat1Token}`);
      expect(markRead.status).toBe(200);
      expect(markRead.body.data.isRead).toBe(true);

      // Mark all read
      const markAll = await request(app)
        .patch('/api/v1/notifications/read-all')
        .set('Authorization', `Bearer ${pat1Token}`);
      expect(markAll.status).toBe(200);
      expect(markAll.body.data.updatedCount).toBe(0);
    });
  });

  describe('Audit Logs (/api/v1/audit-logs)', () => {
    it('restricts audit log viewing to ADMIN and redacts sensitive fields', async () => {
      const denied = await request(app)
        .get('/api/v1/audit-logs')
        .set('Authorization', `Bearer ${recepToken}`);
      expect(denied.status).toBe(403);

      const allowed = await request(app)
        .get('/api/v1/audit-logs')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(allowed.status).toBe(200);
      expect(allowed.body.data).toHaveLength(1);

      const sanitized = sanitizeAuditValues({
        email: 'user@medicore.local',
        passwordHash: 'secret-hash',
        refreshToken: 'rt-secret',
        diagnosis: 'Sensitive medical text',
      });
      expect(sanitized?.['email']).toBe('user@medicore.local');
      expect(sanitized?.['passwordHash']).toBe('[REDACTED]');
      expect(sanitized?.['refreshToken']).toBe('[REDACTED]');
      expect(sanitized?.['diagnosis']).toBe('[REDACTED]');
    });
  });

  describe('Analytics (/api/v1/analytics)', () => {
    it('returns aggregated overview, trends, revenue, diagnostics, doctor, and branch metrics', async () => {
      const overview = await request(app)
        .get('/api/v1/analytics/overview')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(overview.status).toBe(200);
      expect(overview.body.data.totalPatients).toBe(25);
      expect(overview.body.data.totalAppointments).toBe(12);
      expect(overview.body.data.financials.totalBilled).toBe('1400.00');

      const daily = await request(app)
        .get('/api/v1/analytics/appointments/daily')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(daily.status).toBe(200);
      expect(daily.body.data[0].total).toBe(6);

      const monthly = await request(app)
        .get('/api/v1/analytics/appointments/monthly')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(monthly.status).toBe(200);

      const revenue = await request(app)
        .get('/api/v1/analytics/revenue')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(revenue.status).toBe(200);
      expect(revenue.body.data.outstandingBalanceTotal).toBe('300.00');
      expect(revenue.body.data.collectionsByMethod).toHaveLength(2);

      const diagnostics = await request(app)
        .get('/api/v1/analytics/diagnostics')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(diagnostics.status).toBe(200);
      expect(diagnostics.body.data.topTests[0].code).toBe('CBC');

      const doctors = await request(app)
        .get('/api/v1/analytics/doctors')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(doctors.status).toBe(200);
      expect(doctors.body.data[0].completed).toBe(8);

      const branches = await request(app)
        .get('/api/v1/analytics/branches')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(branches.status).toBe(200);
      expect(branches.body.data[0].branchCode).toBe('MC-HQ');
    });

    it('enforces role and branch restrictions on analytics endpoints', async () => {
      const patientDenied = await request(app)
        .get('/api/v1/analytics/overview')
        .set('Authorization', `Bearer ${pat1Token}`);
      expect(patientDenied.status).toBe(403);

      const unassignedBranch = await request(app)
        .get(`/api/v1/analytics/revenue?branchId=${UUIDS.BRANCH_NORTH}`)
        .set('Authorization', `Bearer ${recepToken}`);
      expect(unassignedBranch.status).toBe(403);
    });
  });
});
