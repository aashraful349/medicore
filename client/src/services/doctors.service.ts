import type { ApiSuccessResponse } from '@/types/api.types';
import type {
  DoctorAppointmentRecord,
  DoctorAvailabilitySlot,
  DoctorRecord,
  DoctorScheduleRecord,
  SpecializationItem,
} from '@/types/doctor.types';
import type { AppointmentStatus } from '@/types/patient.types';
import { apiClient } from './api-client';

export interface ListDoctorsParams {
  search?: string;
  branchId?: string;
  specializationId?: string;
  includeInactive?: boolean;
  page?: number;
  limit?: number;
}

export interface CreateDoctorPayload {
  userId: string;
  licenseNumber: string;
  qualification: string;
  bio?: string;
  yearsExperience: number;
  consultationFee: string;
  specializationIds: string[];
  primarySpecializationId?: string;
}

export interface UpdateDoctorPayload {
  qualification?: string;
  bio?: string | null;
  yearsExperience?: number;
  consultationFee?: string;
  isActive?: boolean;
  specializationIds?: string[];
  primarySpecializationId?: string;
}

export interface AssignDoctorBranchPayload {
  branchId: string;
  roomNumber?: string;
  consultationFee?: string;
}

export interface CreateDoctorSchedulePayload {
  branchId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
  roomNumber?: string;
}

export interface UpdateDoctorSchedulePayload {
  startTime?: string;
  endTime?: string;
  slotDurationMinutes?: number;
  roomNumber?: string | null;
  isActive?: boolean;
}

export const doctorsService = {
  async listSpecializations(includeInactive = false): Promise<SpecializationItem[]> {
    const res = await apiClient.get<ApiSuccessResponse<SpecializationItem[]>>(
      '/doctors/specializations',
      { params: includeInactive ? { includeInactive: 'true' } : undefined },
    );
    return res.data.data;
  },

  async createSpecialization(payload: { code: string; name: string; description?: string }) {
    const res = await apiClient.post<ApiSuccessResponse<SpecializationItem>>(
      '/doctors/specializations',
      payload,
    );
    return res.data.data;
  },

  async updateSpecialization(
    specializationId: string,
    payload: { name?: string; description?: string | null; isActive?: boolean },
  ) {
    const res = await apiClient.patch<ApiSuccessResponse<SpecializationItem>>(
      `/doctors/specializations/${specializationId}`,
      payload,
    );
    return res.data.data;
  },

  async list(params: ListDoctorsParams) {
    const res = await apiClient.get<ApiSuccessResponse<DoctorRecord[]>>('/doctors', {
      params,
    });
    return res.data;
  },

  async getById(doctorId: string): Promise<DoctorRecord> {
    const res = await apiClient.get<ApiSuccessResponse<DoctorRecord>>(`/doctors/${doctorId}`);
    return res.data.data;
  },

  async create(payload: CreateDoctorPayload): Promise<DoctorRecord> {
    const res = await apiClient.post<ApiSuccessResponse<DoctorRecord>>('/doctors', payload);
    return res.data.data;
  },

  async update(doctorId: string, payload: UpdateDoctorPayload): Promise<DoctorRecord> {
    const res = await apiClient.patch<ApiSuccessResponse<DoctorRecord>>(
      `/doctors/${doctorId}`,
      payload,
    );
    return res.data.data;
  },

  async assignBranch(doctorId: string, payload: AssignDoctorBranchPayload) {
    const res = await apiClient.post<ApiSuccessResponse<unknown>>(
      `/doctors/${doctorId}/branches`,
      payload,
    );
    return res.data.data;
  },

  async removeBranch(doctorId: string, branchId: string) {
    await apiClient.delete(`/doctors/${doctorId}/branches/${branchId}`);
  },

  async listSchedules(
    doctorId: string,
    params?: { branchId?: string; dayOfWeek?: number },
  ): Promise<DoctorScheduleRecord[]> {
    const res = await apiClient.get<ApiSuccessResponse<DoctorScheduleRecord[]>>(
      `/doctors/${doctorId}/schedules`,
      { params },
    );
    return res.data.data;
  },

  async createSchedule(doctorId: string, payload: CreateDoctorSchedulePayload) {
    const res = await apiClient.post<ApiSuccessResponse<DoctorScheduleRecord>>(
      `/doctors/${doctorId}/schedules`,
      payload,
    );
    return res.data.data;
  },

  async updateSchedule(
    doctorId: string,
    scheduleId: string,
    payload: UpdateDoctorSchedulePayload,
  ) {
    const res = await apiClient.patch<ApiSuccessResponse<DoctorScheduleRecord>>(
      `/doctors/${doctorId}/schedules/${scheduleId}`,
      payload,
    );
    return res.data.data;
  },

  async getAvailability(
    doctorId: string,
    params: { branchId: string; date: string },
  ): Promise<DoctorAvailabilitySlot[]> {
    const res = await apiClient.get<ApiSuccessResponse<DoctorAvailabilitySlot[]>>(
      `/doctors/${doctorId}/availability`,
      { params },
    );
    return res.data.data;
  },

  async getAppointments(
    doctorId: string,
    params: { branchId?: string; status?: AppointmentStatus; date?: string; page?: number; limit?: number },
  ) {
    const res = await apiClient.get<ApiSuccessResponse<DoctorAppointmentRecord[]>>(
      `/doctors/${doctorId}/appointments`,
      { params },
    );
    return res.data;
  },
};
