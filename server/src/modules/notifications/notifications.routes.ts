import { RoleName } from '@prisma/client';
import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { notificationController } from './notifications.controller';
import {
  listNotificationsQuerySchema,
  notificationIdParamSchema,
  triggerRemindersSchema,
} from './notifications.validation';

const notificationRouter = Router();

notificationRouter.use(authenticate);

notificationRouter.get(
  '/',
  validateRequest({ query: listNotificationsQuerySchema }),
  notificationController.listMine,
);

notificationRouter.patch('/read-all', notificationController.markAllRead);

notificationRouter.patch(
  '/:notificationId/read',
  validateRequest({ params: notificationIdParamSchema }),
  notificationController.markRead,
);

notificationRouter.post(
  '/reminders',
  authorize(RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ body: triggerRemindersSchema }),
  notificationController.triggerReminders,
);

export { notificationRouter };
