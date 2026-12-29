import { randomBytes } from 'node:crypto';
import { AppointmentStatus, AppointmentType, NotificationType, Prisma, RoleName } from '@prisma/client';
import { logger } from '../../config/logger';
import { AppError } from '../../utils/app-error';
import { getZonedParts, parseTimeToMinutes } from '../../utils/schedule-time';
import { notificationService } from '../notifications/notifications.service';
import { appointmentRepository, type AppointmentRepository } from './appointments.repository';
import type {
  AppointmentActorContext,
  BookAppointmentInput,
  CancelAppointmentInput,
  ListAppointmentsQuery,
  RescheduleAppointmentInput,
  UpdateAppointmentStatusInput,
} from './appointments.types';

const ALLOWED_STATUS_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  [AppointmentStatus.PENDING]: [
    AppointmentStatus.CONFIRMED,
    AppointmentStatus.CANCELLED,
    AppointmentStatus.NO_SHOW,
  ],
  [AppointmentStatus.CONFIRMED]: [
    AppointmentStatus.CHECKED_IN,
    AppointmentStatus.IN_CONSULTATION,
    AppointmentStatus.CANCELLED,
    AppointmentStatus.NO_SHOW,
  ],
  [AppointmentStatus.CHECKED_IN]: [
    AppointmentStatus.IN_CONSULTATION,
    AppointmentStatus.CANCELLED,
    AppointmentStatus.NO_SHOW,
  ],
  [AppointmentStatus.IN_CONSULTATION]: [AppointmentStatus.COMPLETED],
  [AppointmentStatus.COMPLETED]: [],
  [AppointmentStatus.CANCELLED]: [],
  [AppointmentStatus.NO_SHOW]: [],
};

function isOverlapConflict(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2004') {
    return true;
  }
  if (error instanceof Error) {
    if ('code' in error && error.code === '23P01') return true;
    if (error.message.includes('appointments_no_doctor_overlap') || error.message.includes('23P01')) {
      return true;
    }
  }
  return false;
}

export class AppointmentService {
  constructor(private readonly repository: AppointmentRepository = appointmentRepository) {}

  private generateAppointmentNumber(): string {
    const year = new Date().getUTCFullYear();
    const suffix = randomBytes(4).toString('hex').toUpperCase();
    return `APT-${year}-${suffix}`;
  }

  private async validateSlotAgainstSchedule(params: {
    doctorId: string;
    branchId: string;
    scheduleId?: string | undefined;
    scheduledStartAt: Date;
    scheduledEndAt: Date;
  }): Promise<string> {
    if (params.scheduledEndAt <= params.scheduledStartAt) {
      throw AppError.badRequest('Appointment end time must be after start time');
    }

    if (params.scheduledStartAt <= new Date()) {
      throw AppError.badRequest('Appointment must be scheduled in the future');
    }

    const durationMinutes =
      (params.scheduledEndAt.getTime() - params.scheduledStartAt.getTime()) / 60_000;
    if (durationMinutes < 5 || durationMinutes > 240) {
      throw AppError.badRequest('Appointment duration must be between 5 and 240 minutes');
    }

    const { doctor, branch, assignment } = await this.repository.findDoctorWithBranch(
      params.doctorId,
      params.branchId,
    );

    if (!doctor) {
      throw AppError.notFound('Active doctor not found');
    }
    if (!branch) {
      throw AppError.notFound('Active branch not found');
    }
    if (!assignment || !assignment.isActive) {
      throw AppError.badRequest('Doctor is not actively assigned to the selected branch');
    }

    const startLocal = getZonedParts(params.scheduledStartAt, branch.timezone);
    const endLocal = getZonedParts(params.scheduledEndAt, branch.timezone);

    if (startLocal.dateStr !== endLocal.dateStr) {
      throw AppError.badRequest('Appointment cannot span across multiple calendar days');
    }

    const schedules = await this.repository.findActiveSchedules(
      params.doctorId,
      params.branchId,
      startLocal.dayOfWeek,
    );

    const localCalendarDate = new Date(`${startLocal.dateStr}T00:00:00.000Z`);

    const matchingSchedule = schedules.find((s) => {
      if (params.scheduleId && s.id !== params.scheduleId) return false;
      if (s.effectiveFrom && localCalendarDate < s.effectiveFrom) return false;
      if (s.effectiveTo && localCalendarDate > s.effectiveTo) return false;

      const schedStart = parseTimeToMinutes(s.startTime);
      const schedEnd = parseTimeToMinutes(s.endTime);

      return (
        startLocal.minutesFromMidnight >= schedStart &&
        endLocal.minutesFromMidnight <= schedEnd
      );
    });

    if (!matchingSchedule) {
      throw AppError.badRequest(
        'Requested time slot is outside the doctor’s active schedule at this branch',
      );
    }

    return matchingSchedule.id;
  }

