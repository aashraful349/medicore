import { RoleName } from '@prisma/client';
import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { branchController } from './branches.controller';
import {
  assignUserBranchSchema,
  branchIdParamSchema,
  branchUserParamsSchema,
  createBranchSchema,
  listBranchesQuerySchema,
  updateBranchSchema,
} from './branches.validation';

const branchRouter = Router();

branchRouter.use(authenticate);

branchRouter.get(
  '/',
  validateRequest({ query: listBranchesQuerySchema }),
  branchController.list,
);

branchRouter.get(
  '/:branchId',
  validateRequest({ params: branchIdParamSchema }),
  branchController.getById,
);

branchRouter.post(
  '/',
  authorize(RoleName.ADMIN),
  validateRequest({ body: createBranchSchema }),
  branchController.create,
);

branchRouter.patch(
  '/:branchId',
  authorize(RoleName.ADMIN),
  validateRequest({ params: branchIdParamSchema, body: updateBranchSchema }),
  branchController.update,
);

branchRouter.get(
  '/:branchId/users',
  authorize(RoleName.ADMIN),
  validateRequest({ params: branchIdParamSchema }),
  branchController.listUsers,
);

branchRouter.post(
  '/:branchId/users',
  authorize(RoleName.ADMIN),
  validateRequest({ params: branchIdParamSchema, body: assignUserBranchSchema }),
  branchController.assignUser,
);

branchRouter.delete(
  '/:branchId/users/:userId',
  authorize(RoleName.ADMIN),
  validateRequest({ params: branchUserParamsSchema }),
  branchController.revokeUser,
);

export { branchRouter };
