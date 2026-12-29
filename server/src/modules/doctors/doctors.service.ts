import { RoleName } from '@prisma/client';
import { AppError } from '../../utils/app-error';
import {
  formatMinutesToTime,
  parseTimeToMinutes,
  zonedDateTimeToUtc,
} from '../../utils/schedule-time';
import { doctorRepository, type DoctorRepository } from './doctors.repository';
import type {
  AssignDoctorBranchInput,
  AvailabilitySlot,
  CreateDoctorInput,
  CreateDoctorScheduleInput,
  CreateSpecializationInput,
  DoctorAppointmentsQuery,
  DoctorAvailabilityQuery,
  ListDoctorsQuery,
  UpdateDoctorInput,
  UpdateDoctorScheduleInput,
  UpdateSpecializationInput,
} from './doctors.types';

export class DoctorService {
  constructor(private readonly repository: DoctorRepository = doctorRepository) {}

  async listSpecializations(includeInactive = false) {
    return this.repository.listSpecializations(includeInactive);
  }

  async createSpecialization(input: CreateSpecializationInput) {
    const existing = await this.repository.findSpecializationByCodeOrName(input.code, input.name);
    if (existing) {
      throw AppError.conflict('Specialization with this code or name already exists');
    }
    return this.repository.createSpecialization(input);
  }

  async updateSpecialization(id: string, input: UpdateSpecializationInput) {
    const existing = await this.repository.findSpecializationById(id);
    if (!existing) {
      throw AppError.notFound('Specialization not found');
    }
    return this.repository.updateSpecialization(id, input);
  }

  async createDoctor(input: CreateDoctorInput, actorId: string) {
    const user = await this.repository.findUserWithRole(input.userId);
    if (!user) {
      throw AppError.badRequest('User account not found or inactive');
    }
    if (user.role.name !== RoleName.DOCTOR) {
      throw AppError.badRequest('User account must have the DOCTOR role');
    }

    const existing = await this.repository.findByUserIdOrLicense(
      input.userId,
      input.licenseNumber,
    );
    if (existing) {
      throw AppError.conflict('Doctor profile already exists for this user or license number');
    }

    return this.repository.createDoctor(input, actorId);
  }

  async getDoctorById(doctorId: string) {
    const doctor = await this.repository.findById(doctorId);
    if (!doctor) {
      throw AppError.notFound('Doctor not found');
    }
    return doctor;
  }

  async updateDoctor(doctorId: string, input: UpdateDoctorInput, actorId: string) {
    const existing = await this.repository.findById(doctorId);
    if (!existing) {
      throw AppError.notFound('Doctor not found');
    }
    return this.repository.updateDoctor(doctorId, input, actorId);
  }

  async listDoctors(query: ListDoctorsQuery, callerRole: string) {
    const effectiveQuery: ListDoctorsQuery = {
      ...query,
      includeInactive: callerRole === RoleName.ADMIN ? Boolean(query.includeInactive) : false,
    };

    const { items, total } = await this.repository.list(effectiveQuery);
    return {
      items,
      meta: {
        page: effectiveQuery.page,
        limit: effectiveQuery.limit,
        total,
        totalPages: Math.ceil(total / effectiveQuery.limit),
      },
    };
  }

  async assignBranch(doctorId: string, input: AssignDoctorBranchInput, actorId: string) {
    const doctor = await this.repository.findById(doctorId);
    if (!doctor || !doctor.isActive) {
      throw AppError.notFound('Active doctor not found');
    }

    const branch = await this.repository.findBranchById(input.branchId);
    if (!branch) {
      throw AppError.notFound('Active branch not found');
    }

    return this.repository.assignBranch(doctorId, input, actorId);
  }

  async removeBranch(doctorId: string, branchId: string, actorId: string) {
    const removed = await this.repository.deactivateBranch(doctorId, branchId, actorId);
    if (!removed) {
      throw AppError.notFound('Active doctor-branch assignment not found');
    }
    return removed;
  }

  async listSchedules(doctorId: string, branchId?: string, dayOfWeek?: number) {
    const doctor = await this.repository.findById(doctorId);
    if (!doctor) {
      throw AppError.notFound('Doctor not found');
    }
    return this.repository.listSchedules(doctorId, branchId, dayOfWeek);
  }

  async createSchedule(doctorId: string, input: CreateDoctorScheduleInput, actorId: string) {
    const doctor = await this.repository.findById(doctorId);
    if (!doctor || !doctor.isActive) {
      throw AppError.notFound('Active doctor not found');
    }

    const assignment = await this.repository.findDoctorBranch(doctorId, input.branchId);
    if (!assignment || !assignment.isActive) {
      throw AppError.badRequest('Doctor is not actively assigned to this branch');
    }

    // Prevent overlapping schedules for the same doctor on the same weekday across all branches
    const existingForDay = await this.repository.findActiveSchedulesForDay(doctorId, input.dayOfWeek);
    const hasOverlap = existingForDay.some(
      (s) => input.startTime < s.endTime && input.endTime > s.startTime,
    );
    if (hasOverlap) {
      throw AppError.conflict(
        'Doctor already has an overlapping schedule on this day of the week',
      );
    }

    return this.repository.createSchedule(doctorId, input, actorId);
  }

