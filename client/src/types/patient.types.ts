import type { Gender } from '@/types/auth.types';

export type BloodGroup =
  | 'A_POSITIVE'
  | 'A_NEGATIVE'
  | 'B_POSITIVE'
  | 'B_NEGATIVE'
  | 'AB_POSITIVE'
  | 'AB_NEGATIVE'
  | 'O_POSITIVE'
  | 'O_NEGATIVE';

export type AppointmentStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'IN_CONSULTATION'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW';

export interface PatientBranchSummary {
  id: string;
  code: string;
  name: string;
  city: string;
}

export interface PatientRecord {
  id: string;
  userId: string | null;
  patientCode: string;
  registeredBranchId: string | null;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: Gender;
  bloodGroup: BloodGroup | null;
  phone: string;
  email: string | null;
  address: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  allergies: string | null;
  chronicConditions: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  registeredBranch: PatientBranchSummary | null;
}

export interface PatientAppointmentRecord {
  id: string;
  appointmentNumber: string;
  scheduledStartAt: string;
  scheduledEndAt: string;
  type: string;
  status: AppointmentStatus;
  reason: string | null;
  branch: PatientBranchSummary;
  doctor: {
    id: string;
    qualification: string;
    user: {
      firstName: string;
      lastName: string;
    };
  };
}

export const BLOOD_GROUP_LABELS: Record<BloodGroup, string> = {
  A_POSITIVE: 'A+',
  A_NEGATIVE: 'A-',
  B_POSITIVE: 'B+',
  B_NEGATIVE: 'B-',
  AB_POSITIVE: 'AB+',
  AB_NEGATIVE: 'AB-',
  O_POSITIVE: 'O+',
  O_NEGATIVE: 'O-',
};