  private async ensureActorCanAccessAppointment(
    appointment: NonNullable<Awaited<ReturnType<AppointmentRepository['findById']>>>,
    actor: AppointmentActorContext,
  ): Promise<void> {
    if (actor.role === RoleName.ADMIN) return;

    if (actor.role === RoleName.PATIENT) {
      if (appointment.patient.userId !== actor.userId) {
        throw AppError.forbidden('You can only access your own appointments');
      }
      return;
    }

    if (actor.role === RoleName.DOCTOR) {
      if (appointment.doctor.userId !== actor.userId) {
        throw AppError.forbidden('You can only access your own appointments');
      }
      return;
    }

    if (actor.role === RoleName.RECEPTIONIST) {
      const allowed = await this.repository.hasBranchAccess(actor.userId, appointment.branchId);
      if (!allowed) {
        throw AppError.forbidden('You do not have access to this branch');
      }
      return;
    }

    throw AppError.forbidden('You do not have permission to access this appointment');
  }

  async bookAppointment(input: BookAppointmentInput, actor: AppointmentActorContext) {
    let resolvedPatientId = input.patientId;

    if (actor.role === RoleName.PATIENT) {
      const patient = await this.repository.findPatientByUserId(actor.userId);
      if (!patient) {
        throw AppError.badRequest('Patient profile not found for current user');
      }
      if (input.patientId && input.patientId !== patient.id) {
        throw AppError.forbidden('Patients may only book appointments for themselves');
      }
      resolvedPatientId = patient.id;
    } else {
      if (!resolvedPatientId) {
        throw AppError.badRequest('patientId is required when booking on behalf of a patient');
      }
      const patient = await this.repository.findPatientById(resolvedPatientId);
      if (!patient) {
        throw AppError.notFound('Active patient not found');
      }
    }

    if (actor.role === RoleName.RECEPTIONIST) {
      const hasAccess = await this.repository.hasBranchAccess(actor.userId, input.branchId);
      if (!hasAccess) {
        throw AppError.forbidden('You do not have access to book appointments at this branch');
      }
    }

    const matchedScheduleId = await this.validateSlotAgainstSchedule({
      doctorId: input.doctorId,
      branchId: input.branchId,
      scheduleId: input.scheduleId,
      scheduledStartAt: input.scheduledStartAt,
      scheduledEndAt: input.scheduledEndAt,
    });

    const initialStatus =
      actor.role === RoleName.PATIENT
        ? AppointmentStatus.PENDING
        : AppointmentStatus.CONFIRMED;

    try {
      const created = await this.repository.createInTransaction({
        appointmentNumber: this.generateAppointmentNumber(),
        patientId: resolvedPatientId,
        doctorId: input.doctorId,
        branchId: input.branchId,
        scheduleId: matchedScheduleId,
        scheduledStartAt: input.scheduledStartAt,
        scheduledEndAt: input.scheduledEndAt,
        type: input.type ?? AppointmentType.IN_PERSON,
        status: initialStatus,
        reason: input.reason,
        notes: input.notes,
        bookedById: actor.userId,
      });

      if (created.patient.userId && created.status === AppointmentStatus.CONFIRMED) {
        await this.notifySafely({
          userId: created.patient.userId,
          branchId: created.branchId,
          type: NotificationType.APPOINTMENT_STATUS,
          title: 'Appointment Confirmed',
          message: `Appointment ${created.appointmentNumber} at ${created.branch.name} is confirmed for ${created.scheduledStartAt.toISOString()}.`,
          entityId: created.id,
        });
      }

      return created;
    } catch (error) {
      if (isOverlapConflict(error)) {
        throw AppError.conflict('Doctor already has an overlapping appointment in this time slot');
      }
      throw error;
    }
  }

