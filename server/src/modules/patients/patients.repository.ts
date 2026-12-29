import { AuditAction, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import type {
  CreatePatientInput,
  PatientAppointmentsQuery,
  SearchPatientsQuery,
  UpdatePatientInput,
} from './patients.types';

const patientInclude = {
  registeredBranch: {
    select: { id: true, code: true, name: true, city: true },
  },
} satisfies Prisma.PatientInclude;

export class PatientRepository {
  async findById(id: string) {
    return prisma.patient.findFirst({
      where: { id, deletedAt: null },
      include: patientInclude,
    });
  }

  async findOwnerUserId(id: string): Promise<string | null> {
    const patient = await prisma.patient.findFirst({
      where: { id, deletedAt: null },
      select: { userId: true },
    });
    return patient?.userId ?? null;
  }

  async findByUserId(userId: string) {
    return prisma.patient.findFirst({
      where: { userId, deletedAt: null },
      select: { id: true },
    });
  }

  async findActiveBranchById(branchId: string) {
    return prisma.branch.findFirst({
      where: { id: branchId, isActive: true },
      select: { id: true },
    });
  }

  async findUserById(userId: string) {
    return prisma.user.findFirst({
      where: { id: userId, isActive: true, deletedAt: null },
      select: { id: true },
    });
  }

  async create(input: CreatePatientInput, patientCode: string, actorId: string) {
    return prisma.$transaction(async (tx) => {
      const data: Prisma.PatientUncheckedCreateInput = {
        patientCode,
        firstName: input.firstName,
        lastName: input.lastName,
        dateOfBirth: input.dateOfBirth,
        gender: input.gender,
        phone: input.phone,
      };

      if (input.userId !== undefined) data.userId = input.userId;
      if (input.registeredBranchId !== undefined) data.registeredBranchId = input.registeredBranchId;
      if (input.bloodGroup !== undefined) data.bloodGroup = input.bloodGroup;
      if (input.email !== undefined) data.email = input.email;
      if (input.address !== undefined) data.address = input.address;
      if (input.emergencyContactName !== undefined) data.emergencyContactName = input.emergencyContactName;
      if (input.emergencyContactPhone !== undefined) data.emergencyContactPhone = input.emergencyContactPhone;
      if (input.allergies !== undefined) data.allergies = input.allergies;
      if (input.chronicConditions !== undefined) data.chronicConditions = input.chronicConditions;

      const patient = await tx.patient.create({
        data,
        include: patientInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId,
          ...(input.registeredBranchId ? { branchId: input.registeredBranchId } : {}),
          action: AuditAction.CREATE,
          entityType: 'Patient',
          entityId: patient.id,
          description: `Registered patient ${patient.patientCode} (${patient.firstName} ${patient.lastName}).`,
          newValues: { patientCode: patient.patientCode, phone: patient.phone },
        },
      });

      return patient;
    });
  }

  async update(id: string, input: UpdatePatientInput, actorId: string) {
    return prisma.$transaction(async (tx) => {
      const data: Prisma.PatientUncheckedUpdateInput = {};

      if (input.registeredBranchId !== undefined) data.registeredBranchId = input.registeredBranchId;
      if (input.firstName !== undefined) data.firstName = input.firstName;
      if (input.lastName !== undefined) data.lastName = input.lastName;
      if (input.dateOfBirth !== undefined) data.dateOfBirth = input.dateOfBirth;
      if (input.gender !== undefined) data.gender = input.gender;
      if (input.bloodGroup !== undefined) data.bloodGroup = input.bloodGroup;
      if (input.phone !== undefined) data.phone = input.phone;
      if (input.email !== undefined) data.email = input.email;
      if (input.address !== undefined) data.address = input.address;
      if (input.emergencyContactName !== undefined) data.emergencyContactName = input.emergencyContactName;
      if (input.emergencyContactPhone !== undefined) data.emergencyContactPhone = input.emergencyContactPhone;
      if (input.allergies !== undefined) data.allergies = input.allergies;
      if (input.chronicConditions !== undefined) data.chronicConditions = input.chronicConditions;
      if (input.isActive !== undefined) data.isActive = input.isActive;

      const updated = await tx.patient.update({
        where: { id },
        data,
        include: patientInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId,
          ...(updated.registeredBranchId ? { branchId: updated.registeredBranchId } : {}),
          action: AuditAction.UPDATE,
          entityType: 'Patient',
          entityId: updated.id,
          description: `Updated patient profile ${updated.patientCode}.`,
          newValues: input as unknown as Prisma.InputJsonValue,
        },
      });

      return updated;
    });
  }

  async search(query: SearchPatientsQuery) {
    const where: Prisma.PatientWhereInput = { deletedAt: null };

    if (query.patientCode) {
      where.patientCode = { contains: query.patientCode, mode: 'insensitive' };
    }
    if (query.phone) {
      where.phone = { contains: query.phone, mode: 'insensitive' };
    }
    if (query.email) {
      where.email = { contains: query.email, mode: 'insensitive' };
    }
    if (query.branchId) {
      where.registeredBranchId = query.branchId;
    }
    if (query.search) {
      where.OR = [
        { patientCode: { contains: query.search, mode: 'insensitive' } },
        { firstName: { contains: query.search, mode: 'insensitive' } },
        { lastName: { contains: query.search, mode: 'insensitive' } },
        { phone: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      prisma.patient.findMany({
        where,
        include: patientInclude,
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
        skip,
        take: query.limit,
      }),
      prisma.patient.count({ where }),
    ]);

    return { items, total };
  }

  async findAppointments(patientId: string, query: PatientAppointmentsQuery) {
    const where: Prisma.AppointmentWhereInput = { patientId };
    if (query.status) where.status = query.status;
    if (query.branchId) where.branchId = query.branchId;

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      prisma.appointment.findMany({
        where,
        include: {
          branch: { select: { id: true, code: true, name: true, city: true } },
          doctor: {
            select: {
              id: true,
              qualification: true,
              user: { select: { firstName: true, lastName: true } },
            },
          },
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

export const patientRepository = new PatientRepository();
