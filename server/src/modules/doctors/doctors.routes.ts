import { RoleName } from '@prisma/client';
import { Router } from 'express';
import {
  authenticate,
  authorize,
  requireBranchAccess,
  requireSelfOrRoles,
} from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { doctorController } from './doctors.controller';
import { doctorRepository } from './doctors.repository';
import {
  assignDoctorBranchSchema,
  createDoctorScheduleSchema,
  createDoctorSchema,
  createSpecializationSchema,
  doctorAppointmentsQuerySchema,
  doctorAvailabilityQuerySchema,
  doctorBranchParamsSchema,
  doctorIdParamSchema,
  doctorScheduleParamsSchema,
  listDoctorsQuerySchema,
  specializationIdParamSchema,
  updateDoctorScheduleSchema,
  updateDoctorSchema,
  updateSpecializationSchema,
} from './doctors.validation';

const doctorRouter = Router();

doctorRouter.use(authenticate);

const resolveDoctorOwner = async (req: { params: Record<string, string | string[] | undefined> }) => {
  const doctorId = req.params['doctorId'];
  if (typeof doctorId !== 'string') return null;
  return doctorRepository.findOwnerUserId(doctorId);
};

// Specialization management
doctorRouter.get('/specializations', doctorController.listSpecializations);

doctorRouter.post(
  '/specializations',
  authorize(RoleName.ADMIN),
  validateRequest({ body: createSpecializationSchema }),
  doctorController.createSpecialization,
);

doctorRouter.patch(
  '/specializations/:specializationId',
  authorize(RoleName.ADMIN),
  validateRequest({ params: specializationIdParamSchema, body: updateSpecializationSchema }),
  doctorController.updateSpecialization,
);

// Doctor profiles
doctorRouter.post(
  '/',
  authorize(RoleName.ADMIN),
  validateRequest({ body: createDoctorSchema }),
  doctorController.create,
);

doctorRouter.get(
  '/',
  validateRequest({ query: listDoctorsQuerySchema }),
  doctorController.list,
);

doctorRouter.get(
  '/:doctorId',
  validateRequest({ params: doctorIdParamSchema }),
  doctorController.getById,
);

doctorRouter.patch(
  '/:doctorId',
  validateRequest({ params: doctorIdParamSchema, body: updateDoctorSchema }),
  requireSelfOrRoles(resolveDoctorOwner, RoleName.ADMIN),
  doctorController.update,
);

// Doctor-branch assignments
doctorRouter.post(
  '/:doctorId/branches',
  authorize(RoleName.ADMIN),
  validateRequest({ params: doctorIdParamSchema, body: assignDoctorBranchSchema }),
  doctorController.assignBranch,
);

doctorRouter.delete(
  '/:doctorId/branches/:branchId',
  authorize(RoleName.ADMIN),
  validateRequest({ params: doctorBranchParamsSchema }),
  doctorController.removeBranch,
);

// Doctor schedules & availability
doctorRouter.get(
  '/:doctorId/schedules',
  validateRequest({ params: doctorIdParamSchema }),
  doctorController.listSchedules,
);

doctorRouter.post(
  '/:doctorId/schedules',
  authorize(RoleName.ADMIN, RoleName.RECEPTIONIST),
  validateRequest({ params: doctorIdParamSchema, body: createDoctorScheduleSchema }),
  requireBranchAccess({ source: 'body', field: 'branchId' }),
  doctorController.createSchedule,
);

doctorRouter.patch(
  '/:doctorId/schedules/:scheduleId',
  authorize(RoleName.ADMIN, RoleName.RECEPTIONIST),
  validateRequest({ params: doctorScheduleParamsSchema, body: updateDoctorScheduleSchema }),
  doctorController.updateSchedule,
);

doctorRouter.get(
  '/:doctorId/availability',
  validateRequest({ params: doctorIdParamSchema, query: doctorAvailabilityQuerySchema }),
  doctorController.availability,
);

doctorRouter.get(
  '/:doctorId/appointments',
  validateRequest({ params: doctorIdParamSchema, query: doctorAppointmentsQuerySchema }),
  requireSelfOrRoles(resolveDoctorOwner, RoleName.RECEPTIONIST, RoleName.ADMIN),
  doctorController.appointments,
);

export { doctorRouter };
