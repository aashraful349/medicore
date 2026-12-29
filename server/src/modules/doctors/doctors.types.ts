import type { AppointmentStatus } from '@prisma/client';

export interface CreateSpecializationInput {
  code: string;
  name: string;
  description?: string | undefined;
}

export interface UpdateSpecializationInput {
  name?: string | undefined;
  description?: string | null | undefined;
  isActive?: boolean | undefined;
}

export interface CreateDoctorInput {
  userId: string;
  licenseNumber: string;
  qualification: string;
  bio?: string | undefined;
  yearsExperience: number;
  consultationFee: string;
  specializationIds: string[];
  primarySpecializationId?: string | undefined;
  branchAssignments?: Array<{
    branchId: string;
    roomNumber?: string | undefined;
    consultationFee?: string | undefined;
  }> | undefined;
}

export interface UpdateDoctorInput {
  qualification?: string | undefined;
  bio?: string | null | undefined;
  yearsExperience?: number | undefined;
  consultationFee?: string | undefined;
  isActive?: boolean | undefined;
  specializationIds?: string[] | undefined;
  primarySpecializationId?: string | undefined;
}

export interface AssignDoctorBranchInput {
  branchId: string;
  roomNumber?: string | undefined;
  consultationFee?: string | undefined;
}

export interface CreateDoctorScheduleInput {
  branchId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
  roomNumber?: string | undefined;
  effectiveFrom?: Date | undefined;
  effectiveTo?: Date | undefined;
}

export interface UpdateDoctorScheduleInput {
  startTime?: string | undefined;
  endTime?: string | undefined;
  slotDurationMinutes?: number | undefined;
  roomNumber?: string | null | undefined;
  effectiveFrom?: Date | null | undefined;
  effectiveTo?: Date | null | undefined;
  isActive?: boolean | undefined;
}

export interface ListDoctorsQuery {
  search?: string | undefined;
  branchId?: string | undefined;
  specializationId?: string | undefined;
  includeInactive?: boolean | undefined;
  page: number;
  limit: number;
}

export interface DoctorAvailabilityQuery {
  branchId: string;
  date: string; // YYYY-MM-DD
}

export interface DoctorAppointmentsQuery {
  branchId?: string | undefined;
  status?: AppointmentStatus | undefined;
  date?: string | undefined;
  page: number;
  limit: number;
}

export interface AvailabilitySlot {
  scheduleId: string;
  startTime: string;
  endTime: string;
  startAt: string;
  endAt: string;
  roomNumber: string | null;
}
