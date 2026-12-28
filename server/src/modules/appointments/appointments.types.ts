import type { AppointmentStatus, AppointmentType } from '@prisma/client';

export interface BookAppointmentInput {
  patientId?: string | undefined;
  doctorId: string;
  branchId: string;
  scheduleId?: string | undefined;
  scheduledStartAt: Date;
  scheduledEndAt: Date;
  type?: AppointmentType | undefined;
  reason?: string | undefined;
  notes?: string | undefined;
}

export interface RescheduleAppointmentInput {
  scheduledStartAt: Date;
  scheduledEndAt: Date;
  branchId?: string | undefined;
  scheduleId?: string | undefined;
  reason?: string | undefined;
}

export interface CancelAppointmentInput {
  cancellationReason: string;
}

export interface UpdateAppointmentStatusInput {
  status: AppointmentStatus;
  notes?: string | undefined;
}

export interface ListAppointmentsQuery {
  patientId?: string | undefined;
  doctorId?: string | undefined;
  branchId?: string | undefined;
  status?: AppointmentStatus | undefined;
  type?: AppointmentType | undefined;
  date?: string | undefined;
  fromDate?: Date | undefined;
  toDate?: Date | undefined;
  search?: string | undefined;
  page: number;
  limit: number;
}

export interface AppointmentActorContext {
  userId: string;
  role: string;
}
