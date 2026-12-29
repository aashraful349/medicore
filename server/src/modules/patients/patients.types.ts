import type { AppointmentStatus, BloodGroup, Gender } from '@prisma/client';

export interface CreatePatientInput {
  userId?: string | undefined;
  registeredBranchId?: string | undefined;
  firstName: string;
  lastName: string;
  dateOfBirth: Date;
  gender: Gender;
  bloodGroup?: BloodGroup | undefined;
  phone: string;
  email?: string | undefined;
  address?: string | undefined;
  emergencyContactName?: string | undefined;
  emergencyContactPhone?: string | undefined;
  allergies?: string | undefined;
  chronicConditions?: string | undefined;
}

export interface UpdatePatientInput {
  registeredBranchId?: string | null | undefined;
  firstName?: string | undefined;
  lastName?: string | undefined;
  dateOfBirth?: Date | undefined;
  gender?: Gender | undefined;
  bloodGroup?: BloodGroup | null | undefined;
  phone?: string | undefined;
  email?: string | null | undefined;
  address?: string | null | undefined;
  emergencyContactName?: string | null | undefined;
  emergencyContactPhone?: string | null | undefined;
  allergies?: string | null | undefined;
  chronicConditions?: string | null | undefined;
  isActive?: boolean | undefined;
}

export interface SearchPatientsQuery {
  search?: string | undefined;
  patientCode?: string | undefined;
  phone?: string | undefined;
  email?: string | undefined;
  branchId?: string | undefined;
  page: number;
  limit: number;
}

export interface PatientAppointmentsQuery {
  status?: AppointmentStatus | undefined;
  branchId?: string | undefined;
  page: number;
  limit: number;
}
