import { RoleName } from '@prisma/client';
import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { billingController } from './billing.controller';
import {
  createInvoiceSchema,
  invoiceIdParamSchema,
  invoiceItemSchema,
  listInvoicesQuerySchema,
  listPaymentsQuerySchema,
  listRefundsQuerySchema,
  paymentIdParamSchema,
  recordPaymentSchema,
  refundIdParamSchema,
  requestRefundSchema,
  reviewRefundSchema,
  updateInvoiceStatusSchema,
} from './billing.validation';

const billingRouter = Router();

billingRouter.use(authenticate);

// --------------------------------------------------------------------------
// Invoices
// --------------------------------------------------------------------------
billingRouter.post(
  '/invoices',
  authorize(RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ body: createInvoiceSchema }),
  billingController.createInvoice,
);

billingRouter.get(
  '/invoices',
  authorize(RoleName.PATIENT, RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ query: listInvoicesQuerySchema }),
  billingController.listInvoices,
);

billingRouter.get(
  '/invoices/:invoiceId',
  authorize(RoleName.PATIENT, RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ params: invoiceIdParamSchema }),
  billingController.getInvoiceById,
);

billingRouter.post(
  '/invoices/:invoiceId/items',
  authorize(RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ params: invoiceIdParamSchema, body: invoiceItemSchema }),
  billingController.addInvoiceItem,
);

billingRouter.patch(
  '/invoices/:invoiceId/status',
  authorize(RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ params: invoiceIdParamSchema, body: updateInvoiceStatusSchema }),
  billingController.updateInvoiceStatus,
);

// --------------------------------------------------------------------------
// Payments & Receipts
// --------------------------------------------------------------------------
billingRouter.post(
  '/invoices/:invoiceId/payments',
  authorize(RoleName.PATIENT, RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ params: invoiceIdParamSchema, body: recordPaymentSchema }),
  billingController.recordPayment,
);

billingRouter.get(
  '/payments',
  authorize(RoleName.PATIENT, RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ query: listPaymentsQuerySchema }),
  billingController.listPayments,
);

billingRouter.get(
  '/payments/:paymentId/receipt',
  authorize(RoleName.PATIENT, RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ params: paymentIdParamSchema }),
  billingController.getReceipt,
);

// --------------------------------------------------------------------------
// Refunds
// --------------------------------------------------------------------------
billingRouter.post(
  '/invoices/:invoiceId/refunds',
  authorize(RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ params: invoiceIdParamSchema, body: requestRefundSchema }),
  billingController.requestRefund,
);

billingRouter.get(
  '/refunds',
  authorize(RoleName.RECEPTIONIST, RoleName.ADMIN),
  validateRequest({ query: listRefundsQuerySchema }),
  billingController.listRefunds,
);

billingRouter.post(
  '/refunds/:refundId/review',
  authorize(RoleName.ADMIN),
  validateRequest({ params: refundIdParamSchema, body: reviewRefundSchema }),
  billingController.reviewRefund,
);

export { billingRouter };
