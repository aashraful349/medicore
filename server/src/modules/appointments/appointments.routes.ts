import { RoleName } from '@prisma/client';
import { Router } from 'express';
import { authenticate, authorize, requireBranchAccess } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { appointmentController } from './appointments.controller';
import {
  appointmentIdParamSchema,
  bookAppointmentSchema,
  byBranchParamSchema,
  byDateParamSchema,
  byDoctorParamSchema,
  byPatientParamSchema,
  cancelAppointmentSchema,
  listAppointmentsQuerySchema,
  rescheduleAppointmentSchema,
  updateAppointmentStatusSchema,
} from './appointments.validation';

const appointmentRouter = Router();

appointmentRouter.use(authenticate);

appointmentRouter.post(
  '/',
  authorize(RoleName.PATIENT, RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ body: bookAppointmentSchema }),
  appointmentController.book,
);

appointmentRouter.get(
  '/',
  authorize(RoleName.PATIENT, RoleName.RECEPTIONIST, RoleName.DOCTOR, RoleName.ADMIN),
  validateRequest({ query: listAppointmentsQuerySchema }),
  appointmentController.list,
);

appointmentRouter.get(
  '/by-patient/:patientId',
  authorize(RoleName.PATIENT, RoleName.RECEPTIONIST, RoleName.DOCTOR, RoleName.ADMIN),
  validateRequest({ params: byPatientParamSchema, query: listAppointmentsQuerySchema }),
  appointmentController.byPatient,
);

appointmentRouter.get(
  '/by-doctor/:doctorId',
  authorize(RoleName.DOCTOR, RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ params: byDoctorParamSchema, query: listAppointmentsQuerySchema }),
  appointmentController.byDoctor,
);

appointmentRouter.get(
  '/by-branch/:branchId',
  authorize(RoleName.RECEPTIONIST, RoleName.DOCTOR, RoleName.ADMIN),
  validateRequest({ params: byBranchParamSchema, query: listAppointmentsQuerySchema }),
  requireBranchAccess({ source: 'params', field: 'branchId' }),
  appointmentController.byBranch,
);

appointmentRouter.get(
  '/by-date/:date',
  authorize(RoleName.RECEPTIONIST, RoleName.DOCTOR, RoleName.ADMIN),
  validateRequest({ params: byDateParamSchema, query: listAppointmentsQuerySchema }),
  appointmentController.byDate,
);

appointmentRouter.get(
  '/:appointmentId',
  authorize(RoleName.PATIENT, RoleName.RECEPTIONIST, RoleName.DOCTOR, RoleName.ADMIN),
  validateRequest({ params: appointmentIdParamSchema }),
  appointmentController.getById,
);

appointmentRouter.patch(
  '/:appointmentId/confirm',
  authorize(RoleName.RECEPTIONIST, RoleName.DOCTOR, RoleName.ADMIN),
  validateRequest({ params: appointmentIdParamSchema }),
  appointmentController.confirm,
);

appointmentRouter.patch(
  '/:appointmentId/reschedule',
  authorize(RoleName.PATIENT, RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ params: appointmentIdParamSchema, body: rescheduleAppointmentSchema }),
  appointmentController.reschedule,
);

appointmentRouter.patch(
  '/:appointmentId/cancel',
  authorize(RoleName.PATIENT, RoleName.RECEPTIONIST, RoleName.DOCTOR, RoleName.ADMIN),
  validateRequest({ params: appointmentIdParamSchema, body: cancelAppointmentSchema }),
  appointmentController.cancel,
);

appointmentRouter.patch(
  '/:appointmentId/status',
  authorize(RoleName.RECEPTIONIST, RoleName.DOCTOR, RoleName.ADMIN),
  validateRequest({ params: appointmentIdParamSchema, body: updateAppointmentStatusSchema }),
  appointmentController.updateStatus,
);

export { appointmentRouter };
