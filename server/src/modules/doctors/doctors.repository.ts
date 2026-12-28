import { AuditAction, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import type {
  AssignDoctorBranchInput,
  CreateDoctorInput,
  CreateDoctorScheduleInput,
  CreateSpecializationInput,
  DoctorAppointmentsQuery,
  ListDoctorsQuery,
  UpdateDoctorInput,
  UpdateDoctorScheduleInput,
  UpdateSpecializationInput,
} from './doctors.types';

const doctorInclude = {
  user: {
    select: {
      id: true,
      email: true,
      phone: true,
      firstName: true,
      lastName: true,
      isActive: true,
    },
  },
  specializations: {
    include: {
      specialization: {
        select: { id: true, code: true, name: true },
      },
    },
  },
  branches: {
    where: { isActive: true },
    include: {
      branch: {
        select: { id: true, code: true, name: true, city: true, timezone: true },
      },
    },
  },
} satisfies Prisma.DoctorInclude;

export class DoctorRepository {
  async listSpecializations(includeInactive = false) {
    return prisma.specialization.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async findSpecializationById(id: string) {
    return prisma.specialization.findUnique({ where: { id } });
  }

  async findSpecializationByCodeOrName(code: string, name: string) {
    return prisma.specialization.findFirst({
      where: {
        OR: [{ code }, { name: { equals: name, mode: 'insensitive' } }],
      },
    });
  }

  async createSpecialization(input: CreateSpecializationInput) {
    return prisma.specialization.create({
      data: {
        code: input.code,
        name: input.name,
        ...(input.description !== undefined ? { description: input.description } : {}),
      },
    });
  }

  async updateSpecialization(id: string, input: UpdateSpecializationInput) {
    const data: Prisma.SpecializationUpdateInput = {};
    if (input.name !== undefined) data.name = input.name;
    if (input.description !== undefined) data.description = input.description;
    if (input.isActive !== undefined) data.isActive = input.isActive;
    return prisma.specialization.update({ where: { id }, data });
  }

  async findUserWithRole(userId: string) {
    return prisma.user.findFirst({
      where: { id: userId, isActive: true, deletedAt: null },
      include: { role: { select: { name: true } } },
    });
  }

  async findById(id: string) {
    return prisma.doctor.findUnique({
      where: { id },
      include: doctorInclude,
    });
  }

  async findOwnerUserId(id: string): Promise<string | null> {
    const doc = await prisma.doctor.findUnique({
      where: { id },
      select: { userId: true },
    });
    return doc?.userId ?? null;
  }

  async findByUserIdOrLicense(userId: string, licenseNumber: string) {
    return prisma.doctor.findFirst({
      where: { OR: [{ userId }, { licenseNumber }] },
    });
  }

  async createDoctor(input: CreateDoctorInput, actorId: string) {
    return prisma.$transaction(async (tx) => {
      const doctor = await tx.doctor.create({
        data: {
          userId: input.userId,
          licenseNumber: input.licenseNumber,
          qualification: input.qualification,
          yearsExperience: input.yearsExperience,
          consultationFee: new Prisma.Decimal(input.consultationFee),
          ...(input.bio !== undefined ? { bio: input.bio } : {}),
          specializations: {
            create: input.specializationIds.map((specId, idx) => ({
              specializationId: specId,
              isPrimary: input.primarySpecializationId
                ? specId === input.primarySpecializationId
                : idx === 0,
            })),
          },
          ...(input.branchAssignments && input.branchAssignments.length > 0
            ? {
                branches: {
                  create: input.branchAssignments.map((b) => ({
                    branchId: b.branchId,
                    ...(b.roomNumber !== undefined ? { roomNumber: b.roomNumber } : {}),
                    ...(b.consultationFee !== undefined
                      ? { consultationFee: new Prisma.Decimal(b.consultationFee) }
                      : {}),
                  })),
                },
              }
            : {}),
        },
        include: doctorInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId,
          action: AuditAction.CREATE,
          entityType: 'Doctor',
          entityId: doctor.id,
          description: `Created doctor profile (${doctor.licenseNumber}).`,
        },
      });

      return doctor;
    });
  }

  async updateDoctor(id: string, input: UpdateDoctorInput, actorId: string) {
    return prisma.$transaction(async (tx) => {
      const data: Prisma.DoctorUpdateInput = {};
      if (input.qualification !== undefined) data.qualification = input.qualification;
      if (input.bio !== undefined) data.bio = input.bio;
      if (input.yearsExperience !== undefined) data.yearsExperience = input.yearsExperience;
      if (input.consultationFee !== undefined) {
        data.consultationFee = new Prisma.Decimal(input.consultationFee);
      }
      if (input.isActive !== undefined) data.isActive = input.isActive;

      if (input.specializationIds) {
        await tx.doctorSpecialization.deleteMany({ where: { doctorId: id } });
        await tx.doctorSpecialization.createMany({
          data: input.specializationIds.map((specId, idx) => ({
            doctorId: id,
            specializationId: specId,
            isPrimary: input.primarySpecializationId
              ? specId === input.primarySpecializationId
              : idx === 0,
          })),
        });
      }

      const updated = await tx.doctor.update({
        where: { id },
        data,
        include: doctorInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId,
          action: AuditAction.UPDATE,
          entityType: 'Doctor',
          entityId: updated.id,
          description: `Updated doctor profile (${updated.licenseNumber}).`,
        },
      });

      return updated;
    });
  }

  async list(query: ListDoctorsQuery) {
    const where: Prisma.DoctorWhereInput = {};
    if (!query.includeInactive) {
      where.isActive = true;
    }
    if (query.branchId) {
      where.branches = { some: { branchId: query.branchId, isActive: true } };
    }
    if (query.specializationId) {
      where.specializations = { some: { specializationId: query.specializationId } };
    }
    if (query.search) {
      where.OR = [
        { licenseNumber: { contains: query.search, mode: 'insensitive' } },
        { qualification: { contains: query.search, mode: 'insensitive' } },
        { user: { firstName: { contains: query.search, mode: 'insensitive' } } },
        { user: { lastName: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      prisma.doctor.findMany({
        where,
        include: doctorInclude,
        orderBy: { user: { lastName: 'asc' } },
        skip,
        take: query.limit,
      }),
      prisma.doctor.count({ where }),
    ]);

    return { items, total };
  }

  async findBranchById(branchId: string) {
    return prisma.branch.findFirst({
      where: { id: branchId, isActive: true },
    });
  }

  async findDoctorBranch(doctorId: string, branchId: string) {
    return prisma.doctorBranch.findUnique({
      where: { doctorId_branchId: { doctorId, branchId } },
    });
  }

  async assignBranch(doctorId: string, input: AssignDoctorBranchInput, actorId: string) {
    return prisma.$transaction(async (tx) => {
      const assignment = await tx.doctorBranch.upsert({
        where: { doctorId_branchId: { doctorId, branchId: input.branchId } },
        update: {
          isActive: true,
          ...(input.roomNumber !== undefined ? { roomNumber: input.roomNumber } : {}),
          ...(input.consultationFee !== undefined
            ? { consultationFee: new Prisma.Decimal(input.consultationFee) }
            : {}),
        },
        create: {
          doctorId,
          branchId: input.branchId,
          ...(input.roomNumber !== undefined ? { roomNumber: input.roomNumber } : {}),
          ...(input.consultationFee !== undefined
            ? { consultationFee: new Prisma.Decimal(input.consultationFee) }
            : {}),
        },
        include: {
          branch: { select: { id: true, code: true, name: true, city: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          branchId: input.branchId,
          action: AuditAction.ACCESS_CHANGE,
          entityType: 'DoctorBranch',
          entityId: assignment.id,
          description: `Assigned doctor ${doctorId} to branch ${input.branchId}.`,
        },
      });

      return assignment;
    });
  }

  async deactivateBranch(doctorId: string, branchId: string, actorId: string) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.doctorBranch.findUnique({
        where: { doctorId_branchId: { doctorId, branchId } },
      });
      if (!existing || !existing.isActive) return null;

      const updated = await tx.doctorBranch.update({
        where: { id: existing.id },
        data: { isActive: false },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          branchId,
          action: AuditAction.ACCESS_CHANGE,
          entityType: 'DoctorBranch',
          entityId: updated.id,
          description: `Deactivated doctor ${doctorId} at branch ${branchId}.`,
        },
      });

      return updated;
    });
  }

  async listSchedules(doctorId: string, branchId?: string, dayOfWeek?: number) {
    return prisma.doctorSchedule.findMany({
      where: {
        doctorId,
        isActive: true,
        ...(branchId ? { branchId } : {}),
        ...(dayOfWeek !== undefined ? { dayOfWeek } : {}),
      },
      include: {
        branch: { select: { id: true, code: true, name: true, timezone: true } },
      },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }

  async findScheduleById(scheduleId: string, doctorId: string) {
    return prisma.doctorSchedule.findFirst({
      where: { id: scheduleId, doctorId },
    });
  }

  async hasBranchAccess(userId: string, branchId: string): Promise<boolean> {
    const access = await prisma.userBranchAccess.findUnique({
      where: { userId_branchId: { userId, branchId } },
      select: { revokedAt: true, branch: { select: { isActive: true } } },
    });
    return Boolean(access && access.revokedAt === null && access.branch.isActive);
  }

  async findActiveSchedulesForDay(doctorId: string, dayOfWeek: number, excludeScheduleId?: string) {
    return prisma.doctorSchedule.findMany({
      where: {
        doctorId,
        dayOfWeek,
        isActive: true,
        ...(excludeScheduleId ? { id: { not: excludeScheduleId } } : {}),
      },
    });
  }

  async createSchedule(doctorId: string, input: CreateDoctorScheduleInput, actorId: string) {
    return prisma.$transaction(async (tx) => {
      const schedule = await tx.doctorSchedule.create({
        data: {
          doctorId,
          branchId: input.branchId,
          dayOfWeek: input.dayOfWeek,
          startTime: input.startTime,
          endTime: input.endTime,
          slotDurationMinutes: input.slotDurationMinutes,
          ...(input.roomNumber !== undefined ? { roomNumber: input.roomNumber } : {}),
          ...(input.effectiveFrom !== undefined ? { effectiveFrom: input.effectiveFrom } : {}),
          ...(input.effectiveTo !== undefined ? { effectiveTo: input.effectiveTo } : {}),
        },
        include: {
          branch: { select: { id: true, code: true, name: true, timezone: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          branchId: input.branchId,
          action: AuditAction.CREATE,
          entityType: 'DoctorSchedule',
          entityId: schedule.id,
          description: `Created schedule for doctor ${doctorId} on day ${input.dayOfWeek}.`,
        },
      });

      return schedule;
    });
  }

  async updateSchedule(scheduleId: string, input: UpdateDoctorScheduleInput, actorId: string) {
    return prisma.$transaction(async (tx) => {
      const data: Prisma.DoctorScheduleUpdateInput = {};
      if (input.startTime !== undefined) data.startTime = input.startTime;
      if (input.endTime !== undefined) data.endTime = input.endTime;
      if (input.slotDurationMinutes !== undefined) {
        data.slotDurationMinutes = input.slotDurationMinutes;
      }
      if (input.roomNumber !== undefined) data.roomNumber = input.roomNumber;
      if (input.effectiveFrom !== undefined) data.effectiveFrom = input.effectiveFrom;
      if (input.effectiveTo !== undefined) data.effectiveTo = input.effectiveTo;
      if (input.isActive !== undefined) data.isActive = input.isActive;

      const updated = await tx.doctorSchedule.update({
        where: { id: scheduleId },
        data,
        include: {
          branch: { select: { id: true, code: true, name: true, timezone: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          branchId: updated.branchId,
          action: AuditAction.UPDATE,
          entityType: 'DoctorSchedule',
          entityId: updated.id,
          description: `Updated doctor schedule ${updated.id}.`,
        },
      });

      return updated;
    });
  }

  async findDoctorAppointmentsInRange(doctorId: string, startUtc: Date, endUtc: Date) {
    return prisma.appointment.findMany({
      where: {
        doctorId,
        status: { notIn: ['CANCELLED', 'NO_SHOW'] },
        scheduledStartAt: { lt: endUtc },
        scheduledEndAt: { gt: startUtc },
      },
      select: {
        scheduledStartAt: true,
        scheduledEndAt: true,
      },
    });
  }

  async findAppointments(doctorId: string, query: DoctorAppointmentsQuery) {
    const where: Prisma.AppointmentWhereInput = { doctorId };
    if (query.branchId) where.branchId = query.branchId;
    if (query.status) where.status = query.status;
    if (query.date) {
      const start = new Date(`${query.date}T00:00:00.000Z`);
      const end = new Date(`${query.date}T23:59:59.999Z`);
      where.scheduledStartAt = { gte: start, lte: end };
    }

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      prisma.appointment.findMany({
        where,
        include: {
          branch: { select: { id: true, code: true, name: true } },
          patient: { select: { id: true, patientCode: true, firstName: true, lastName: true } },
        },
        orderBy: { scheduledStartAt: 'desc' },
        skip,
        take: query.limit,
      }),
      prisma.appointment.count({ where }),
    ]);

    return { items, total };
  }
}

export const doctorRepository = new DoctorRepository();
