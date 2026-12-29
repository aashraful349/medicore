import { RoleName } from '@prisma/client';
import { Router } from 'express';
import {
  authenticate,
  authorize,
  requireBranchAccess,
  requireSelfOrRoles,
} from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { patientController } from './patients.controller';
import { patientRepository } from './patients.repository';
import {
  createPatientSchema,
  patientAppointmentsQuerySchema,
  patientIdParamSchema,
  searchPatientsQuerySchema,
  updatePatientSchema,
} from './patients.validation';

const patientRouter = Router();

patientRouter.use(authenticate);

const resolvePatientOwner = async (req: { params: Record<string, string | string[] | undefined> }) => {
  const patientId = req.params['patientId'];
  if (typeof patientId !== 'string') return null;
  return patientRepository.findOwnerUserId(patientId);
};

patientRouter.post(
  '/',
  authorize(RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ body: createPatientSchema }),
  requireBranchAccess({ source: 'body', field: 'registeredBranchId', optional: true }),
  patientController.create,
);

patientRouter.get(
  '/',
  authorize(
    RoleName.RECEPTIONIST,
    RoleName.DOCTOR,
    RoleName.LAB_TECHNICIAN,
    RoleName.LAB_REVIEWER,
    RoleName.ADMIN,
  ),
  validateRequest({ query: searchPatientsQuerySchema }),
  patientController.search,
);

patientRouter.get(
  '/:patientId',
  validateRequest({ params: patientIdParamSchema }),
  requireSelfOrRoles(
    resolvePatientOwner,
    RoleName.RECEPTIONIST,
    RoleName.DOCTOR,
    RoleName.LAB_TECHNICIAN,
    RoleName.LAB_REVIEWER,
    RoleName.ADMIN,
  ),
  patientController.getById,
);

patientRouter.patch(
  '/:patientId',
  validateRequest({ params: patientIdParamSchema, body: updatePatientSchema }),
  requireSelfOrRoles(resolvePatientOwner, RoleName.RECEPTIONIST, RoleName.ADMIN),
  patientController.update,
);

patientRouter.get(
  '/:patientId/appointments',
  validateRequest({ params: patientIdParamSchema, query: patientAppointmentsQuerySchema }),
  requireSelfOrRoles(
    resolvePatientOwner,
    RoleName.RECEPTIONIST,
    RoleName.DOCTOR,
    RoleName.ADMIN,
  ),
  patientController.appointments,
);

export { patientRouter };
