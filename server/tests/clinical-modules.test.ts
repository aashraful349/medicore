import { AppointmentStatus, AppointmentType, Gender, RoleName } from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const UUIDS = vi.hoisted(() => ({
  ADMIN_USER: '00000000-0000-4000-8000-000000000001',
  RECEP_USER: '00000000-0000-4000-8000-000000000002',
  DOC_USER: '00000000-0000-4000-8000-000000000003',
  PAT1_USER: '00000000-0000-4000-8000-000000000004',
  PAT2_USER: '00000000-0000-4000-8000-000000000005',
  BRANCH_HQ: '11111111-1111-4111-8111-111111111111',
  BRANCH_NORTH: '22222222-2222-4222-8222-222222222222',
  SPEC_CARD: '33333333-3333-4333-8333-333333333333',
  DOCTOR_1: '44444444-4444-4444-8444-444444444444',
  PATIENT_1: '55555555-5555-4555-8555-555555555555',
  PATIENT_2: '66666666-6666-4666-8666-666666666666',
  SCHED_MON: '77777777-7777-4777-8777-777777777777',
}));

const store = vi.hoisted(() => ({
  seq: 10,
  branches: [] as Array<{
    id: string;
    code: string;
    name: string;
    addressLine1: string;
    addressLine2: string | null;
    city: string;
    state: string | null;
    postalCode: string | null;
    country: string;
    phone: string;
    email: string | null;
    timezone: string;
    openingHours: unknown;
    isActive: boolean;
  }>,
  users: [] as Array<{
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
    deletedAt: Date | null;
    role: { name: RoleName };
  }>,
  userBranchAccess: [] as Array<{
    id: string;
    userId: string;
    branchId: string;
    isPrimary: boolean;
    grantedById: string | null;
    grantedAt: Date;
    revokedAt: Date | null;
  }>,
  specializations: [] as Array<{
    id: string;
    code: string;
    name: string;
    description: string | null;
    isActive: boolean;
  }>,
  doctors: [] as Array<{
    id: string;
    userId: string;
    licenseNumber: string;
    qualification: string;
    bio: string | null;
    yearsExperience: number;
    consultationFee: string;
    isActive: boolean;
  }>,
  doctorBranches: [] as Array<{
    id: string;
    doctorId: string;
    branchId: string;
    roomNumber: string | null;
    consultationFee: string | null;
    isActive: boolean;
  }>,
  doctorSchedules: [] as Array<{
    id: string;
    doctorId: string;
    branchId: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    slotDurationMinutes: number;
    roomNumber: string | null;
    effectiveFrom: Date | null;
    effectiveTo: Date | null;
    isActive: boolean;
  }>,
  patients: [] as Array<{
    id: string;
    userId: string | null;
    patientCode: string;
    registeredBranchId: string | null;
    firstName: string;
    lastName: string;
    dateOfBirth: Date;
    gender: Gender;
    bloodGroup: string | null;
    phone: string;
    email: string | null;
    isActive: boolean;
    deletedAt: Date | null;
  }>,
  appointments: [] as Array<{
    id: string;
    appointmentNumber: string;
    patientId: string;
    doctorId: string;
    branchId: string;
    scheduleId: string | null;
    scheduledStartAt: Date;
    scheduledEndAt: Date;
    type: AppointmentType;
    status: AppointmentStatus;
    reason: string | null;
    notes: string | null;
    bookedById: string | null;
    cancelledById: string | null;
    cancelledAt: Date | null;
    cancellationReason: string | null;
  }>,
  auditLogs: [] as Array<Record<string, unknown>>,
}));

function nextUuid(): string {
  return `99999999-9999-4999-8999-${String(store.seq++).padStart(12, '0')}`;
}

function enrichPatient(p: (typeof store.patients)[number]) {
  const branch = store.branches.find((b) => b.id === p.registeredBranchId);
  return {
    ...p,
    registeredBranch: branch
      ? { id: branch.id, code: branch.code, name: branch.name, city: branch.city }
      : null,
  };
}

