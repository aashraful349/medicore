import type { AppointmentStatus } from './patient.types';

export interface SpecializationItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
}

export interface DoctorBranchAssignment {
  id: string;
  doctorId: string;
  branchId: string;
  roomNumber: string | null;
  consultationFee: string | null;
  isActive: boolean;
  branch: {
    id: string;
    code: string;
    name: string;
    city: string;
    timezone: string;
  };
}

export interface DoctorRecord {
  id: string;
  userId: string;
  licenseNumber: string;
  qualification: string;
  bio: string | null;
  yearsExperience: number;
  consultationFee: string;
  isActive: boolean;
  user: {
    id: string;
    email: string;
    phone: string | null;
    firstName: string;
    lastName: string;
    isActive: boolean;
  };
  specializations: Array<{
    id: string;
    isPrimary: boolean;
    specialization: {
      id: string;
      code: string;
      name: string;
    };
  }>;
  branches: DoctorBranchAssignment[];
}

export interface DoctorScheduleRecord {
  id: string;
  doctorId: string;
  branchId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
  roomNumber: string | null;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  isActive: boolean;
  branch: {
    id: string;
    code: string;
    name: string;
    timezone: string;
  };
}

export interface DoctorAvailabilitySlot {
  scheduleId: string;
  startTime: string;
  endTime: string;
  startAt: string;
  endAt: string;
  roomNumber: string | null;
}

export interface DoctorAppointmentRecord {
  id: string;
  appointmentNumber: string;
  scheduledStartAt: string;
  scheduledEndAt: string;
  type: string;
  status: AppointmentStatus;
  reason: string | null;
  branch: {
    id: string;
    code: string;
    name: string;
  };
  patient: {
    id: string;
    patientCode: string;
    firstName: string;
    lastName: string;
  };
}

export const DAY_OF_WEEK_LABELS: Record<number, string> = {
  0: 'Sunday',
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
};
