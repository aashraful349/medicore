import { Router } from 'express';
import { analyticsRouter } from './analytics/analytics.routes';
import { appointmentRouter } from './appointments/appointments.routes';
import { auditLogRouter } from './audit-logs/audit-logs.routes';
import { authRouter } from './auth/auth.routes';
import { billingRouter } from './billing/billing.routes';
import { branchRouter } from './branches/branches.routes';
import { diagnosticRouter } from './diagnostics/diagnostics.routes';
import { doctorRouter } from './doctors/doctors.routes';
import { healthRouter } from './health/health.routes';
import { notificationRouter } from './notifications/notifications.routes';
import { patientRouter } from './patients/patients.routes';
import { queueRouter } from './queues/queues.routes';

const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/branches', branchRouter);
apiRouter.use('/patients', patientRouter);
apiRouter.use('/doctors', doctorRouter);
apiRouter.use('/appointments', appointmentRouter);
apiRouter.use('/queues', queueRouter);
apiRouter.use('/diagnostics', diagnosticRouter);
apiRouter.use('/billing', billingRouter);
apiRouter.use('/notifications', notificationRouter);
apiRouter.use('/audit-logs', auditLogRouter);
apiRouter.use('/analytics', analyticsRouter);

export { apiRouter };