function enrichDoctor(d: (typeof store.doctors)[number]) {
  const user = store.users.find((u) => u.id === d.userId)!;
  const branches = store.doctorBranches
    .filter((db) => db.doctorId === d.id && db.isActive)
    .map((db) => {
      const b = store.branches.find((br) => br.id === db.branchId)!;
      return {
        ...db,
        branch: { id: b.id, code: b.code, name: b.name, city: b.city, timezone: b.timezone },
      };
    });
  return {
    ...d,
    user: {
      id: user.id,
      email: user.email,
      phone: null,
      firstName: user.firstName,
      lastName: user.lastName,
      isActive: user.isActive,
    },
    specializations: [],
    branches,
  };
}

function enrichAppointment(a: (typeof store.appointments)[number]) {
  const patient = store.patients.find((p) => p.id === a.patientId)!;
  const doctor = store.doctors.find((d) => d.id === a.doctorId)!;
  const docUser = store.users.find((u) => u.id === doctor.userId)!;
  const branch = store.branches.find((b) => b.id === a.branchId)!;
  return {
    ...a,
    patient: {
      id: patient.id,
      userId: patient.userId,
      patientCode: patient.patientCode,
      firstName: patient.firstName,
      lastName: patient.lastName,
      phone: patient.phone,
    },
    doctor: {
      id: doctor.id,
      userId: doctor.userId,
      qualification: doctor.qualification,
      consultationFee: doctor.consultationFee,
      user: { firstName: docUser.firstName, lastName: docUser.lastName },
    },
    branch: {
      id: branch.id,
      code: branch.code,
      name: branch.name,
      city: branch.city,
      timezone: branch.timezone,
    },
  };
}

