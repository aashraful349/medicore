import type { ApiSuccessResponse } from '@/types/api.types';
import type {
  NotificationRecord,
  NotificationType,
  TriggerRemindersResult,
} from '@/types/notification.types';
import { apiClient } from './api-client';

export interface ListNotificationsParams {
  isRead?: boolean;
  type?: NotificationType;
  page?: number;
  limit?: number;
}

export const notificationsService = {
  async list(params?: ListNotificationsParams) {
    const res = await apiClient.get<ApiSuccessResponse<NotificationRecord[]>>('/notifications', {
      params: {
        ...params,
        ...(params?.isRead !== undefined ? { isRead: params.isRead ? 'true' : 'false' } : {}),
      },
    });
    return res.data;
  },

  async markRead(notificationId: string): Promise<NotificationRecord> {
    const res = await apiClient.patch<ApiSuccessResponse<NotificationRecord>>(
      `/notifications/${notificationId}/read`,
    );
    return res.data.data;
  },

  async markAllRead(): Promise<{ updatedCount?: number }> {
    const res = await apiClient.patch<ApiSuccessResponse<{ updatedCount?: number }>>(
      '/notifications/read-all',
    );
    return res.data.data;
  },

  async triggerReminders(payload: {
    branchId?: string;
    hoursAhead: number;
  }): Promise<TriggerRemindersResult> {
    const res = await apiClient.post<ApiSuccessResponse<TriggerRemindersResult>>(
      '/notifications/reminders',
      payload,
    );
    return res.data.data;
  },
};
