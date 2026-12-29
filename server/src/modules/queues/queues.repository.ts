import {
  AppointmentStatus,
  AuditAction,
  Prisma,
  QueuePriority,
  QueueStatus,
  QueueType,
} from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/app-error';

const queueEntryInclude = {
  branch: {
    select: { id: true, code: true, name: true, timezone: true },
  },
  patient: {
    select: {
      id: true,
      userId: true,
      patientCode: true,
      firstName: true,
      lastName: true,
    },
  },
  doctor: {
    select: {
      id: true,
      userId: true,
      qualification: true,
      user: { select: { firstName: true, lastName: true } },
    },
  },
} satisfies Prisma.QueueEntryInclude;

export type QueueEntryWithRelations = Prisma.QueueEntryGetPayload<{
  include: typeof queueEntryInclude;
}>;

export class QueueRepository {
  async findById(id: string): Promise<QueueEntryWithRelations | null> {
    return prisma.queueEntry.findUnique({
      where: { id },
      include: queueEntryInclude,
    });
  }

  async findBranch(branchId: string) {
    return prisma.branch.findFirst({
      where: { id: branchId, isActive: true },
    });
  }

  async findPatient(patientId: string) {
    return prisma.patient.findFirst({
      where: { id: patientId, deletedAt: null, isActive: true },
    });
  }

  async findDoctorBranch(doctorId: string, branchId: string) {
    const [doctor, assignment] = await Promise.all([
      prisma.doctor.findFirst({ where: { id: doctorId, isActive: true } }),
      prisma.doctorBranch.findUnique({
        where: { doctorId_branchId: { doctorId, branchId } },
      }),
    ]);
    return { doctor, assignment };
  }