vi.mock('../src/config/database', () => {
  const prismaMock = {
    branch: {
      findUnique: vi.fn(async ({ where }: { where: { id?: string; code?: string } }) => {
        return store.branches.find((b) => (where.id && b.id === where.id) || (where.code && b.code === where.code)) ?? null;
      }),
      findFirst: vi.fn(async ({ where }: { where: { id?: string; isActive?: boolean } }) => {
        return (
          store.branches.find(
            (b) => (!where.id || b.id === where.id) && (where.isActive === undefined || b.isActive === where.isActive),
          ) ?? null
        );
      }),
      findMany: vi.fn(async ({ where }: { where?: { isActive?: boolean } }) => {
        return store.branches.filter((b) => where?.isActive === undefined || b.isActive === where.isActive);
      }),
      count: vi.fn(async ({ where }: { where?: { isActive?: boolean } }) => {
        return store.branches.filter((b) => where?.isActive === undefined || b.isActive === where.isActive).length;
      }),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const b = {
          id: nextUuid(),
          code: data.code as string,
          name: data.name as string,
          addressLine1: data.addressLine1 as string,
          addressLine2: (data.addressLine2 as string | undefined) ?? null,
          city: data.city as string,
          state: (data.state as string | undefined) ?? null,
          postalCode: (data.postalCode as string | undefined) ?? null,
          country: (data.country as string) ?? 'US',
          phone: data.phone as string,
          email: (data.email as string | undefined) ?? null,
          timezone: (data.timezone as string) ?? 'UTC',
          openingHours: data.openingHours ?? null,
          isActive: true,
        };
        store.branches.push(b);
        return b;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const b = store.branches.find((item) => item.id === where.id)!;
        Object.assign(b, data);
        return b;
      }),
    },
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return store.users.find((u) => u.id === where.id) ?? null;
      }),
      findFirst: vi.fn(async ({ where }: { where: { id?: string; isActive?: boolean } }) => {
        return (
          store.users.find(
            (u) => (!where.id || u.id === where.id) && (where.isActive === undefined || u.isActive === where.isActive),
          ) ?? null
        );
      }),
    },
    userBranchAccess: {
      findUnique: vi.fn(async ({ where }: { where: { userId_branchId: { userId: string; branchId: string } } }) => {
        const access = store.userBranchAccess.find(
          (a) => a.userId === where.userId_branchId.userId && a.branchId === where.userId_branchId.branchId,
        );
        if (!access) return null;
        const branch = store.branches.find((b) => b.id === access.branchId)!;
        return { ...access, branch: { isActive: branch.isActive } };
      }),
      findMany: vi.fn(async ({ where }: { where: { userId?: string; branchId?: string; revokedAt?: null } }) => {
        return store.userBranchAccess
          .filter(
            (a) =>
              (!where.userId || a.userId === where.userId) &&
              (!where.branchId || a.branchId === where.branchId) &&
              (where.revokedAt === undefined || a.revokedAt === null),
          )
          .map((a) => ({
            ...a,
            user: store.users.find((u) => u.id === a.userId)!,
          }));
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { userId?: string }; data: Record<string, unknown> }) => {
        for (const a of store.userBranchAccess) {
          if (!where.userId || a.userId === where.userId) Object.assign(a, data);
        }
        return { count: 1 };
      }),
      upsert: vi.fn(async ({ where, update, create }: { where: { userId_branchId: { userId: string; branchId: string } }; update: Record<string, unknown>; create: Record<string, unknown> }) => {
        let access = store.userBranchAccess.find(
          (a) => a.userId === where.userId_branchId.userId && a.branchId === where.userId_branchId.branchId,
        );
        if (access) {
          Object.assign(access, update);
        } else {
          access = {
            id: nextUuid(),
            userId: create.userId as string,
            branchId: create.branchId as string,
            isPrimary: Boolean(create.isPrimary),
            grantedById: (create.grantedById as string | undefined) ?? null,
            grantedAt: new Date(),
            revokedAt: null,
          };
          store.userBranchAccess.push(access);
        }
        const user = store.users.find((u) => u.id === access!.userId)!;
        const branch = store.branches.find((b) => b.id === access!.branchId)!;
        return { ...access, user, branch: { id: branch.id, code: branch.code, name: branch.name } };
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const a = store.userBranchAccess.find((item) => item.id === where.id)!;
        Object.assign(a, data);
        return a;
      }),
    },
    patient: {
      findFirst: vi.fn(async ({ where }: { where: { id?: string; userId?: string } }) => {
        const p = store.patients.find(
          (item) =>
            item.deletedAt === null &&
            (!where.id || item.id === where.id) &&
            (!where.userId || item.userId === where.userId),
        );
        return p ? enrichPatient(p) : null;
      }),
      findMany: vi.fn(async ({ where }: { where?: { OR?: Array<Record<string, { contains: string }>> } }) => {
        const term = where?.OR?.[0]?.patientCode?.contains?.toLowerCase();
        return store.patients
          .filter((p) => {
            if (p.deletedAt !== null) return false;
            if (!term) return true;
            return (
              p.patientCode.toLowerCase().includes(term) ||
              p.firstName.toLowerCase().includes(term) ||
              p.lastName.toLowerCase().includes(term) ||
              p.phone.toLowerCase().includes(term) ||
              (p.email?.toLowerCase().includes(term) ?? false)
            );
          })
          .map(enrichPatient);
      }),
      count: vi.fn(async () => store.patients.filter((p) => p.deletedAt === null).length),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const p = {
          id: nextUuid(),
          userId: (data.userId as string | undefined) ?? null,
          patientCode: data.patientCode as string,
          registeredBranchId: (data.registeredBranchId as string | undefined) ?? null,
          firstName: data.firstName as string,
          lastName: data.lastName as string,
          dateOfBirth: data.dateOfBirth as Date,
          gender: data.gender as Gender,
          bloodGroup: null,
          phone: data.phone as string,
          email: (data.email as string | undefined) ?? null,
          isActive: true,
          deletedAt: null,
        };
        store.patients.push(p);
        return enrichPatient(p);
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const p = store.patients.find((item) => item.id === where.id)!;
        Object.assign(p, data);
        return enrichPatient(p);
      }),
    },
    specialization: {
      findMany: vi.fn(async () => store.specializations),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => store.specializations.find((s) => s.id === where.id) ?? null),
      findFirst: vi.fn(async ({ where }: { where: { OR: Array<{ code?: string; name?: { equals: string } }> } }) => {
        return (
          store.specializations.find(
            (s) => s.code === where.OR[0]?.code || s.name.toLowerCase() === where.OR[1]?.name?.equals?.toLowerCase(),
          ) ?? null
        );
      }),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const s = {
          id: nextUuid(),
          code: data.code as string,
          name: data.name as string,
          description: (data.description as string | undefined) ?? null,
          isActive: true,
        };
        store.specializations.push(s);
        return s;
      }),
    },
    doctor: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const d = store.doctors.find((item) => item.id === where.id);
        return d ? enrichDoctor(d) : null;
      }),
      findFirst: vi.fn(async ({ where }: { where: { id?: string; userId?: string; OR?: Array<{ userId?: string; licenseNumber?: string }> } }) => {
        const d = store.doctors.find((item) => {
          if (where.id && item.id !== where.id) return false;
          if (where.userId && item.userId !== where.userId) return false;
          if (where.OR) {
            return where.OR.some((c) => (c.userId && item.userId === c.userId) || (c.licenseNumber && item.licenseNumber === c.licenseNumber));
          }
          return true;
        });
        return d ? enrichDoctor(d) : null;
      }),
      findMany: vi.fn(async () => store.doctors.map(enrichDoctor)),
      count: vi.fn(async () => store.doctors.length),
    },
    doctorBranch: {
      findUnique: vi.fn(async ({ where }: { where: { doctorId_branchId: { doctorId: string; branchId: string } } }) => {
        return (
          store.doctorBranches.find(
            (db) => db.doctorId === where.doctorId_branchId.doctorId && db.branchId === where.doctorId_branchId.branchId,
          ) ?? null
        );
      }),
      upsert: vi.fn(async ({ where, update, create }: { where: { doctorId_branchId: { doctorId: string; branchId: string } }; update: Record<string, unknown>; create: Record<string, unknown> }) => {
        let db = store.doctorBranches.find(
          (item) => item.doctorId === where.doctorId_branchId.doctorId && item.branchId === where.doctorId_branchId.branchId,
        );
        if (db) {
          Object.assign(db, update);
        } else {
          db = {
            id: nextUuid(),
            doctorId: create.doctorId as string,
            branchId: create.branchId as string,
            roomNumber: (create.roomNumber as string | undefined) ?? null,
            consultationFee: create.consultationFee ? String(create.consultationFee) : null,
            isActive: true,
          };
          store.doctorBranches.push(db);
        }
        return db;
      }),
    },
    doctorSchedule: {
      findMany: vi.fn(async ({ where }: { where: { doctorId?: string; branchId?: string; dayOfWeek?: number; isActive?: boolean; id?: { not: string } } }) => {
        return store.doctorSchedules
          .filter(
            (s) =>
              (!where.doctorId || s.doctorId === where.doctorId) &&
              (!where.branchId || s.branchId === where.branchId) &&
              (where.dayOfWeek === undefined || s.dayOfWeek === where.dayOfWeek) &&
              (where.isActive === undefined || s.isActive === where.isActive) &&
              (!where.id?.not || s.id !== where.id.not),
          )
          .map((s) => {
            const b = store.branches.find((br) => br.id === s.branchId)!;
            return { ...s, branch: { id: b.id, code: b.code, name: b.name, timezone: b.timezone } };
          });
      }),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const s = {
          id: nextUuid(),
          doctorId: data.doctorId as string,
          branchId: data.branchId as string,
          dayOfWeek: data.dayOfWeek as number,
          startTime: data.startTime as string,
          endTime: data.endTime as string,
          slotDurationMinutes: data.slotDurationMinutes as number,
          roomNumber: (data.roomNumber as string | undefined) ?? null,
          effectiveFrom: null,
          effectiveTo: null,
          isActive: true,
        };
        store.doctorSchedules.push(s);
        return s;
      }),
    },
    appointment: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const a = store.appointments.find((item) => item.id === where.id);
        return a ? enrichAppointment(a) : null;
      }),
      findFirst: vi.fn(async ({ where }: { where: { id?: { not: string }; doctorId?: string; status?: { notIn: AppointmentStatus[] }; scheduledStartAt?: { lt: Date }; scheduledEndAt?: { gt: Date } } }) => {
        return (
          store.appointments.find(
            (a) =>
              (!where.id?.not || a.id !== where.id.not) &&
              (!where.doctorId || a.doctorId === where.doctorId) &&
              (!where.status?.notIn || !where.status.notIn.includes(a.status)) &&
              (!where.scheduledStartAt?.lt || a.scheduledStartAt < where.scheduledStartAt.lt) &&
              (!where.scheduledEndAt?.gt || a.scheduledEndAt > where.scheduledEndAt.gt),
          ) ?? null
        );
      }),
      findMany: vi.fn(async ({ where }: { where: { doctorId?: string; patientId?: string; branchId?: string | { in: string[] }; status?: { notIn?: AppointmentStatus[] } | AppointmentStatus } }) => {
        return store.appointments
          .filter((a) => {
            if (where.doctorId && a.doctorId !== where.doctorId) return false;
            if (where.patientId && a.patientId !== where.patientId) return false;
            if (typeof where.branchId === 'string' && a.branchId !== where.branchId) return false;
            if (typeof where.branchId === 'object' && !where.branchId.in.includes(a.branchId)) return false;
            if (typeof where.status === 'string' && a.status !== where.status) return false;
            if (typeof where.status === 'object' && where.status.notIn?.includes(a.status)) return false;
            return true;
          })
          .map(enrichAppointment);
      }),
      count: vi.fn(async () => store.appointments.length),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const a = {
          id: nextUuid(),
          appointmentNumber: data.appointmentNumber as string,
          patientId: data.patientId as string,
          doctorId: data.doctorId as string,
          branchId: data.branchId as string,
          scheduleId: (data.scheduleId as string | undefined) ?? null,
          scheduledStartAt: data.scheduledStartAt as Date,
          scheduledEndAt: data.scheduledEndAt as Date,
          type: (data.type as AppointmentType) ?? AppointmentType.IN_PERSON,
          status: data.status as AppointmentStatus,
          reason: (data.reason as string | undefined) ?? null,
          notes: (data.notes as string | undefined) ?? null,
          bookedById: (data.bookedById as string | undefined) ?? null,
          cancelledById: null,
          cancelledAt: null,
          cancellationReason: null,
        };
        store.appointments.push(a);
        return enrichAppointment(a);
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const a = store.appointments.find((item) => item.id === where.id)!;
        Object.assign(a, data);
        return enrichAppointment(a);
      }),
    },
    auditLog: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        store.auditLogs.push(data);
        return data;
      }),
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

