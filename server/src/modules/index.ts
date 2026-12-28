import { Router } from 'express';
import { healthRouter } from './health/health.routes';

const apiRouter = Router();

apiRouter.use('/health', healthRouter);

// Register feature module routers here as they are implemented:
// apiRouter.use('/auth', authRouter);
// apiRouter.use('/patients', patientRouter);
// apiRouter.use('/doctors', doctorRouter);
// apiRouter.use('/appointments', appointmentRouter);
// apiRouter.use('/diagnostics', diagnosticRouter);
// apiRouter.use('/queues', queueRouter);

export { apiRouter };
