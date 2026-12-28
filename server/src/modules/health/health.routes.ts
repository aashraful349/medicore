import { Router } from 'express';
import { validateRequest } from '../../middleware/validate.middleware';
import { healthController } from './health.controller';
import { healthQuerySchema } from './health.validation';

const healthRouter = Router();

healthRouter.get('/', validateRequest({ query: healthQuerySchema }), healthController.check);

export { healthRouter };