describe('Core Clinical Modules (Branches, Patients, Doctors, Appointments)', () => {
  const adminToken = signAccessToken({ sub: UUIDS.ADMIN_USER, role: RoleName.ADMIN });
  const recepToken = signAccessToken({ sub: UUIDS.RECEP_USER, role: RoleName.RECEPTIONIST });
  const docToken = signAccessToken({ sub: UUIDS.DOC_USER, role: RoleName.DOCTOR });
  const pat1Token = signAccessToken({ sub: UUIDS.PAT1_USER, role: RoleName.PATIENT });
  const pat2Token = signAccessToken({ sub: UUIDS.PAT2_USER, role: RoleName.PATIENT });

  // Use a guaranteed future Monday in UTC (e.g., 2027-01-04 is Monday)
  const FUTURE_MONDAY = '2027-01-04';

  beforeEach(() => {
    store.seq = 10;
    store.auditLogs = [];
    store.appointments = [];

    store.branches = [
      {
        id: UUIDS.BRANCH_HQ,
        code: 'MC-HQ',
        name: 'Downtown Medical Center',
        addressLine1: '120 Boylston St',
        addressLine2: null,
        city: 'Boston',
        state: 'MA',
        postalCode: '02116',
        country: 'US',
        phone: '+1-617-555-0100',
        email: null,
        timezone: 'UTC',
        openingHours: null,
        isActive: true,
      },
      {
        id: UUIDS.BRANCH_NORTH,
        code: 'MC-NORTH',
        name: 'Northside Diagnostics',
        addressLine1: '450 Mass Ave',
        addressLine2: null,
        city: 'Cambridge',
        state: 'MA',
        postalCode: '02139',
        country: 'US',
        phone: '+1-617-555-0200',
        email: null,
        timezone: 'UTC',
        openingHours: null,
        isActive: true,
      },
    ];

    store.users = [
      { id: UUIDS.ADMIN_USER, email: 'admin@medicore.local', firstName: 'Eleanor', lastName: 'Vance', isActive: true, deletedAt: null, role: { name: RoleName.ADMIN } },
      { id: UUIDS.RECEP_USER, email: 'recep@medicore.local', firstName: 'Hannah', lastName: 'Brooks', isActive: true, deletedAt: null, role: { name: RoleName.RECEPTIONIST } },
      { id: UUIDS.DOC_USER, email: 'dr.rahman@medicore.local', firstName: 'Tariq', lastName: 'Rahman', isActive: true, deletedAt: null, role: { name: RoleName.DOCTOR } },
      { id: UUIDS.PAT1_USER, email: 'alice@example.com', firstName: 'Alice', lastName: 'Morgan', isActive: true, deletedAt: null, role: { name: RoleName.PATIENT } },
      { id: UUIDS.PAT2_USER, email: 'bob@example.com', firstName: 'Bob', lastName: 'Smith', isActive: true, deletedAt: null, role: { name: RoleName.PATIENT } },
    ];

    // Receptionist only has access to BRANCH_HQ (not BRANCH_NORTH)
    store.userBranchAccess = [
      { id: 'uba-1', userId: UUIDS.RECEP_USER, branchId: UUIDS.BRANCH_HQ, isPrimary: true, grantedById: UUIDS.ADMIN_USER, grantedAt: new Date(), revokedAt: null },
    ];

    store.specializations = [
      { id: UUIDS.SPEC_CARD, code: 'CARD', name: 'Cardiology', description: 'Heart care', isActive: true },
    ];

    store.doctors = [
      { id: UUIDS.DOCTOR_1, userId: UUIDS.DOC_USER, licenseNumber: 'MA-1001', qualification: 'MD, FACC', bio: null, yearsExperience: 10, consultationFee: '180.00', isActive: true },
    ];

    store.doctorBranches = [
      { id: 'db-1', doctorId: UUIDS.DOCTOR_1, branchId: UUIDS.BRANCH_HQ, roomNumber: '301', consultationFee: null, isActive: true },
      { id: 'db-2', doctorId: UUIDS.DOCTOR_1, branchId: UUIDS.BRANCH_NORTH, roomNumber: '204', consultationFee: '195.00', isActive: true },
    ];

    store.doctorSchedules = [
      {
        id: UUIDS.SCHED_MON,
        doctorId: UUIDS.DOCTOR_1,
        branchId: UUIDS.BRANCH_HQ,
        dayOfWeek: 1, // Monday
        startTime: '09:00',
        endTime: '12:00',
        slotDurationMinutes: 30,
        roomNumber: '301',
        effectiveFrom: null,
        effectiveTo: null,
        isActive: true,
      },
    ];

    store.patients = [
      {
        id: UUIDS.PATIENT_1,
        userId: UUIDS.PAT1_USER,
        patientCode: 'MC-P-2026-0001',
        registeredBranchId: UUIDS.BRANCH_HQ,
        firstName: 'Alice',
        lastName: 'Morgan',
        dateOfBirth: new Date('1988-04-12T00:00:00.000Z'),
        gender: Gender.FEMALE,
        bloodGroup: 'O_POSITIVE',
        phone: '+1-617-555-4001',
        email: 'alice@example.com',
        isActive: true,
        deletedAt: null,
      },
      {
        id: UUIDS.PATIENT_2,
        userId: UUIDS.PAT2_USER,
        patientCode: 'MC-P-2026-0002',
        registeredBranchId: UUIDS.BRANCH_NORTH,
        firstName: 'Bob',
        lastName: 'Smith',
        dateOfBirth: new Date('1980-01-20T00:00:00.000Z'),
        gender: Gender.MALE,
        bloodGroup: 'A_POSITIVE',
        phone: '+1-617-555-4002',
        email: 'bob@example.com',
        isActive: true,
        deletedAt: null,
      },
    ];
  });

  describe('Branch management', () => {
    it('allows ADMIN to create a branch and denies non-ADMIN', async () => {
      const denied = await request(app)
        .post('/api/v1/branches')
        .set('Authorization', `Bearer ${recepToken}`)
        .send({ code: 'MC-EAST', name: 'East Clinic', addressLine1: '10 Main St', city: 'Boston', phone: '+1-617-555-0400' });
      expect(denied.status).toBe(403);

      const created = await request(app)
        .post('/api/v1/branches')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ code: 'MC-EAST', name: 'East Clinic', addressLine1: '10 Main St', city: 'Boston', phone: '+1-617-555-0400' });
      expect(created.status).toBe(201);
      expect(created.body.data.code).toBe('MC-EAST');
    });

    it('allows ADMIN to assign and revoke user branch access', async () => {
      const assign = await request(app)
        .post(`/api/v1/branches/${UUIDS.BRANCH_NORTH}/users`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ userId: UUIDS.RECEP_USER, isPrimary: false });
      expect(assign.status).toBe(201);

      const revoke = await request(app)
        .delete(`/api/v1/branches/${UUIDS.BRANCH_NORTH}/users/${UUIDS.RECEP_USER}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(revoke.status).toBe(200);
    });
  });

  describe('Patient management', () => {
    it('registers a centralized patient and supports search', async () => {
      const createRes = await request(app)
        .post('/api/v1/patients')
        .set('Authorization', `Bearer ${recepToken}`)
        .send({
          registeredBranchId: UUIDS.BRANCH_HQ,
          firstName: 'Clara',
          lastName: 'Oswald',
          dateOfBirth: '1991-09-10',
          gender: 'FEMALE',
          phone: '+1-617-555-4999',
          email: 'clara@example.com',
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.data.patientCode).toMatch(/^MC-P-\d{4}-[A-F0-9]{8}$/);

      const searchRes = await request(app)
        .get('/api/v1/patients?search=Clara')
        .set('Authorization', `Bearer ${docToken}`);
      expect(searchRes.status).toBe(200);
      expect(searchRes.body.data).toHaveLength(1);
      expect(searchRes.body.data[0].firstName).toBe('Clara');
    });

    it('enforces resource-level access on patient profiles', async () => {
      const own = await request(app)
        .get(`/api/v1/patients/${UUIDS.PATIENT_1}`)
        .set('Authorization', `Bearer ${pat1Token}`);
      expect(own.status).toBe(200);

      const other = await request(app)
        .get(`/api/v1/patients/${UUIDS.PATIENT_2}`)
        .set('Authorization', `Bearer ${pat1Token}`);
      expect(other.status).toBe(403);
    });
  });

  describe('Doctor schedules & availability', () => {
    it('prevents overlapping weekday schedules across branches', async () => {
      const overlap = await request(app)
        .post(`/api/v1/doctors/${UUIDS.DOCTOR_1}/schedules`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          branchId: UUIDS.BRANCH_NORTH,
          dayOfWeek: 1,
          startTime: '11:00',
          endTime: '14:00',
          slotDurationMinutes: 30,
        });

      expect(overlap.status).toBe(409);
      expect(overlap.body.code).toBe('CONFLICT');
    });

    it('computes available slots and excludes booked intervals', async () => {
      const availBefore = await request(app)
        .get(`/api/v1/doctors/${UUIDS.DOCTOR_1}/availability?branchId=${UUIDS.BRANCH_HQ}&date=${FUTURE_MONDAY}`)
        .set('Authorization', `Bearer ${pat1Token}`);

      expect(availBefore.status).toBe(200);
      // 09:00-12:00 in 30-min slots = 6 slots
      expect(availBefore.body.data).toHaveLength(6);

      // Book 09:00-09:30
      await request(app)
        .post('/api/v1/appointments')
        .set('Authorization', `Bearer ${pat1Token}`)
        .send({
          doctorId: UUIDS.DOCTOR_1,
          branchId: UUIDS.BRANCH_HQ,
          scheduledStartAt: `${FUTURE_MONDAY}T09:00:00.000Z`,
          scheduledEndAt: `${FUTURE_MONDAY}T09:30:00.000Z`,
        });

      const availAfter = await request(app)
        .get(`/api/v1/doctors/${UUIDS.DOCTOR_1}/availability?branchId=${UUIDS.BRANCH_HQ}&date=${FUTURE_MONDAY}`)
        .set('Authorization', `Bearer ${pat1Token}`);

      expect(availAfter.status).toBe(200);
      expect(availAfter.body.data).toHaveLength(5);
      expect(availAfter.body.data[0].startTime).toBe('09:30');
    });
  });

  describe('Appointment booking, concurrency safety & lifecycle', () => {
    it('rejects booking outside the doctor schedule', async () => {
      const res = await request(app)
        .post('/api/v1/appointments')
        .set('Authorization', `Bearer ${pat1Token}`)
        .send({
          doctorId: UUIDS.DOCTOR_1,
          branchId: UUIDS.BRANCH_HQ,
          scheduledStartAt: `${FUTURE_MONDAY}T15:00:00.000Z`,
          scheduledEndAt: `${FUTURE_MONDAY}T15:30:00.000Z`,
        });

      expect(res.status).toBe(400);
    });

    it('enforces branch access when receptionist books or views branch appointments', async () => {
      const deniedBook = await request(app)
        .post('/api/v1/appointments')
        .set('Authorization', `Bearer ${recepToken}`)
        .send({
          patientId: UUIDS.PATIENT_2,
          doctorId: UUIDS.DOCTOR_1,
          branchId: UUIDS.BRANCH_NORTH,
          scheduledStartAt: `${FUTURE_MONDAY}T10:00:00.000Z`,
          scheduledEndAt: `${FUTURE_MONDAY}T10:30:00.000Z`,
        });
      expect(deniedBook.status).toBe(403);

      const deniedList = await request(app)
        .get(`/api/v1/appointments/by-branch/${UUIDS.BRANCH_NORTH}`)
        .set('Authorization', `Bearer ${recepToken}`);
      expect(deniedList.status).toBe(403);
    });

    it('prevents concurrent overlapping bookings for the same doctor (one succeeds, one returns 409)', async () => {
      const payload1 = {
        doctorId: UUIDS.DOCTOR_1,
        branchId: UUIDS.BRANCH_HQ,
        scheduledStartAt: `${FUTURE_MONDAY}T10:00:00.000Z`,
        scheduledEndAt: `${FUTURE_MONDAY}T10:30:00.000Z`,
      };

      const [res1, res2] = await Promise.all([
        request(app)
          .post('/api/v1/appointments')
          .set('Authorization', `Bearer ${pat1Token}`)
          .send(payload1),
        request(app)
          .post('/api/v1/appointments')
          .set('Authorization', `Bearer ${pat2Token}`)
          .send(payload1),
      ]);

      const statuses = [res1.status, res2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);
    });

    it('supports confirmation, rescheduling, status updates, and cancellation', async () => {
      const bookRes = await request(app)
        .post('/api/v1/appointments')
        .set('Authorization', `Bearer ${pat1Token}`)
        .send({
          doctorId: UUIDS.DOCTOR_1,
          branchId: UUIDS.BRANCH_HQ,
          scheduledStartAt: `${FUTURE_MONDAY}T09:30:00.000Z`,
          scheduledEndAt: `${FUTURE_MONDAY}T10:00:00.000Z`,
        });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.data.status).toBe('PENDING');
      const apptId = bookRes.body.data.id as string;

      const confirmRes = await request(app)
        .patch(`/api/v1/appointments/${apptId}/confirm`)
        .set('Authorization', `Bearer ${recepToken}`);
      expect(confirmRes.status).toBe(200);
      expect(confirmRes.body.data.status).toBe('CONFIRMED');

      const rescheduleRes = await request(app)
        .patch(`/api/v1/appointments/${apptId}/reschedule`)
        .set('Authorization', `Bearer ${pat1Token}`)
        .send({
          scheduledStartAt: `${FUTURE_MONDAY}T11:00:00.000Z`,
          scheduledEndAt: `${FUTURE_MONDAY}T11:30:00.000Z`,
        });
      expect(rescheduleRes.status).toBe(200);

      const checkinRes = await request(app)
        .patch(`/api/v1/appointments/${apptId}/status`)
        .set('Authorization', `Bearer ${recepToken}`)
        .send({ status: 'CHECKED_IN' });
      expect(checkinRes.status).toBe(200);
      expect(checkinRes.body.data.status).toBe('CHECKED_IN');

      const cancelRes = await request(app)
        .patch(`/api/v1/appointments/${apptId}/cancel`)
        .set('Authorization', `Bearer ${pat1Token}`)
        .send({ cancellationReason: 'Schedule conflict' });
      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.data.status).toBe('CANCELLED');
    });
  });
});
