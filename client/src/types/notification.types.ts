export type NotificationType =
  | 'APPOINTMENT_REMINDER'
  | 'APPOINTMENT_STATUS'
  | 'QUEUE_TURN'
  | 'LAB_REPORT_READY'
  | 'LAB_REVIEW_REQUIRED'
  | 'PAYMENT_RECEIVED'
  | 'REFUND_UPDATE'
  | 'SYSTEM_ALERT';

export type NotificationChannel = 'IN_APP' | 'EMAIL' | 'SMS';

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  APPOINTMENT_REMINDER: 'Appointment Reminder',
  APPOINTMENT_STATUS: 'Appointment Update',
  QUEUE_TURN: 'Queue Turn',
  LAB_REPORT_READY: 'Lab Report Ready',
  LAB_REVIEW_REQUIRED: 'Lab Review Required',
  PAYMENT_RECEIVED: 'Payment Received',
  REFUND_UPDATE: 'Refund Update',
  SYSTEM_ALERT: 'System Alert',
};

export interface NotificationRecord {
  id: string;
  userId: string;
  branchId: string | null;
  type: NotificationType;
  channel: NotificationChannel;
  title: string;
  message: string;
  entityType: string | null;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  isRead: boolean;
  readAt: string | null;
  sentAt: string | null;
  createdAt: string;
}

export interface TriggerRemindersResult {
  sentCount?: number;
  skippedCount?: number;
  [key: string]: unknown;
}
