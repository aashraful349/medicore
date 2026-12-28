import { createServer } from 'node:http';
import {
  AppointmentStatus,
  QueuePriority,
  QueueStatus,
  QueueType,
  RoleName,
} from '@prisma/client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const UUIDS = vi.hoisted(() => ({
  ADMIN_USER: '00000000-0000-4000-8000-000000000001',
  RECEP_USER: '00000000-0000-4000-8000-000000000002',
  DOC_USER: '00000000-0000-4000-8000-000000000003',
  PAT1_USER: '00000000-0000-4000-8000-000000000004',
  PAT2_USER: '00000000-0000-4000-8000-000000000005',
  BRANCH_HQ: '11111111-1111-4111-8111-111111111111',
  BRANCH_NORTH: '22222222-2222-4222-8222-222222222222',
  DOCTOR_1: '44444444-4444-4444-8444-444444444444',
  PATIENT_1: '55555555-5555-4555-8555-555555555555',
  PATIENT_2: '66666666-6666-4666-8666-666666666666',
  PATIENT_3: '77777777-7777-4777-8777-777777777777',
  APPT_1: '88888888-8888-4888-8888-888888888888',
}));

const store = vi.hoisted(() => ({
  seq: 1,
  counters: new Map<string, number>(),
  entries: [] as Array<{
    id: string;
    branchId: string;
    queueDate: Date;
    scopeKey: string;
    serialNumber: number;
    tokenCode: string;
    queueType: QueueType;
    priority: QueuePriority;
    status: QueueStatus;
    patientId: string;
    doctorId: string | null;
    appointmentId: string | null;
    testOrderId: string | null;
    roomNumber: string | null;
    calledAt: Date | null;
    startedAt: Date | null;
    completedAt: Date | null;
    skippedAt: Date | null;
    notes: string | null;
    createdAt: Date;
    updatedAt: Date;
  }>,
  appointments: [] as Array<{
    id: string;
    patientId: string;
    doctorId: string;
    branchId: string;
    status: AppointmentStatus;
  }>,
}));

function enrichEntry(e: (typeof store.entries)[number]) {
  const userMap: Record<string, { firstName: string; lastName: string; userId: string }> = {
    [UUIDS.PATIENT_1]: { firstName: 'Alice', lastName: 'Morgan', userId: UUIDS.PAT1_USER },
    [UUIDS.PATIENT_2]: { firstName: 'Bob', lastName: 'Smith', userId: UUIDS.PAT2_USER },
    [UUIDS.PATIENT_3]: { firstName: 'Clara', lastName: 'Oswald', userId: '' },
  };
  const pat = userMap[e.patientId] ?? { firstName: 'Guest', lastName: 'Patient', userId: '' };

  return {
    ...e,
    branch: { id: e.branchId, code: 'MC-HQ', name: 'Downtown Medical Center', timezone: 'UTC' },
    patient: {
      id: e.patientId,
      userId: pat.userId || null,
      patientCode: `MC-P-${e.patientId.slice(-4)}`,
      firstName: pat.firstName,
      lastName: pat.lastName,
    },
    doctor: e.doctorId
      ? {
          id: e.doctorId,
          userId: UUIDS.DOC_USER,
          qualification: 'MD, FACC',
          user: { firstName: 'Tariq', lastName: 'Rahman' },
        }
      : null,
  };
}

