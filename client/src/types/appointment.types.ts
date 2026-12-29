import type { AppointmentStatus } from './patient.types';

export type AppointmentType =
  | 'IN_PERSON'
  | 'FOLLOW_UP'
  | 'TELECONSULTATION'
  | 'DIAGNOSTIC_REFERRAL';

export const APPOINTMENT_TYPE_LABELS: Record<AppointmentType, string> = {
  IN_PERSON: 'In-Person',
  FOLLOW_UP: 'Follow-Up',
  TELECONSULTATION: 'Teleconsultation',
  DIAGNOSTIC_REFERRAL: 'Diagnostic Referral',
};

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  CHECKED_IN: 'Checked In',
  IN_CONSULTATION: 'In Consultation',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No Show',
};

export const ALLOWED_APPOINTMENT_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED', 'NO_SHOW'],
  CONFIRMED: ['CHECKED_IN', 'IN_CONSULTATION', 'CANCELLED', 'NO_SHOW'],
  CHECKED_IN: ['IN_CONSULTATION', 'CANCELLED', 'NO_SHOW'],
  IN_CONSULTATION: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

export interface AppointmentRecord {
  id: string;
  appointmentNumber: string;
  patientId: string;
  doctorId: string;
  branchId: string;
  scheduleId: string | null;
  scheduledStartAt: string;
  scheduledEndAt: string;
  type: AppointmentType;
  status: AppointmentStatus;
  reason: string | null;
  notes: string | null;
  cancellationReason: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  patient: {
    id: string;
    userId: string | null;
    patientCode: string;
    firstName: string;
    lastName: string;
    phone: string;
  };
  doctor: {
    id: string;
    userId: string;
    qualification: string;
    consultationFee: string;
    user: {
      firstName: string;
      lastName: string;
    };
  };
  branch: {
    id: string;
    code: string;
    name: string;
    city: string;
    timezone: string;
  };
}
