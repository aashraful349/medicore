import type { QueuePriority, QueueStatus, QueueType } from '@prisma/client';

/**
 * Sanitized queue item payload broadcast over Socket.IO.
 * Intentionally omits sensitive patient contact/clinical fields (phone, email, DOB, notes).
 */
export interface QueueBroadcastEntry {
  id: string;
  branchId: string;
  queueDate: string; // YYYY-MM-DD
  scopeKey: string;
  serialNumber: number;
  tokenCode: string;
  queueType: QueueType;
  priority: QueuePriority;
  status: QueueStatus;
  doctorId: string | null;
  roomNumber: string | null;
  calledAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  skippedAt: string | null;
  updatedAt: string;
}

export interface QueueEventPayload {
  entry: QueueBroadcastEntry;
  timestamp: string;
}

export interface QueueUpdatedPayload {
  branchId: string;
  queueDate: string;
  queueType: QueueType;
  doctorId: string | null;
  waitingCount: number;
  inServiceCount: number;
  timestamp: string;
}

export interface SocketAckResponse<T = undefined> {
  ok: boolean;
  message?: string;
  data?: T;
}

export interface NotificationBroadcastPayload {
  id: string;
  userId: string;
  branchId: string | null;
  type: string;
  title: string;
  message: string;
  entityType: string | null;
  entityId: string | null;
  createdAt: string;
}

export interface ServerToClientEvents {
  'system:connected': (payload: { socketId: string; timestamp: string }) => void;
  'notification:new': (payload: NotificationBroadcastPayload) => void;
  'queue:entry_created': (payload: QueueEventPayload) => void;
  'queue:patient_called': (payload: QueueEventPayload) => void;
  'queue:consultation_started': (payload: QueueEventPayload) => void;
  'queue:entry_completed': (payload: QueueEventPayload) => void;
  'queue:entry_skipped': (payload: QueueEventPayload) => void;
  'queue:entry_cancelled': (payload: QueueEventPayload) => void;
  'queue:updated': (payload: QueueUpdatedPayload) => void;
}

export interface ClientToServerEvents {
  'system:ping': (callback?: (response: { status: 'pong'; timestamp: string }) => void) => void;
  'queue:join_branch': (
    payload: { branchId: string },
    callback?: (response: SocketAckResponse<{ room: string }>) => void,
  ) => void;
  'queue:leave_branch': (
    payload: { branchId: string },
    callback?: (response: SocketAckResponse) => void,
  ) => void;
  'queue:join_doctor': (
    payload: { branchId: string; doctorId: string },
    callback?: (response: SocketAckResponse<{ room: string }>) => void,
  ) => void;
  'queue:leave_doctor': (
    payload: { branchId: string; doctorId: string },
    callback?: (response: SocketAckResponse) => void,
  ) => void;
  'queue:join_patient': (
    payload: { patientId: string },
    callback?: (response: SocketAckResponse<{ room: string }>) => void,
  ) => void;
  'queue:leave_patient': (
    payload: { patientId: string },
    callback?: (response: SocketAckResponse) => void,
  ) => void;
}

export interface InterServerEvents {
  readonly _brand?: never;
}

export interface SocketData {
  userId: string;
  role: string;
}
