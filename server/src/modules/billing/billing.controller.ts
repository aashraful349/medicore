import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { AppError } from '../../utils/app-error';
import { billingService, type BillingService } from './billing.service';
import type {
  AddInvoiceItemInput,
  BillingActorContext,
  CreateInvoiceInput,
  ListInvoicesQuery,
  ListPaymentsQuery,
  ListRefundsQuery,
  RecordPaymentInput,
  RequestRefundInput,
  ReviewRefundInput,
  UpdateInvoiceStatusInput,
} from './billing.types';

function getActor(req: Request): BillingActorContext {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }
  return { userId: req.user.sub, role: req.user.role };
}

export class BillingController {
  constructor(private readonly service: BillingService = billingService) {}

  createInvoice = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const input = req.body as CreateInvoiceInput;
    const invoice = await this.service.createInvoice(input, actor);
    sendSuccess(res, invoice, 'Invoice generated successfully', 201);
  };

  listInvoices = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const query = req.query as unknown as ListInvoicesQuery;
    const result = await this.service.listInvoices(query, actor);
    sendSuccess(res, result.items, 'Invoices retrieved successfully', 200, result.meta);
  };

  getInvoiceById = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const invoiceId = req.params['invoiceId'] as string;
    const invoice = await this.service.getInvoiceById(invoiceId, actor);
    sendSuccess(res, invoice, 'Invoice retrieved successfully');
  };

  addInvoiceItem = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const invoiceId = req.params['invoiceId'] as string;
    const input = req.body as AddInvoiceItemInput;
    const invoice = await this.service.addInvoiceItem(invoiceId, input, actor);
    sendSuccess(res, invoice, 'Invoice item added successfully');
  };

  updateInvoiceStatus = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const invoiceId = req.params['invoiceId'] as string;
    const input = req.body as UpdateInvoiceStatusInput;
    const invoice = await this.service.updateInvoiceStatus(invoiceId, input, actor);
    sendSuccess(res, invoice, `Invoice status updated to ${invoice.status}`);
  };

  recordPayment = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const invoiceId = req.params['invoiceId'] as string;
    const input = req.body as RecordPaymentInput;
    const headerIdemKey = req.get('idempotency-key');
    const mergedInput: RecordPaymentInput = {
      ...input,
      ...(headerIdemKey && !input.idempotencyKey ? { idempotencyKey: headerIdemKey } : {}),
    };
    const payment = await this.service.recordPayment(invoiceId, mergedInput, actor);
    sendSuccess(res, payment, 'Payment recorded successfully', 201);
  };

  listPayments = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const query = req.query as unknown as ListPaymentsQuery;
    const result = await this.service.listPayments(query, actor);
    sendSuccess(res, result.items, 'Payments retrieved successfully', 200, result.meta);
  };

  getReceipt = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const paymentId = req.params['paymentId'] as string;
    const receipt = await this.service.getPaymentReceipt(paymentId, actor);
    sendSuccess(res, receipt, 'Payment receipt generated successfully');
  };

  requestRefund = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const invoiceId = req.params['invoiceId'] as string;
    const input = req.body as RequestRefundInput;
    const refund = await this.service.requestRefund(invoiceId, input, actor);
    sendSuccess(res, refund, 'Refund request submitted successfully', 201);
  };

  listRefunds = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const query = req.query as unknown as ListRefundsQuery;
    const result = await this.service.listRefunds(query, actor);
    sendSuccess(res, result.items, 'Refunds retrieved successfully', 200, result.meta);
  };

  reviewRefund = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const refundId = req.params['refundId'] as string;
    const input = req.body as ReviewRefundInput;
    const refund = await this.service.reviewRefund(refundId, input, actor);
    sendSuccess(res, refund, `Refund ${refund.status.toLowerCase()} successfully`);
  };
}

export const billingController = new BillingController();
