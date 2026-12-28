export type QueueType = 'CONSULTATION' | 'DIAGNOSTIC' | 'PHARMACY' | 'BILLING';
export type QueuePriority = 'NORMAL' | 'URGENT' | 'EMERGENCY';
export type QueueStatus =
  | 'WAITING'
  | 'CALLED'
  | 'IN_SERVICE'
  | 'COMPLETED'
  | 'SKIPPED'
  | 'CANCELLED';

export const QUEUE_TYPE_LABELS: Record<QueueType, string> = {
  CONSULTATION: 'Consultation',
  DIAGNOSTIC: 'Diagnostic',
  PHARMACY: 'Pharmacy',
  BILLING: 'Billing',
};

export const QUEUE_PRIORITY_LABELS: Record<QueuePriority, string> = {
  NORMAL: 'Normal',
  URGENT: 'Urgent',
  EMERGENCY: 'Emergency',
};

export const QUEUE_STATUS_LABELS: Record<QueueStatus, string> = {
  WAITING: 'Waiting',
  CALLED: 'Called',
  IN_SERVICE: 'In Service',
  COMPLETED: 'Completed',
  SKIPPED: 'Skipped',
  CANCELLED: 'Cancelled',
};

export interface QueueEntryRecord {
  id: string;
  branchId: string;
  patientId: string;
  doctorId: string | null;
  appointmentId: string | null;
  testOrderId: string | null;
  queueDate: string;
  serialNumber: number;
  tokenCode: string;
  queueType: QueueType;
  priority: QueuePriority;
  status: QueueStatus;
  roomNumber: string | null;
  notes: string | null;
  calledAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  queuePosition?: number | null;
  estimatedWaitMinutes?: number;
  branch: {
    id: string;
    code: string;
    name: string;
    timezone: string;
  };
  patient: {
    id: string;
    userId: string | null;
    patientCode: string;
    firstName: string;
    lastName: string;
  };
  doctor: {
    id: string;
    userId: string;
    qualification: string;
    user: {
      firstName: string;
      lastName: string;
    };
  } | null;
}

export interface QueueSnapshotResponse {
  branchId: string;
  branchCode: string;
  branchName: string;
  queueDate: string;
  averageServiceMinutes: number;
  summary: {
    total: number;
    waiting: number;
    called: number;
    inService: number;
    completed: number;
    skipped: number;
    cancelled: number;
  };
  entries: QueueEntryRecord[];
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