  async updateSchedule(
    doctorId: string,
    scheduleId: string,
    input: UpdateDoctorScheduleInput,
    actorId: string,
    actorRole: string = RoleName.ADMIN,
  ) {
    const existing = await this.repository.findScheduleById(scheduleId, doctorId);
    if (!existing) {
      throw AppError.notFound('Doctor schedule not found');
    }

    if (actorRole !== RoleName.ADMIN) {
      const allowed = await this.repository.hasBranchAccess(actorId, existing.branchId);
      if (!allowed) {
        throw AppError.forbidden('You do not have access to modify schedules for this branch');
      }
    }

    const nextStart = input.startTime ?? existing.startTime;
    const nextEnd = input.endTime ?? existing.endTime;
    if (nextStart >= nextEnd) {
      throw AppError.badRequest('startTime must be earlier than endTime');
    }

    if (input.isActive !== false) {
      const otherSchedules = await this.repository.findActiveSchedulesForDay(
        doctorId,
        existing.dayOfWeek,
        scheduleId,
      );
      const hasOverlap = otherSchedules.some(
        (s) => nextStart < s.endTime && nextEnd > s.startTime,
      );
      if (hasOverlap) {
        throw AppError.conflict('Updated schedule overlaps with another active schedule');
      }
    }

    return this.repository.updateSchedule(scheduleId, input, actorId);
  }

  async getAvailability(doctorId: string, query: DoctorAvailabilityQuery): Promise<AvailabilitySlot[]> {
    const doctor = await this.repository.findById(doctorId);
    if (!doctor || !doctor.isActive) {
      throw AppError.notFound('Active doctor not found');
    }

    const branch = await this.repository.findBranchById(query.branchId);
    if (!branch) {
      throw AppError.notFound('Active branch not found');
    }

    const assignment = await this.repository.findDoctorBranch(doctorId, query.branchId);
    if (!assignment || !assignment.isActive) {
      throw AppError.badRequest('Doctor does not practice at the selected branch');
    }

    const targetDate = new Date(`${query.date}T00:00:00.000Z`);
    const dayOfWeek = targetDate.getUTCDay();

    const schedules = await this.repository.listSchedules(doctorId, query.branchId, dayOfWeek);
    const activeSchedules = schedules.filter((s) => {
      if (s.effectiveFrom && targetDate < s.effectiveFrom) return false;
      if (s.effectiveTo && targetDate > s.effectiveTo) return false;
      return true;
    });

    if (activeSchedules.length === 0) {
      return [];
    }

    const dayStartUtc = zonedDateTimeToUtc(query.date, '00:00', branch.timezone);
    const dayEndUtc = new Date(dayStartUtc.getTime() + 24 * 60 * 60 * 1_000);
    const existingAppointments = await this.repository.findDoctorAppointmentsInRange(
      doctorId,
      dayStartUtc,
      dayEndUtc,
    );

    const slots: AvailabilitySlot[] = [];

    for (const schedule of activeSchedules) {
      const startMin = parseTimeToMinutes(schedule.startTime);
      const endMin = parseTimeToMinutes(schedule.endTime);

      for (
        let cursor = startMin;
        cursor + schedule.slotDurationMinutes <= endMin;
        cursor += schedule.slotDurationMinutes
      ) {
        const slotStartStr = formatMinutesToTime(cursor);
        const slotEndStr = formatMinutesToTime(cursor + schedule.slotDurationMinutes);
        const slotStartUtc = zonedDateTimeToUtc(query.date, slotStartStr, branch.timezone);
        const slotEndUtc = zonedDateTimeToUtc(query.date, slotEndStr, branch.timezone);

        const isBooked = existingAppointments.some(
          (appt) => appt.scheduledStartAt < slotEndUtc && appt.scheduledEndAt > slotStartUtc,
        );

        if (!isBooked) {
          slots.push({
            scheduleId: schedule.id,
            startTime: slotStartStr,
            endTime: slotEndStr,
            startAt: slotStartUtc.toISOString(),
            endAt: slotEndUtc.toISOString(),
            roomNumber: schedule.roomNumber ?? assignment.roomNumber,
          });
        }
      }
    }

    return slots;
  }

  async getDoctorAppointments(doctorId: string, query: DoctorAppointmentsQuery) {
    const doctor = await this.repository.findById(doctorId);
    if (!doctor) {
      throw AppError.notFound('Doctor not found');
    }

    const { items, total } = await this.repository.findAppointments(doctorId, query);
    return {
      items,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }
}

export const doctorService = new DoctorService();
