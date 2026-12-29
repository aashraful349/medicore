import { RoleName } from '@prisma/client';
import { Router } from 'express';
import multer from 'multer';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { MAX_REPORT_FILE_SIZE_BYTES } from '../../utils/storage';
import { diagnosticController } from './diagnostics.controller';
import {
  assignTechnicianSchema,
  collectSampleSchema,
  createDiagnosticTestSchema,
  createReportSchema,
  createTestOrderSchema,
  enterTestResultSchema,
  listDiagnosticTestsQuerySchema,
  listReportsQuerySchema,
  listTestOrdersQuerySchema,
  orderIdParamSchema,
  orderItemParamsSchema,
  patientIdParamSchema,
  reportIdParamSchema,
  reviewReportSchema,
  sampleIdParamSchema,
  testIdParamSchema,
  updateDiagnosticTestSchema,
  updateReportSchema,
  updateSampleStatusSchema,
} from './diagnostics.validation';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_REPORT_FILE_SIZE_BYTES,
    files: 1,
  },
});

const diagnosticRouter = Router();

diagnosticRouter.use(authenticate);

// --------------------------------------------------------------------------
// Diagnostic Test Catalog
// --------------------------------------------------------------------------
diagnosticRouter.get(
  '/tests',
  validateRequest({ query: listDiagnosticTestsQuerySchema }),
  diagnosticController.listTests,
);

diagnosticRouter.get(
  '/tests/:testId',
  validateRequest({ params: testIdParamSchema }),
  diagnosticController.getTestById,
);

diagnosticRouter.post(
  '/tests',
  authorize(RoleName.ADMIN),
  validateRequest({ body: createDiagnosticTestSchema }),
  diagnosticController.createTest,
);

diagnosticRouter.patch(
  '/tests/:testId',
  authorize(RoleName.ADMIN),
  validateRequest({ params: testIdParamSchema, body: updateDiagnosticTestSchema }),
  diagnosticController.updateTest,
);

// --------------------------------------------------------------------------
// Diagnostic Orders & Samples
// --------------------------------------------------------------------------
diagnosticRouter.post(
  '/orders',
  authorize(RoleName.RECEPTIONIST, RoleName.DOCTOR, RoleName.ADMIN),
  validateRequest({ body: createTestOrderSchema }),
  diagnosticController.createOrder,
);

diagnosticRouter.get(
  '/orders',
  authorize(
    RoleName.PATIENT,
    RoleName.RECEPTIONIST,
    RoleName.DOCTOR,
    RoleName.LAB_TECHNICIAN,
    RoleName.LAB_REVIEWER,
    RoleName.ADMIN,
  ),
  validateRequest({ query: listTestOrdersQuerySchema }),
  diagnosticController.listOrders,
);

diagnosticRouter.get(
  '/orders/patients/:patientId',
  authorize(
    RoleName.PATIENT,
    RoleName.RECEPTIONIST,
    RoleName.DOCTOR,
    RoleName.LAB_TECHNICIAN,
    RoleName.LAB_REVIEWER,
    RoleName.ADMIN,
  ),
  validateRequest({ params: patientIdParamSchema, query: listTestOrdersQuerySchema }),
  diagnosticController.listPatientOrders,
);

diagnosticRouter.get(
  '/orders/:orderId',
  authorize(
    RoleName.PATIENT,
    RoleName.RECEPTIONIST,
    RoleName.DOCTOR,
    RoleName.LAB_TECHNICIAN,
    RoleName.LAB_REVIEWER,
    RoleName.ADMIN,
  ),
  validateRequest({ params: orderIdParamSchema }),
  diagnosticController.getOrderById,
);

diagnosticRouter.patch(
  '/orders/:orderId/items/:itemId/assign-technician',
  authorize(RoleName.LAB_TECHNICIAN, RoleName.LAB_REVIEWER, RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ params: orderItemParamsSchema, body: assignTechnicianSchema }),
  diagnosticController.assignTechnician,
);

diagnosticRouter.post(
  '/orders/:orderId/samples',
  authorize(RoleName.LAB_TECHNICIAN, RoleName.ADMIN),
  validateRequest({ params: orderIdParamSchema, body: collectSampleSchema }),
  diagnosticController.collectSample,
);

diagnosticRouter.patch(
  '/samples/:sampleId/status',
  authorize(RoleName.LAB_TECHNICIAN, RoleName.ADMIN),
  validateRequest({ params: sampleIdParamSchema, body: updateSampleStatusSchema }),
  diagnosticController.updateSampleStatus,
);

diagnosticRouter.patch(
  '/orders/:orderId/items/:itemId/result',
  authorize(RoleName.LAB_TECHNICIAN, RoleName.ADMIN),
  validateRequest({ params: orderItemParamsSchema, body: enterTestResultSchema }),
  diagnosticController.enterItemResult,
);

// --------------------------------------------------------------------------
// Diagnostic Reports & Review Workflow
// --------------------------------------------------------------------------
diagnosticRouter.post(
  '/reports',
  authorize(RoleName.LAB_TECHNICIAN, RoleName.ADMIN),
  validateRequest({ body: createReportSchema }),
  diagnosticController.createReport,
);

diagnosticRouter.get(
  '/reports',
  authorize(
    RoleName.PATIENT,
    RoleName.DOCTOR,
    RoleName.LAB_TECHNICIAN,
    RoleName.LAB_REVIEWER,
    RoleName.ADMIN,
  ),
  validateRequest({ query: listReportsQuerySchema }),
  diagnosticController.listReports,
);

diagnosticRouter.get(
  '/reports/:reportId',
  authorize(
    RoleName.PATIENT,
    RoleName.DOCTOR,
    RoleName.LAB_TECHNICIAN,
    RoleName.LAB_REVIEWER,
    RoleName.ADMIN,
  ),
  validateRequest({ params: reportIdParamSchema }),
  diagnosticController.getReportById,
);

diagnosticRouter.patch(
  '/reports/:reportId',
  authorize(RoleName.LAB_TECHNICIAN, RoleName.ADMIN),
  validateRequest({ params: reportIdParamSchema, body: updateReportSchema }),
  diagnosticController.updateReport,
);

diagnosticRouter.post(
  '/reports/:reportId/attachment',
  authorize(RoleName.LAB_TECHNICIAN, RoleName.ADMIN),
  validateRequest({ params: reportIdParamSchema }),
  upload.single('file'),
  diagnosticController.uploadAttachment,
);

diagnosticRouter.get(
  '/reports/:reportId/attachment',
  authorize(
    RoleName.PATIENT,
    RoleName.DOCTOR,
    RoleName.LAB_TECHNICIAN,
    RoleName.LAB_REVIEWER,
    RoleName.ADMIN,
  ),
  validateRequest({ params: reportIdParamSchema }),
  diagnosticController.downloadAttachment,
);

diagnosticRouter.post(
  '/reports/:reportId/submit',
  authorize(RoleName.LAB_TECHNICIAN, RoleName.ADMIN),
  validateRequest({ params: reportIdParamSchema }),
  diagnosticController.submitReport,
);

diagnosticRouter.post(
  '/reports/:reportId/review',
  authorize(RoleName.LAB_REVIEWER, RoleName.ADMIN),
  validateRequest({ params: reportIdParamSchema, body: reviewReportSchema }),
  diagnosticController.reviewReport,
);

diagnosticRouter.post(
  '/reports/:reportId/publish',
  authorize(RoleName.LAB_REVIEWER, RoleName.ADMIN),
  validateRequest({ params: reportIdParamSchema }),
  diagnosticController.publishReport,
);

export { diagnosticRouter };