vi.mock('../src/config/database', () => {
  const prismaMock = {
    branch: {
      findFirst: vi.fn(async ({ where }: { where: { id?: string } }) => {
        if (where.id === UUIDS.BRANCH_HQ || where.id === UUIDS.BRANCH_NORTH) {
          return { id: where.id, code: 'MC-HQ', name: 'Downtown Medical Center', timezone: 'UTC', isActive: true };
        }
        return null;
      }),
    },
    patient: {
      findFirst: vi.fn(async ({ where }: { where: { id?: string; userId?: string } }) => {
        const valid = [UUIDS.PATIENT_1, UUIDS.PATIENT_2, UUIDS.PATIENT_3];
        if (where.id && valid.includes(where.id)) {
          const userId =
            where.id === UUIDS.PATIENT_1
              ? UUIDS.PAT1_USER
              : where.id === UUIDS.PATIENT_2
                ? UUIDS.PAT2_USER
                : null;
          if (where.userId && where.userId !== userId) return null;
          return { id: where.id, userId, isActive: true, deletedAt: null };
        }
        return null;
      }),
    },
    doctor: {
      findFirst: vi.fn(async ({ where }: { where: { id?: string } }) => {
        return where.id === UUIDS.DOCTOR_1
          ? { id: UUIDS.DOCTOR_1, userId: UUIDS.DOC_USER, isActive: true }
          : null;
      }),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return where.id === UUIDS.DOCTOR_1
          ? { id: UUIDS.DOCTOR_1, userId: UUIDS.DOC_USER, isActive: true }
          : null;
      }),
    },
    doctorBranch: {
      findUnique: vi.fn(async ({ where }: { where: { doctorId_branchId: { doctorId: string; branchId: string } } }) => {
        if (where.doctorId_branchId.doctorId === UUIDS.DOCTOR_1 && where.doctorId_branchId.branchId === UUIDS.BRANCH_HQ) {
          return { isActive: true, roomNumber: '301' };
        }
        return null;
      }),
    },
    userBranchAccess: {
      findUnique: vi.fn(async ({ where }: { where: { userId_branchId: { userId: string; branchId: string } } }) => {
        const { userId, branchId } = where.userId_branchId;
        if ((userId === UUIDS.RECEP_USER || userId === UUIDS.DOC_USER) && branchId === UUIDS.BRANCH_HQ) {
          return { revokedAt: null, branch: { isActive: true } };
        }
        return null;
      }),
    },
    appointment: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const appt = store.appointments.find((a) => a.id === where.id);
        if (!appt) return null;
        const linked = store.entries.find((e) => e.appointmentId === appt.id);
        return { ...appt, queueEntry: linked ? { id: linked.id } : null };
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { id: string }; data: { status: AppointmentStatus } }) => {
        const appt = store.appointments.find((a) => a.id === where.id);
        if (appt) appt.status = data.status;
        return { count: appt ? 1 : 0 };
      }),
    },
    testOrder: {
      findUnique: vi.fn(async () => null),
    },
    queueEntry: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const e = store.entries.find((item) => item.id === where.id);
        return e ? enrichEntry(e) : null;
      }),
      findFirst: vi.fn(async ({ where }: { where: { branchId?: string; scopeKey?: string; patientId?: string; status?: { in: QueueStatus[] } } }) => {
        const e = store.entries.find(
          (item) =>
            (!where.branchId || item.branchId === where.branchId) &&
            (!where.scopeKey || item.scopeKey === where.scopeKey) &&
            (!where.patientId || item.patientId === where.patientId) &&
            (!where.status?.in || where.status.in.includes(item.status)),
        );
        return e ? { id: e.id, tokenCode: e.tokenCode } : null;
      }),
      findMany: vi.fn(async ({ where }: { where: { branchId?: string; queueType?: QueueType; doctorId?: string; patientId?: string; scopeKey?: string; status?: QueueStatus | { in: QueueStatus[] } } }) => {
        return store.entries
          .filter((item) => {
            if (where.branchId && item.branchId !== where.branchId) return false;
            if (where.queueType && item.queueType !== where.queueType) return false;
            if (where.doctorId && item.doctorId !== where.doctorId) return false;
            if (where.patientId && item.patientId !== where.patientId) return false;
            if (where.scopeKey && item.scopeKey !== where.scopeKey) return false;
            if (typeof where.status === 'string' && item.status !== where.status) return false;
            if (typeof where.status === 'object' && where.status?.in && !where.status.in.includes(item.status)) {
              return false;
            }
            return true;
          })
          .sort((a, b) => a.serialNumber - b.serialNumber)
          .map(enrichEntry);
      }),
      count: vi.fn(async ({ where }: { where: { branchId?: string; status?: QueueStatus } }) => {
        return store.entries.filter(
          (item) =>
            (!where.branchId || item.branchId === where.branchId) &&
            (!where.status || item.status === where.status),
        ).length;
      }),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const now = new Date();
        const entry = {
          id: `99999999-9999-4999-8999-${String(store.seq++).padStart(12, '0')}`,
          branchId: data.branchId as string,
          queueDate: data.queueDate as Date,
          scopeKey: data.scopeKey as string,
          serialNumber: data.serialNumber as number,
          tokenCode: data.tokenCode as string,
          queueType: data.queueType as QueueType,
          priority: (data.priority as QueuePriority) ?? QueuePriority.NORMAL,
          status: (data.status as QueueStatus) ?? QueueStatus.WAITING,
          patientId: data.patientId as string,
          doctorId: (data.doctorId as string | undefined) ?? null,
          appointmentId: (data.appointmentId as string | undefined) ?? null,
          testOrderId: (data.testOrderId as string | undefined) ?? null,
          roomNumber: (data.roomNumber as string | undefined) ?? null,
          calledAt: null,
          startedAt: null,
          completedAt: null,
          skippedAt: null,
          notes: (data.notes as string | undefined) ?? null,
          createdAt: now,
          updatedAt: now,
        };
        store.entries.push(entry);
        return enrichEntry(entry);
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const entry = store.entries.find((item) => item.id === where.id)!;
        Object.assign(entry, data, { updatedAt: new Date() });
        return enrichEntry(entry);
      }),
    },
    auditLog: {
      create: vi.fn(async () => ({})),
    },
    $queryRaw: vi.fn(async (_strings: TemplateStringsArray, ...values: unknown[]) => {
      const key = `${values[0]}:${values[1]}:${values[2]}`;
      const next = (store.counters.get(key) ?? 0) + 1;
      store.counters.set(key, next);
      return [{ current_serial: next }];
    }),
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(prismaMock)),
  };

  return {
    prisma: prismaMock,
    checkDatabaseConnection: vi.fn(async () => true),
  };
});