  async getAppointmentById(appointmentId: string, actor: AppointmentActorContext) {
    const appointment = await this.repository.findById(appointmentId);
    if (!appointment) {
      throw AppError.notFound('Appointment not found');
    }

    await this.ensureActorCanAccessAppointment(appointment, actor);
    return appointment;
  }

  async confirmAppointment(appointmentId: string, actor: AppointmentActorContext) {
    const appointment = await this.repository.findById(appointmentId);
    if (!appointment) {
      throw AppError.notFound('Appointment not found');
    }

    await this.ensureActorCanAccessAppointment(appointment, actor);

    if (appointment.status !== AppointmentStatus.PENDING) {
      throw AppError.badRequest(
        `Only PENDING appointments can be confirmed (current status: ${appointment.status})`,
      );
    }

    const confirmed = await this.repository.updateStatus({
      appointmentId,
      branchId: appointment.branchId,
      status: AppointmentStatus.CONFIRMED,
      actorId: actor.userId,
    });

    if (confirmed.patient.userId) {
      await this.notifySafely({
        userId: confirmed.patient.userId,
        branchId: confirmed.branchId,
        type: NotificationType.APPOINTMENT_STATUS,
        title: 'Appointment Confirmed',
        message: `Appointment ${confirmed.appointmentNumber} at ${confirmed.branch.name} has been confirmed.`,
        entityId: confirmed.id,
      });
    }

    return confirmed;
  }

  private async notifySafely(params: {
    userId: string;
    branchId: string;
    type: NotificationType;
    title: string;
    message: string;
    entityId: string;
  }): Promise<void> {
    try {
      await notificationService.createAndDispatch({
        userId: params.userId,
        branchId: params.branchId,
        type: params.type,
        title: params.title,
        message: params.message,
        entityType: 'Appointment',
        entityId: params.entityId,
        simulateEmail: true,
      });
    } catch (error) {
      logger.warn({ err: error, entityId: params.entityId }, 'Post-commit appointment notification failed');
    }
  }

  async rescheduleAppointment(
    appointmentId: string,
    input: RescheduleAppointmentInput,
    actor: AppointmentActorContext,
  ) {
    const appointment = await this.repository.findById(appointmentId);
    if (!appointment) {
      throw AppError.notFound('Appointment not found');
    }

    await this.ensureActorCanAccessAppointment(appointment, actor);

    if (
      appointment.status === AppointmentStatus.COMPLETED ||
      appointment.status === AppointmentStatus.CANCELLED ||
      appointment.status === AppointmentStatus.NO_SHOW
    ) {
      throw AppError.badRequest(
        `Cannot reschedule an appointment with status ${appointment.status}`,
      );
    }

    const targetBranchId = input.branchId ?? appointment.branchId;
    if (actor.role === RoleName.RECEPTIONIST && targetBranchId !== appointment.branchId) {
      const hasAccess = await this.repository.hasBranchAccess(actor.userId, targetBranchId);
      if (!hasAccess) {
        throw AppError.forbidden('You do not have access to the target branch');
      }
    }

    const matchedScheduleId = await this.validateSlotAgainstSchedule({
      doctorId: appointment.doctorId,
      branchId: targetBranchId,
      scheduleId: input.scheduleId,
      scheduledStartAt: input.scheduledStartAt,
      scheduledEndAt: input.scheduledEndAt,
    });

    try {
      return await this.repository.rescheduleInTransaction({
        appointmentId,
        doctorId: appointment.doctorId,
        branchId: targetBranchId,
        scheduleId: matchedScheduleId,
        scheduledStartAt: input.scheduledStartAt,
        scheduledEndAt: input.scheduledEndAt,
        reason: input.reason,
        actorId: actor.userId,
      });
    } catch (error) {
      if (isOverlapConflict(error)) {
        throw AppError.conflict('Doctor already has an overlapping appointment in this time slot');
      }
      throw error;
    }
  }

