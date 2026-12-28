import { RoleName } from '@prisma/client';
import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { auditLogController } from './audit-logs.controller';
import { auditLogIdParamSchema, listAuditLogsQuerySchema } from './audit-logs.validation';

const auditLogRouter = Router();

auditLogRouter.use(authenticate, authorize(RoleName.ADMIN));

auditLogRouter.get(
  '/',
  validateRequest({ query: listAuditLogsQuerySchema }),
  auditLogController.list,
);

auditLogRouter.get(
  '/:auditLogId',
  validateRequest({ params: auditLogIdParamSchema }),
  auditLogController.getById,
);

export { auditLogRouter };
