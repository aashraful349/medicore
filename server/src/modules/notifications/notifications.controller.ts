import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { AppError } from '../../utils/app-error';
import { notificationService, type NotificationService } from './notifications.service';
import type {
  ListNotificationsQuery,
  NotificationActorContext,
  TriggerAppointmentRemindersInput,
} from './notifications.types';

function getActor(req: Request): NotificationActorContext {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }
  return { userId: req.user.sub, role: req.user.role };
}

export class NotificationController {
  constructor(private readonly service: NotificationService = notificationService) {}

  listMine = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const query = req.query as unknown as ListNotificationsQuery;
    const result = await this.service.listMyNotifications(actor.userId, query);
    sendSuccess(res, result.items, 'Notifications retrieved successfully', 200, result.meta);
  };

  markRead = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const notificationId = req.params['notificationId'] as string;
    const updated = await this.service.markAsRead(notificationId, actor.userId);
    sendSuccess(res, updated, 'Notification marked as read');
  };

  markAllRead = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const result = await this.service.markAllAsRead(actor.userId);
    sendSuccess(res, result, 'All notifications marked as read');
  };

  triggerReminders = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const input = req.body as TriggerAppointmentRemindersInput;
    const result = await this.service.triggerAppointmentReminders(input, actor);
    sendSuccess(res, result, 'Appointment reminders processed');
  };
}

export const notificationController = new NotificationController();