  async findAppointment(appointmentId: string) {
    return prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: { queueEntry: { select: { id: true } } },
    });
  }

  async findTestOrder(testOrderId: string) {
    return prisma.testOrder.findUnique({
      where: { id: testOrderId },
      include: { queueEntry: { select: { id: true } } },
    });
  }

  async findActivePatientQueueEntry(params: {
    branchId: string;
    queueDate: Date;
    scopeKey: string;
    patientId: string;
  }) {
    return prisma.queueEntry.findFirst({
      where: {
        branchId: params.branchId,
        queueDate: params.queueDate,
        scopeKey: params.scopeKey,
        patientId: params.patientId,
        status: { in: [QueueStatus.WAITING, QueueStatus.CALLED, QueueStatus.IN_SERVICE] },
      },
      select: { id: true, tokenCode: true },
    });
  }

  async hasBranchAccess(userId: string, branchId: string): Promise<boolean> {
    const access = await prisma.userBranchAccess.findUnique({
      where: { userId_branchId: { userId, branchId } },
      select: { revokedAt: true, branch: { select: { isActive: true } } },
    });
    return Boolean(access && access.revokedAt === null && access.branch.isActive);
  }

  async createEntryAtomic(params: {
    branchId: string;
    queueDate: Date;
    dateStr: string;
    scopeKey: string;
    tokenPrefix: string;
    queueType: QueueType;
    priority: QueuePriority;
    patientId: string;
    doctorId?: string | undefined;
    appointmentId?: string | undefined;
    testOrderId?: string | undefined;
    roomNumber?: string | undefined;
    notes?: string | undefined;
    actorId: string;
  }): Promise<QueueEntryWithRelations> {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ current_serial: number }>>`
        INSERT INTO "queue_counters" ("id", "branch_id", "queue_date", "scope_key", "current_serial", "updated_at")
        VALUES (gen_random_uuid(), ${params.branchId}::uuid, ${params.dateStr}::date, ${params.scopeKey}, 1, NOW())
        ON CONFLICT ("branch_id", "queue_date", "scope_key")
        DO UPDATE SET
          "current_serial" = "queue_counters"."current_serial" + 1,
          "updated_at" = NOW()
        RETURNING "current_serial"
      `;

      const row = rows[0];
      if (!row) {
        throw AppError.serviceUnavailable('Failed to generate queue serial number');
      }

      const serialNumber = Number(row.current_serial);
      const tokenCode = `${params.tokenPrefix}-${String(serialNumber).padStart(3, '0')}`;

      const data: Prisma.QueueEntryUncheckedCreateInput = {
        branchId: params.branchId,
        queueDate: params.queueDate,
        scopeKey: params.scopeKey,
        serialNumber,
        tokenCode,
        queueType: params.queueType,
        priority: params.priority,
        status: QueueStatus.WAITING,
        patientId: params.patientId,
      };
      if (params.doctorId !== undefined) data.doctorId = params.doctorId;
      if (params.appointmentId !== undefined) data.appointmentId = params.appointmentId;
      if (params.testOrderId !== undefined) data.testOrderId = params.testOrderId;
      if (params.roomNumber !== undefined) data.roomNumber = params.roomNumber;
      if (params.notes !== undefined) data.notes = params.notes;

      const created = await tx.queueEntry.create({
        data,
        include: queueEntryInclude,
      });

      // Automatically mark linked appointment as CHECKED_IN if it is CONFIRMED
      if (params.appointmentId) {
        await tx.appointment.updateMany({
          where: {
            id: params.appointmentId,
            status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
          },
          data: { status: AppointmentStatus.CHECKED_IN },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: params.actorId,
          branchId: params.branchId,
          action: AuditAction.CREATE,
          entityType: 'QueueEntry',
          entityId: created.id,
          description: `Issued queue token ${created.tokenCode} (${created.queueType}).`,
        },
      });

      return created;
    });
  }

  async assignDoctor(params: {
    queueEntryId: string;
    branchId: string;
    doctorId: string;
    roomNumber?: string | undefined;
    actorId: string;
  }): Promise<QueueEntryWithRelations> {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.queueEntry.update({
        where: { id: params.queueEntryId },
        data: {
          doctorId: params.doctorId,
          ...(params.roomNumber !== undefined ? { roomNumber: params.roomNumber } : {}),
        },
        include: queueEntryInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId: params.actorId,
          branchId: params.branchId,
          action: AuditAction.UPDATE,
          entityType: 'QueueEntry',
          entityId: updated.id,
          description: `Assigned doctor ${params.doctorId} to queue token ${updated.tokenCode}.`,
        },
      });

      return updated;
    });
  }

  async callNextWaiting(params: {
    branchId: string;
    queueDate: Date;
    queueType: QueueType;
    doctorId?: string | undefined;
    roomNumber?: string | undefined;
    actorId: string;
  }): Promise<QueueEntryWithRelations | null> {
    return prisma.$transaction(async (tx) => {
      const candidates = await tx.queueEntry.findMany({
        where: {
          branchId: params.branchId,
          queueDate: params.queueDate,
          queueType: params.queueType,
          status: QueueStatus.WAITING,
          ...(params.doctorId ? { doctorId: params.doctorId } : {}),
        },
        orderBy: [{ serialNumber: 'asc' }],
      });

      if (candidates.length === 0) {
        return null;
      }

      const priorityWeight: Record<QueuePriority, number> = {
        [QueuePriority.EMERGENCY]: 0,
        [QueuePriority.URGENT]: 1,
        [QueuePriority.NORMAL]: 2,
      };

      candidates.sort((a, b) => {
        const diff = priorityWeight[a.priority] - priorityWeight[b.priority];
        return diff !== 0 ? diff : a.serialNumber - b.serialNumber;
      });

      const nextEntry = candidates[0]!;
      const updated = await tx.queueEntry.update({
        where: { id: nextEntry.id },
        data: {
          status: QueueStatus.CALLED,
          calledAt: new Date(),
          ...(params.roomNumber !== undefined ? { roomNumber: params.roomNumber } : {}),
        },
        include: queueEntryInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId: params.actorId,
          branchId: params.branchId,
          action: AuditAction.STATUS_CHANGE,
          entityType: 'QueueEntry',
          entityId: updated.id,
          description: `Called queue token ${updated.tokenCode}.`,
        },
      });

      return updated;
    });
  }

  async updateStatus(params: {
    queueEntryId: string;
    branchId: string;
    appointmentId: string | null;
    status: QueueStatus;
    notes?: string | undefined;
    roomNumber?: string | undefined;
    actorId: string;
  }): Promise<QueueEntryWithRelations> {
    return prisma.$transaction(async (tx) => {
      const now = new Date();
      const data: Prisma.QueueEntryUncheckedUpdateInput = {
        status: params.status,
      };

      if (params.notes !== undefined) data.notes = params.notes;
      if (params.roomNumber !== undefined) data.roomNumber = params.roomNumber;

      if (params.status === QueueStatus.CALLED) data.calledAt = now;
      if (params.status === QueueStatus.IN_SERVICE) data.startedAt = now;
      if (params.status === QueueStatus.COMPLETED) data.completedAt = now;
      if (params.status === QueueStatus.SKIPPED) data.skippedAt = now;

      const updated = await tx.queueEntry.update({
        where: { id: params.queueEntryId },
        data,
        include: queueEntryInclude,
      });

      // Keep linked Appointment status synchronized when consultation starts or finishes
      if (params.appointmentId) {
        if (params.status === QueueStatus.IN_SERVICE) {
          await tx.appointment.updateMany({
            where: { id: params.appointmentId },
            data: { status: AppointmentStatus.IN_CONSULTATION },
          });
        } else if (params.status === QueueStatus.COMPLETED) {
          await tx.appointment.updateMany({
            where: { id: params.appointmentId },
            data: { status: AppointmentStatus.COMPLETED },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          actorId: params.actorId,
          branchId: params.branchId,
          action: AuditAction.STATUS_CHANGE,
          entityType: 'QueueEntry',
          entityId: updated.id,
          description: `Updated queue token ${updated.tokenCode} status to ${params.status}.`,
        },
      });

      return updated;
    });
  }

  async findQueueSnapshot(params: {
    branchId: string;
    queueDate: Date;
    queueType?: QueueType | undefined;
    doctorId?: string | undefined;
    status?: QueueStatus | undefined;
  }): Promise<QueueEntryWithRelations[]> {
    return prisma.queueEntry.findMany({
      where: {
        branchId: params.branchId,
        queueDate: params.queueDate,
        ...(params.queueType ? { queueType: params.queueType } : {}),
        ...(params.doctorId ? { doctorId: params.doctorId } : {}),
        ...(params.status ? { status: params.status } : {}),
      },
      include: queueEntryInclude,
      orderBy: [{ serialNumber: 'asc' }],
    });
  }

  async findActiveEntriesForScope(params: {
    branchId: string;
    queueDate: Date;
    scopeKey: string;
  }) {
    return prisma.queueEntry.findMany({
      where: {
        branchId: params.branchId,
        queueDate: params.queueDate,
        scopeKey: params.scopeKey,
        status: { in: [QueueStatus.WAITING, QueueStatus.CALLED, QueueStatus.IN_SERVICE] },
      },
      orderBy: [{ serialNumber: 'asc' }],
    });
  }

  async findPatientQueueEntries(params: {
    patientId: string;
    queueDate: Date;
    branchId?: string | undefined;
  }): Promise<QueueEntryWithRelations[]> {
    return prisma.queueEntry.findMany({
      where: {
        patientId: params.patientId,
        queueDate: params.queueDate,
        ...(params.branchId ? { branchId: params.branchId } : {}),
      },
      include: queueEntryInclude,
      orderBy: [{ createdAt: 'desc' }],
    });
  }

  async findCompletedDurations(params: {
    branchId: string;
    doctorId?: string | null;
    queueType: QueueType;
  }): Promise<Array<{ startedAt: Date | null; completedAt: Date | null }>> {
    return prisma.queueEntry.findMany({
      where: {
        branchId: params.branchId,
        queueType: params.queueType,
        status: QueueStatus.COMPLETED,
        startedAt: { not: null },
        completedAt: { not: null },
        ...(params.doctorId ? { doctorId: params.doctorId } : {}),
      },
      select: { startedAt: true, completedAt: true },
      orderBy: { completedAt: 'desc' },
      take: 25,
    });
  }

  async getQueueCounts(params: {
    branchId: string;
    queueDate: Date;
    queueType: QueueType;
    doctorId: string | null;
  }): Promise<{ waitingCount: number; inServiceCount: number }> {
    const [waitingCount, inServiceCount] = await Promise.all([
      prisma.queueEntry.count({
        where: {
          branchId: params.branchId,
          queueDate: params.queueDate,
          queueType: params.queueType,
          ...(params.doctorId ? { doctorId: params.doctorId } : {}),
          status: QueueStatus.WAITING,
        },
      }),
      prisma.queueEntry.count({
        where: {
          branchId: params.branchId,
          queueDate: params.queueDate,
          queueType: params.queueType,
          ...(params.doctorId ? { doctorId: params.doctorId } : {}),
          status: QueueStatus.IN_SERVICE,
        },
      }),
    ]);

    return { waitingCount, inServiceCount };
  }
}

export const queueRepository = new QueueRepository();
