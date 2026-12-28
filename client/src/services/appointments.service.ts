import type { ApiSuccessResponse } from '@/types/api.types';
import type { AppointmentRecord, AppointmentType } from '@/types/appointment.types';
import type { AppointmentStatus } from '@/types/patient.types';
import { apiClient } from './api-client';

export interface ListAppointmentsParams {
  patientId?: string;
  doctorId?: string;
  branchId?: string;
  status?: AppointmentStatus;
  type?: AppointmentType;
  date?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface BookAppointmentPayload {
  patientId?: string;
  doctorId: string;
  branchId: string;
  scheduleId?: string;
  scheduledStartAt: string;
  scheduledEndAt: string;
  type?: AppointmentType;
  reason?: string;
  notes?: string;
}

export interface RescheduleAppointmentPayload {
  scheduledStartAt: string;
  scheduledEndAt: string;
  branchId?: string;
  scheduleId?: string;
  reason?: string;
}

export interface CancelAppointmentPayload {
  cancellationReason: string;
}

export interface UpdateAppointmentStatusPayload {
  status: AppointmentStatus;
  notes?: string;
}

export const appointmentsService = {
  async list(params: ListAppointmentsParams) {
    const res = await apiClient.get<ApiSuccessResponse<AppointmentRecord[]>>('/appointments', {
      params,
    });
    return res.data;
  },

  async getById(appointmentId: string): Promise<AppointmentRecord> {
    const res = await apiClient.get<ApiSuccessResponse<AppointmentRecord>>(
      `/appointments/${appointmentId}`,
    );
    return res.data.data;
  },

  async book(payload: BookAppointmentPayload): Promise<AppointmentRecord> {
    const res = await apiClient.post<ApiSuccessResponse<AppointmentRecord>>(
      '/appointments',
      payload,
    );
    return res.data.data;
  },

  async confirm(appointmentId: string): Promise<AppointmentRecord> {
    const res = await apiClient.patch<ApiSuccessResponse<AppointmentRecord>>(
      `/appointments/${appointmentId}/confirm`,
    );
    return res.data.data;
  },

  async reschedule(
    appointmentId: string,
    payload: RescheduleAppointmentPayload,
  ): Promise<AppointmentRecord> {
    const res = await apiClient.patch<ApiSuccessResponse<AppointmentRecord>>(
      `/appointments/${appointmentId}/reschedule`,
      payload,
    );
    return res.data.data;
  },

  async cancel(
    appointmentId: string,
    payload: CancelAppointmentPayload,
  ): Promise<AppointmentRecord> {
    const res = await apiClient.patch<ApiSuccessResponse<AppointmentRecord>>(
      `/appointments/${appointmentId}/cancel`,
      payload,
    );
    return res.data.data;
  },

  async updateStatus(
    appointmentId: string,
    payload: UpdateAppointmentStatusPayload,
  ): Promise<AppointmentRecord> {
    const res = await apiClient.patch<ApiSuccessResponse<AppointmentRecord>>(
      `/appointments/${appointmentId}/status`,
      payload,
    );
    return res.data.data;
  },
};
