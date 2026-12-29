import type { ApiSuccessResponse } from '@/types/api.types';
import type {
  QueueEntryRecord,
  QueuePositionSummary,
  QueuePriority,
  QueueSnapshotResponse,
  QueueStatus,
  QueueType,
} from '@/types/queue.types';
import { apiClient } from './api-client';

export interface QueueSnapshotParams {
  branchId: string;
  queueType?: QueueType;
  doctorId?: string;
  status?: QueueStatus;
  queueDate?: string;
}

export interface CreateQueueEntryPayload {
  branchId: string;
  patientId: string;
  queueType: QueueType;
  priority?: QueuePriority;
  doctorId?: string;
  appointmentId?: string;
  roomNumber?: string;
  notes?: string;
}

export interface CallNextQueuePayload {
  branchId: string;
  queueType: QueueType;
  doctorId?: string;
  queueDate?: string;
  roomNumber?: string;
}

export interface AssignDoctorQueuePayload {
  doctorId: string;
  roomNumber?: string;
}

export const queuesService = {
  async getSnapshot(params: QueueSnapshotParams): Promise<QueueSnapshotResponse> {
    const res = await apiClient.get<ApiSuccessResponse<QueueSnapshotResponse>>('/queues/snapshot', {
      params,
    });
    return res.data.data;
  },

  async createEntry(payload: CreateQueueEntryPayload): Promise<QueueEntryRecord> {
    const res = await apiClient.post<ApiSuccessResponse<QueueEntryRecord>>('/queues', payload);
    return res.data.data;
  },

  async callNext(payload: CallNextQueuePayload): Promise<QueueEntryRecord> {
    const res = await apiClient.post<ApiSuccessResponse<QueueEntryRecord>>(
      '/queues/call-next',
      payload,
    );
    return res.data.data;
  },

  async assignDoctor(
    queueEntryId: string,
    payload: AssignDoctorQueuePayload,
  ): Promise<QueueEntryRecord> {
    const res = await apiClient.patch<ApiSuccessResponse<QueueEntryRecord>>(
      `/queues/${queueEntryId}/assign-doctor`,
      payload,
    );
    return res.data.data;
  },

  async startConsultation(queueEntryId: string): Promise<QueueEntryRecord> {
    const res = await apiClient.post<ApiSuccessResponse<QueueEntryRecord>>(
      `/queues/${queueEntryId}/start`,
    );
    return res.data.data;
  },

  async complete(queueEntryId: string): Promise<QueueEntryRecord> {
    const res = await apiClient.post<ApiSuccessResponse<QueueEntryRecord>>(
      `/queues/${queueEntryId}/complete`,
    );
    return res.data.data;
  },

  async skip(queueEntryId: string): Promise<QueueEntryRecord> {
    const res = await apiClient.post<ApiSuccessResponse<QueueEntryRecord>>(
      `/queues/${queueEntryId}/skip`,
    );
    return res.data.data;
  },

  async cancel(queueEntryId: string): Promise<QueueEntryRecord> {
    const res = await apiClient.post<ApiSuccessResponse<QueueEntryRecord>>(
      `/queues/${queueEntryId}/cancel`,
    );
    return res.data.data;
  },

  async getPatientPositions(
    patientId: string,
    params?: { branchId?: string; queueDate?: string },
  ): Promise<QueuePositionSummary[]> {
    const res = await apiClient.get<ApiSuccessResponse<QueuePositionSummary[]>>(
      `/queues/patients/${patientId}/position`,
      { params },
    );
    return res.data.data;
  },
};
