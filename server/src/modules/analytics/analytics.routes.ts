import { RoleName } from '@prisma/client';
import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { analyticsController } from './analytics.controller';
import { analyticsFilterQuerySchema } from './analytics.validation';

const analyticsRouter = Router();

analyticsRouter.use(authenticate);

analyticsRouter.get(
  '/overview',
  authorize(RoleName.ADMIN, RoleName.RECEPTIONIST),
  validateRequest({ query: analyticsFilterQuerySchema }),
  analyticsController.overview,
);

analyticsRouter.get(
  '/appointments/daily',
  authorize(RoleName.ADMIN, RoleName.RECEPTIONIST, RoleName.DOCTOR),
  validateRequest({ query: analyticsFilterQuerySchema }),
  analyticsController.dailyAppointments,
);

analyticsRouter.get(
  '/appointments/monthly',
  authorize(RoleName.ADMIN, RoleName.RECEPTIONIST, RoleName.DOCTOR),
  validateRequest({ query: analyticsFilterQuerySchema }),
  analyticsController.monthlyAppointments,
);

analyticsRouter.get(
  '/revenue',
  authorize(RoleName.ADMIN, RoleName.RECEPTIONIST),
  validateRequest({ query: analyticsFilterQuerySchema }),
  analyticsController.revenue,
);

analyticsRouter.get(
  '/diagnostics',
  authorize(RoleName.ADMIN, RoleName.LAB_REVIEWER, RoleName.RECEPTIONIST),
  validateRequest({ query: analyticsFilterQuerySchema }),
  analyticsController.diagnostics,
);

analyticsRouter.get(
  '/doctors',
  authorize(RoleName.ADMIN, RoleName.RECEPTIONIST),
  validateRequest({ query: analyticsFilterQuerySchema }),
  analyticsController.doctors,
);

analyticsRouter.get(
  '/branches',
  authorize(RoleName.ADMIN, RoleName.RECEPTIONIST),
  validateRequest({ query: analyticsFilterQuerySchema }),
  analyticsController.branches,
);

export { analyticsRouter };
