import { AppointmentStatus, AppointmentType, AuditAction, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import type { ListAppointmentsQuery } from './appointments.types';

const appointmentInclude = {
  patient: {
    select: {
      id: true,
      userId: true,
      patientCode: true,
      firstName: true,
      lastName: true,
      phone: true,
    },
  },
  doctor: {
    select: {
      id: true,
      userId: true,
      qualification: true,
      consultationFee: true,
      user: { select: { firstName: true, lastName: true } },
    },
  },
  branch: {
    select: { id: true, code: true, name: true, city: true, timezone: true },
  },
} satisfies Prisma.AppointmentInclude;

export class AppointmentRepository {
  async findById(id: string) {
    return prisma.appointment.findUnique({
      where: { id },
      include: appointmentInclude,
    });
  }

  async findPatientByUserId(userId: string) {
    return prisma.patient.findFirst({
      where: { userId, deletedAt: null, isActive: true },
    });
  }

  async findPatientById(patientId: string) {
    return prisma.patient.findFirst({
      where: { id: patientId, deletedAt: null, isActive: true },
    });
  }

  async findDoctorByUserId(userId: string) {
    return prisma.doctor.findFirst({
      where: { userId, isActive: true },
    });
  }

  async findDoctorWithBranch(doctorId: string, branchId: string) {
    const [doctor, branch, assignment] = await Promise.all([
      prisma.doctor.findFirst({ where: { id: doctorId, isActive: true } }),
      prisma.branch.findFirst({ where: { id: branchId, isActive: true } }),
      prisma.doctorBranch.findUnique({
        where: { doctorId_branchId: { doctorId, branchId } },
      }),
    ]);

    return { doctor, branch, assignment };
  }

  async findActiveSchedules(doctorId: string, branchId: string, dayOfWeek: number) {
    return prisma.doctorSchedule.findMany({
      where: {
        doctorId,
        branchId,
        dayOfWeek,
        isActive: true,
      },
    });
  }

  async getUserBranchIds(userId: string): Promise<string[]> {
    const rows = await prisma.userBranchAccess.findMany({
      where: { userId, revokedAt: null, branch: { isActive: true } },
      select: { branchId: true },
    });
    return rows.map((r) => r.branchId);
  }

  async hasBranchAccess(userId: string, branchId: string): Promise<boolean> {
    const access = await prisma.userBranchAccess.findUnique({
      where: { userId_branchId: { userId, branchId } },
      select: { revokedAt: true, branch: { select: { isActive: true } } },
    });
    return Boolean(access && access.revokedAt === null && access.branch.isActive);
  }

  async createInTransaction(params: {
    appointmentNumber: string;
    patientId: string;
    doctorId: string;
    branchId: string;
    scheduleId?: string | undefined;
    scheduledStartAt: Date;
    scheduledEndAt: Date;
    type: AppointmentType;
    status: AppointmentStatus;
    reason?: string | undefined;
    notes?: string | undefined;
    bookedById: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const overlap = await tx.appointment.findFirst({
        where: {
          doctorId: params.doctorId,
          status: { notIn: [AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW] },
          scheduledStartAt: { lt: params.scheduledEndAt },
          scheduledEndAt: { gt: params.scheduledStartAt },
        },
        select: { id: true },
      });

      if (overlap) {
        const conflictError = new Error('appointments_no_doctor_overlap') as Error & {
          code?: string;
        };
        conflictError.code = '23P01';
        throw conflictError;
      }

      const data: Prisma.AppointmentUncheckedCreateInput = {
        appointmentNumber: params.appointmentNumber,
        patientId: params.patientId,
        doctorId: params.doctorId,
        branchId: params.branchId,
        scheduledStartAt: params.scheduledStartAt,
        scheduledEndAt: params.scheduledEndAt,
        type: params.type,
        status: params.status,
        bookedById: params.bookedById,
      };
      if (params.scheduleId !== undefined) data.scheduleId = params.scheduleId;
      if (params.reason !== undefined) data.reason = params.reason;
      if (params.notes !== undefined) data.notes = params.notes;

      const created = await tx.appointment.create({
        data,
        include: appointmentInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId: params.bookedById,
          branchId: params.branchId,
          action: AuditAction.CREATE,
          entityType: 'Appointment',
          entityId: created.id,
          description: `Booked appointment ${created.appointmentNumber}.`,
          newValues: {
            appointmentNumber: created.appointmentNumber,
            doctorId: created.doctorId,
            patientId: created.patientId,
            scheduledStartAt: created.scheduledStartAt.toISOString(),
            scheduledEndAt: created.scheduledEndAt.toISOString(),
          },
        },
      });

      return created;
    });
  }

  async rescheduleInTransaction(params: {
    appointmentId: string;
    doctorId: string;
    branchId: string;
    scheduleId?: string | undefined;
    scheduledStartAt: Date;
    scheduledEndAt: Date;
    reason?: string | undefined;
    actorId: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const overlap = await tx.appointment.findFirst({
        where: {
          id: { not: params.appointmentId },
          doctorId: params.doctorId,
          status: { notIn: [AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW] },
          scheduledStartAt: { lt: params.scheduledEndAt },
          scheduledEndAt: { gt: params.scheduledStartAt },
        },
        select: { id: true },
      });

      if (overlap) {
        const conflictError = new Error('appointments_no_doctor_overlap') as Error & {
          code?: string;
        };
        conflictError.code = '23P01';
        throw conflictError;
      }

      const data: Prisma.AppointmentUncheckedUpdateInput = {
        branchId: params.branchId,
        scheduledStartAt: params.scheduledStartAt,
        scheduledEndAt: params.scheduledEndAt,
      };
      if (params.scheduleId !== undefined) data.scheduleId = params.scheduleId;
      if (params.reason !== undefined) data.reason = params.reason;

      const updated = await tx.appointment.update({
        where: { id: params.appointmentId },
        data,
        include: appointmentInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId: params.actorId,
          branchId: params.branchId,
          action: AuditAction.UPDATE,
          entityType: 'Appointment',
          entityId: updated.id,
          description: `Rescheduled appointment ${updated.appointmentNumber}.`,
          newValues: {
            scheduledStartAt: updated.scheduledStartAt.toISOString(),
            scheduledEndAt: updated.scheduledEndAt.toISOString(),
          },
        },
      });

      return updated;
    });
  }

  async updateStatus(params: {
    appointmentId: string;
    branchId: string;
    status: AppointmentStatus;
    actorId: string;
    notes?: string | undefined;
    cancellationReason?: string | undefined;
  }) {
    return prisma.$transaction(async (tx) => {
      const data: Prisma.AppointmentUncheckedUpdateInput = {
        status: params.status,
      };
      if (params.notes !== undefined) data.notes = params.notes;
      if (params.status === AppointmentStatus.CANCELLED) {
        data.cancelledById = params.actorId;
        data.cancelledAt = new Date();
        if (params.cancellationReason !== undefined) {
          data.cancellationReason = params.cancellationReason;
        }
      }

      const updated = await tx.appointment.update({
        where: { id: params.appointmentId },
        data,
        include: appointmentInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId: params.actorId,
          branchId: params.branchId,
          action: AuditAction.STATUS_CHANGE,
          entityType: 'Appointment',
          entityId: updated.id,
          description: `Changed appointment ${updated.appointmentNumber} status to ${params.status}.`,
        },
      });

      return updated;
    });
  }

  async list(query: ListAppointmentsQuery, scopedBranchIds?: string[]) {
    const where: Prisma.AppointmentWhereInput = {};

    if (query.patientId) where.patientId = query.patientId;
    if (query.doctorId) where.doctorId = query.doctorId;
    if (query.branchId) {
      where.branchId = query.branchId;
    } else if (scopedBranchIds) {
      where.branchId = { in: scopedBranchIds };
    }
    if (query.status) where.status = query.status;
    if (query.type) where.type = query.type;

    if (query.date) {
      where.scheduledStartAt = {
        gte: new Date(`${query.date}T00:00:00.000Z`),
        lte: new Date(`${query.date}T23:59:59.999Z`),
      };
    } else if (query.fromDate || query.toDate) {
      where.scheduledStartAt = {
        ...(query.fromDate ? { gte: query.fromDate } : {}),
        ...(query.toDate ? { lte: query.toDate } : {}),
      };
    }

    if (query.search) {
      where.OR = [
        { appointmentNumber: { contains: query.search, mode: 'insensitive' } },
        { patient: { firstName: { contains: query.search, mode: 'insensitive' } } },
        { patient: { lastName: { contains: query.search, mode: 'insensitive' } } },
        { patient: { patientCode: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      prisma.appointment.findMany({
        where,
        include: appointmentInclude,
        orderBy: { scheduledStartAt: 'desc' },
        skip,
        take: query.limit,
      }),
      prisma.appointment.count({ where }),
    ]);

    return { items, total };
  }
}

export const appointmentRepository = new AppointmentRepository();