import { app } from '../src/app';
import * as socketConfig from '../src/config/socket';
import { signAccessToken } from '../src/utils/jwt';

describe('Real-time Queue Management (/api/v1/queues & Socket.IO)', () => {
  const recepToken = signAccessToken({ sub: UUIDS.RECEP_USER, role: RoleName.RECEPTIONIST });
  const docToken = signAccessToken({ sub: UUIDS.DOC_USER, role: RoleName.DOCTOR });
  const pat1Token = signAccessToken({ sub: UUIDS.PAT1_USER, role: RoleName.PATIENT });
  const pat2Token = signAccessToken({ sub: UUIDS.PAT2_USER, role: RoleName.PATIENT });

  beforeEach(() => {
    store.seq = 1;
    store.counters.clear();
    store.entries = [];
    store.appointments = [
      {
        id: UUIDS.APPT_1,
        patientId: UUIDS.PATIENT_1,
        doctorId: UUIDS.DOCTOR_1,
        branchId: UUIDS.BRANCH_HQ,
        status: AppointmentStatus.CONFIRMED,
      },
    ];
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('creates concurrent queue entries with unique atomic serials and emits post-commit events', async () => {
    const emitSpy = vi.spyOn(socketConfig, 'emitQueueLifecycleEvent');

    const [r1, r2, r3] = await Promise.all([
      request(app)
        .post('/api/v1/queues')
        .set('Authorization', `Bearer ${recepToken}`)
        .send({
          branchId: UUIDS.BRANCH_HQ,
          patientId: UUIDS.PATIENT_1,
          doctorId: UUIDS.DOCTOR_1,
          queueType: 'CONSULTATION',
          priority: 'NORMAL',
          appointmentId: UUIDS.APPT_1,
        }),
      request(app)
        .post('/api/v1/queues')
        .set('Authorization', `Bearer ${recepToken}`)
        .send({
          branchId: UUIDS.BRANCH_HQ,
          patientId: UUIDS.PATIENT_2,
          doctorId: UUIDS.DOCTOR_1,
          queueType: 'CONSULTATION',
          priority: 'URGENT',
        }),
      request(app)
        .post('/api/v1/queues')
        .set('Authorization', `Bearer ${recepToken}`)
        .send({
          branchId: UUIDS.BRANCH_HQ,
          patientId: UUIDS.PATIENT_3,
          doctorId: UUIDS.DOCTOR_1,
          queueType: 'CONSULTATION',
          priority: 'NORMAL',
        }),
    ]);

    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
    expect(r3.status).toBe(201);

    const serials = [r1.body.data.serialNumber, r2.body.data.serialNumber, r3.body.data.serialNumber].sort(
      (a, b) => a - b,
    );
    expect(serials).toEqual([1, 2, 3]);
    expect(emitSpy).toHaveBeenCalledTimes(3);
    expect(emitSpy).toHaveBeenCalledWith(
      expect.objectContaining({ eventName: 'queue:entry_created' }),
    );

    // Linked appointment should now be CHECKED_IN
    expect(store.appointments[0]?.status).toBe(AppointmentStatus.CHECKED_IN);
  });

  it('calculates priority-aware positions and estimated waiting times', async () => {
    const normalRes = await request(app)
      .post('/api/v1/queues')
      .set('Authorization', `Bearer ${recepToken}`)
      .send({
        branchId: UUIDS.BRANCH_HQ,
        patientId: UUIDS.PATIENT_1,
        doctorId: UUIDS.DOCTOR_1,
        queueType: 'CONSULTATION',
        priority: 'NORMAL',
      });

    const urgentRes = await request(app)
      .post('/api/v1/queues')
      .set('Authorization', `Bearer ${recepToken}`)
      .send({
        branchId: UUIDS.BRANCH_HQ,
        patientId: UUIDS.PATIENT_2,
        doctorId: UUIDS.DOCTOR_1,
        queueType: 'CONSULTATION',
        priority: 'URGENT',
      });

    // Urgent patient should be ahead of Normal patient
    const urgentPos = await request(app)
      .get(`/api/v1/queues/${urgentRes.body.data.id}/position`)
      .set('Authorization', `Bearer ${pat2Token}`);
    expect(urgentPos.status).toBe(200);
    expect(urgentPos.body.data.position).toBe(1);
    expect(urgentPos.body.data.patientsAhead).toBe(0);

    const normalPos = await request(app)
      .get(`/api/v1/queues/${normalRes.body.data.id}/position`)
      .set('Authorization', `Bearer ${pat1Token}`);
    expect(normalPos.status).toBe(200);
    expect(normalPos.body.data.position).toBe(2);
    expect(normalPos.body.data.patientsAhead).toBe(1);
    expect(normalPos.body.data.estimatedWaitMinutes).toBe(15);

    // Patient 1 cannot view Patient 2's position
    const forbiddenPos = await request(app)
      .get(`/api/v1/queues/${urgentRes.body.data.id}/position`)
      .set('Authorization', `Bearer ${pat1Token}`);
    expect(forbiddenPos.status).toBe(403);
  });

  it('calls next patient by priority, starts consultation (IN_PROGRESS alias), and completes', async () => {
    const emitSpy = vi.spyOn(socketConfig, 'emitQueueLifecycleEvent');

    await request(app)
      .post('/api/v1/queues')
      .set('Authorization', `Bearer ${recepToken}`)
      .send({
        branchId: UUIDS.BRANCH_HQ,
        patientId: UUIDS.PATIENT_1,
        doctorId: UUIDS.DOCTOR_1,
        queueType: 'CONSULTATION',
        priority: 'NORMAL',
      });

    const urgentRes = await request(app)
      .post('/api/v1/queues')
      .set('Authorization', `Bearer ${recepToken}`)
      .send({
        branchId: UUIDS.BRANCH_HQ,
        patientId: UUIDS.PATIENT_2,
        doctorId: UUIDS.DOCTOR_1,
        queueType: 'CONSULTATION',
        priority: 'URGENT',
      });

    const callRes = await request(app)
      .post('/api/v1/queues/call-next')
      .set('Authorization', `Bearer ${recepToken}`)
      .send({
        branchId: UUIDS.BRANCH_HQ,
        queueType: 'CONSULTATION',
        doctorId: UUIDS.DOCTOR_1,
      });

    expect(callRes.status).toBe(200);
    expect(callRes.body.data.id).toBe(urgentRes.body.data.id);
    expect(callRes.body.data.status).toBe('CALLED');
    expect(emitSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ eventName: 'queue:patient_called' }),
    );

    const startRes = await request(app)
      .patch(`/api/v1/queues/${urgentRes.body.data.id}/status`)
      .set('Authorization', `Bearer ${docToken}`)
      .send({ status: 'IN_PROGRESS' });

    expect(startRes.status).toBe(200);
    expect(startRes.body.data.status).toBe('IN_SERVICE');
    expect(emitSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ eventName: 'queue:consultation_started' }),
    );

    const completeRes = await request(app)
      .post(`/api/v1/queues/${urgentRes.body.data.id}/complete`)
      .set('Authorization', `Bearer ${docToken}`);

    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.status).toBe('COMPLETED');
    expect(emitSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ eventName: 'queue:entry_completed' }),
    );
  });

  it('supports skip, cancel, invalid transition rejection, and queue snapshot for reconnection', async () => {
    const entry1 = await request(app)
      .post('/api/v1/queues')
      .set('Authorization', `Bearer ${recepToken}`)
      .send({
        branchId: UUIDS.BRANCH_HQ,
        patientId: UUIDS.PATIENT_1,
        doctorId: UUIDS.DOCTOR_1,
        queueType: 'CONSULTATION',
      });

    const entry2 = await request(app)
      .post('/api/v1/queues')
      .set('Authorization', `Bearer ${recepToken}`)
      .send({
        branchId: UUIDS.BRANCH_HQ,
        patientId: UUIDS.PATIENT_2,
        doctorId: UUIDS.DOCTOR_1,
        queueType: 'CONSULTATION',
      });

    const skipRes = await request(app)
      .post(`/api/v1/queues/${entry1.body.data.id}/skip`)
      .set('Authorization', `Bearer ${recepToken}`);
    expect(skipRes.status).toBe(200);
    expect(skipRes.body.data.status).toBe('SKIPPED');

    const cancelRes = await request(app)
      .post(`/api/v1/queues/${entry2.body.data.id}/cancel`)
      .set('Authorization', `Bearer ${recepToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('CANCELLED');

    // Cannot transition from CANCELLED -> IN_SERVICE
    const invalidRes = await request(app)
      .patch(`/api/v1/queues/${entry2.body.data.id}/status`)
      .set('Authorization', `Bearer ${docToken}`)
      .send({ status: 'IN_SERVICE' });
    expect(invalidRes.status).toBe(400);

    // Snapshot endpoint for reconnection
    const snapshotRes = await request(app)
      .get(`/api/v1/queues/snapshot?branchId=${UUIDS.BRANCH_HQ}`)
      .set('Authorization', `Bearer ${recepToken}`);
    expect(snapshotRes.status).toBe(200);
    expect(snapshotRes.body.data.summary.skipped).toBe(1);
    expect(snapshotRes.body.data.summary.cancelled).toBe(1);
    expect(snapshotRes.body.data.entries).toHaveLength(2);
  });

  it('denies unauthorized branch access for queue snapshot', async () => {
    const res = await request(app)
      .get(`/api/v1/queues/snapshot?branchId=${UUIDS.BRANCH_NORTH}`)
      .set('Authorization', `Bearer ${recepToken}`);

    expect(res.status).toBe(403);
  });

  it('enforces Socket.IO JWT handshake authentication', async () => {
    const httpServer = createServer();
    const io = socketConfig.initializeSocket(httpServer);

    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    const address = httpServer.address();
    const port = typeof address === 'object' && address ? address.port : 0;

    // Verify the default namespace middleware rejects sockets without a valid JWT
    const mainNamespace = io.of('/') as unknown as {
      _fns: Array<(socket: unknown, next: (err?: Error) => void) => void>;
    };
    expect(mainNamespace._fns.length).toBeGreaterThan(0);

    const fakeUnauthSocket = { handshake: { auth: {}, headers: {} }, data: {} };
    const authError = await new Promise<Error | undefined>((resolve) => {
      mainNamespace._fns[0]!(fakeUnauthSocket, (err) => resolve(err));
    });
    expect(authError?.message).toContain('Authentication token is required');

    const fakeAuthSocket = { handshake: { auth: { token: recepToken }, headers: {} }, data: {} as Record<string, unknown> };
    const okError = await new Promise<Error | undefined>((resolve) => {
      mainNamespace._fns[0]!(fakeAuthSocket, (err) => resolve(err));
    });
    expect(okError).toBeUndefined();
    expect(fakeAuthSocket.data['userId']).toBe(UUIDS.RECEP_USER);
    expect(fakeAuthSocket.data['role']).toBe(RoleName.RECEPTIONIST);

    expect(port).toBeGreaterThan(0);
    await socketConfig.closeSocket();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  });
});
