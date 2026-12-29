import { RoleName } from '@prisma/client';
import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { queueController } from './queues.controller';
import {
  assignDoctorQueueSchema,
  callNextQueueSchema,
  createQueueEntrySchema,
  patientIdParamSchema,
  patientQueuePositionQuerySchema,
  queueEntryIdParamSchema,
  queueSnapshotQuerySchema,
  updateQueueStatusSchema,
} from './queues.validation';

const queueRouter = Router();

queueRouter.use(authenticate);

queueRouter.post(
  '/',
  authorize(RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ body: createQueueEntrySchema }),
  queueController.create,
);

queueRouter.get(
  '/snapshot',
  authorize(
    RoleName.RECEPTIONIST,
    RoleName.DOCTOR,
    RoleName.LAB_TECHNICIAN,
    RoleName.ADMIN,
  ),
  validateRequest({ query: queueSnapshotQuerySchema }),
  queueController.snapshot,
);

queueRouter.post(
  '/call-next',
  authorize(
    RoleName.RECEPTIONIST,
    RoleName.DOCTOR,
    RoleName.LAB_TECHNICIAN,
    RoleName.ADMIN,
  ),
  validateRequest({ body: callNextQueueSchema }),
  queueController.callNext,
);

queueRouter.get(
  '/patients/:patientId/position',
  authorize(RoleName.PATIENT, RoleName.RECEPTIONIST, RoleName.DOCTOR, RoleName.ADMIN),
  validateRequest({ params: patientIdParamSchema, query: patientQueuePositionQuerySchema }),
  queueController.patientPositions,
);

queueRouter.get(
  '/:queueEntryId/position',
  authorize(RoleName.PATIENT, RoleName.RECEPTIONIST, RoleName.DOCTOR, RoleName.ADMIN),
  validateRequest({ params: queueEntryIdParamSchema }),
  queueController.entryPosition,
);

queueRouter.patch(
  '/:queueEntryId/assign-doctor',
  authorize(RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ params: queueEntryIdParamSchema, body: assignDoctorQueueSchema }),
  queueController.assignDoctor,
);

queueRouter.patch(
  '/:queueEntryId/status',
  authorize(
    RoleName.RECEPTIONIST,
    RoleName.DOCTOR,
    RoleName.LAB_TECHNICIAN,
    RoleName.ADMIN,
  ),
  validateRequest({ params: queueEntryIdParamSchema, body: updateQueueStatusSchema }),
  queueController.updateStatus,
);

queueRouter.post(
  '/:queueEntryId/start',
  authorize(RoleName.DOCTOR, RoleName.LAB_TECHNICIAN, RoleName.ADMIN),
  validateRequest({ params: queueEntryIdParamSchema }),
  queueController.startConsultation,
);

queueRouter.post(
  '/:queueEntryId/complete',
  authorize(RoleName.DOCTOR, RoleName.LAB_TECHNICIAN, RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ params: queueEntryIdParamSchema }),
  queueController.complete,
);

queueRouter.post(
  '/:queueEntryId/skip',
  authorize(RoleName.RECEPTIONIST, RoleName.DOCTOR, RoleName.LAB_TECHNICIAN, RoleName.ADMIN),
  validateRequest({ params: queueEntryIdParamSchema }),
  queueController.skip,
);

queueRouter.post(
  '/:queueEntryId/cancel',
  authorize(RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ params: queueEntryIdParamSchema }),
  queueController.cancel,
);

export { queueRouter };
