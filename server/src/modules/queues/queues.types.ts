import type { QueuePriority, QueueStatus, QueueType } from '@prisma/client';

export interface CreateQueueEntryInput {
  branchId: string;
  patientId: string;
  queueType: QueueType;
  priority?: QueuePriority | undefined;
  doctorId?: string | undefined;
  appointmentId?: string | undefined;
  testOrderId?: string | undefined;
  queueDate?: string | undefined; // YYYY-MM-DD (defaults to today in branch timezone)
  roomNumber?: string | undefined;
  notes?: string | undefined;
}

export interface AssignDoctorQueueInput {
  doctorId: string;
  roomNumber?: string | undefined;
}

export interface CallNextQueueInput {
  branchId: string;
  queueType: QueueType;
  doctorId?: string | undefined;
  queueDate?: string | undefined;
  roomNumber?: string | undefined;
}

export interface UpdateQueueStatusInput {
  status: QueueStatus;
  notes?: string | undefined;
  roomNumber?: string | undefined;
}

export interface QueueSnapshotQuery {
  branchId: string;
  queueType?: QueueType | undefined;
  doctorId?: string | undefined;
  status?: QueueStatus | undefined;
  queueDate?: string | undefined;
}

export interface PatientQueuePositionQuery {
  branchId?: string | undefined;
  queueDate?: string | undefined;
}

export interface QueueActorContext {
  userId: string;
  role: string;
}

export interface QueuePositionSummary {
  queueEntryId: string;
  branchId: string;
  queueDate: string;
  tokenCode: string;
  serialNumber: number;
  queueType: QueueType;
  priority: QueuePriority;
  status: QueueStatus;
  doctorId: string | null;
  roomNumber: string | null;
  position: number;
  patientsAhead: number;
  estimatedWaitMinutes: number;
  averageServiceMinutes: number;
}
