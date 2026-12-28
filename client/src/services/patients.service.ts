import type { ApiSuccessResponse } from '@/types/api.types';
import type { Gender } from '@/types/auth.types';
import type {
  AppointmentStatus,
  BloodGroup,
  PatientAppointmentRecord,
  PatientRecord,
} from '@/types/patient.types';
import { apiClient } from './api-client';

export interface SearchPatientsParams {
  search?: string;
  patientCode?: string;
  phone?: string;
  email?: string;
  branchId?: string;
  page?: number;
  limit?: number;
}

export interface CreatePatientPayload {
  registeredBranchId?: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: Gender;
  bloodGroup?: BloodGroup;
  phone: string;
  email?: string;
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  allergies?: string;
  chronicConditions?: string;
}

export interface UpdatePatientPayload {
  registeredBranchId?: string | null;
  firstName?: string;
  lastName?: string;
  dateOfBirth?: string;
  gender?: Gender;
  bloodGroup?: BloodGroup | null;
  phone?: string;
  email?: string | null;
  address?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  allergies?: string | null;
  chronicConditions?: string | null;
  isActive?: boolean;
}

export interface PatientAppointmentsParams {
  status?: AppointmentStatus;
  branchId?: string;
  page?: number;
  limit?: number;
}

export const patientsService = {
  async search(params: SearchPatientsParams) {
    const res = await apiClient.get<ApiSuccessResponse<PatientRecord[]>>('/patients', {
      params,
    });
    return res.data;
  },

  async getById(patientId: string): Promise<PatientRecord> {
    const res = await apiClient.get<ApiSuccessResponse<PatientRecord>>(`/patients/${patientId}`);
    return res.data.data;
  },

  async create(payload: CreatePatientPayload): Promise<PatientRecord> {
    const res = await apiClient.post<ApiSuccessResponse<PatientRecord>>('/patients', payload);
    return res.data.data;
  },

  async update(patientId: string, payload: UpdatePatientPayload): Promise<PatientRecord> {
    const res = await apiClient.patch<ApiSuccessResponse<PatientRecord>>(
      `/patients/${patientId}`,
      payload,
    );
    return res.data.data;
  },

  async getAppointments(patientId: string, params: PatientAppointmentsParams) {
    const res = await apiClient.get<ApiSuccessResponse<PatientAppointmentRecord[]>>(
      `/patients/${patientId}/appointments`,
      { params },
    );
    return res.data;
  },
};