  async cancelAppointment(
    appointmentId: string,
    input: CancelAppointmentInput,
    actor: AppointmentActorContext,
  ) {
    const appointment = await this.repository.findById(appointmentId);
    if (!appointment) {
      throw AppError.notFound('Appointment not found');
    }

    await this.ensureActorCanAccessAppointment(appointment, actor);

    if (
      appointment.status === AppointmentStatus.COMPLETED ||
      appointment.status === AppointmentStatus.CANCELLED ||
      appointment.status === AppointmentStatus.NO_SHOW
    ) {
      throw AppError.badRequest(
        `Cannot cancel an appointment with status ${appointment.status}`,
      );
    }

    const cancelled = await this.repository.updateStatus({
      appointmentId,
      branchId: appointment.branchId,
      status: AppointmentStatus.CANCELLED,
      actorId: actor.userId,
      cancellationReason: input.cancellationReason,
    });

    if (cancelled.patient.userId) {
      await this.notifySafely({
        userId: cancelled.patient.userId,
        branchId: cancelled.branchId,
        type: NotificationType.APPOINTMENT_STATUS,
        title: 'Appointment Cancelled',
        message: `Appointment ${cancelled.appointmentNumber} at ${cancelled.branch.name} has been cancelled.`,
        entityId: cancelled.id,
      });
    }

    return cancelled;
  }

  async updateAppointmentStatus(
    appointmentId: string,
    input: UpdateAppointmentStatusInput,
    actor: AppointmentActorContext,
  ) {
    const appointment = await this.repository.findById(appointmentId);
    if (!appointment) {
      throw AppError.notFound('Appointment not found');
    }

    await this.ensureActorCanAccessAppointment(appointment, actor);

    const allowedNext = ALLOWED_STATUS_TRANSITIONS[appointment.status];
    if (!allowedNext.includes(input.status)) {
      throw AppError.badRequest(
        `Invalid status transition from ${appointment.status} to ${input.status}`,
      );
    }

    return this.repository.updateStatus({
      appointmentId,
      branchId: appointment.branchId,
      status: input.status,
      actorId: actor.userId,
      notes: input.notes,
    });
  }

  async listAppointments(query: ListAppointmentsQuery, actor: AppointmentActorContext) {
    const effectiveQuery: ListAppointmentsQuery = { ...query };
    let scopedBranchIds: string[] | undefined;

    if (actor.role === RoleName.PATIENT) {
      const patient = await this.repository.findPatientByUserId(actor.userId);
      if (!patient) {
        return {
          items: [],
          meta: { page: query.page, limit: query.limit, total: 0, totalPages: 0 },
        };
      }
      if (query.patientId && query.patientId !== patient.id) {
        throw AppError.forbidden('Patients may only view their own appointments');
      }
      effectiveQuery.patientId = patient.id;
    } else if (actor.role === RoleName.DOCTOR) {
      const doctor = await this.repository.findDoctorByUserId(actor.userId);
      if (!doctor) {
        throw AppError.forbidden('Doctor profile not found for current user');
      }
      if (query.doctorId && query.doctorId !== doctor.id) {
        throw AppError.forbidden('Doctors may only view their own appointments');
      }
      effectiveQuery.doctorId = doctor.id;
    } else if (actor.role === RoleName.RECEPTIONIST) {
      if (query.branchId) {
        const hasAccess = await this.repository.hasBranchAccess(actor.userId, query.branchId);
        if (!hasAccess) {
          throw AppError.forbidden('You do not have access to this branch');
        }
      } else {
        scopedBranchIds = await this.repository.getUserBranchIds(actor.userId);
      }
    }

    const { items, total } = await this.repository.list(effectiveQuery, scopedBranchIds);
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
}

export const appointmentService = new AppointmentService();
