import { randomBytes } from 'node:crypto';
import {
  InvoiceStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  RefundStatus,
  RoleName,
} from '@prisma/client';
import { AppError } from '../../utils/app-error';
import {
  addMoney,
  isGreaterThan,
  isLessThan,
  isZeroMoney,
  mulMoney,
  subMoney,
  sumMoney,
  toDecimal,
} from '../../utils/money';
import {
  billingRepository,
  type BillingRepository,
  type InvoiceWithRelations,
  type PaymentWithRelations,
} from './billing.repository';
import type {
  AddInvoiceItemInput,
  BillingActorContext,
  CreateInvoiceInput,
  CreateInvoiceItemInput,
  ListInvoicesQuery,
  ListPaymentsQuery,
  ListRefundsQuery,
  PaymentReceiptDto,
  RecordPaymentInput,
  RequestRefundInput,
  ReviewRefundInput,
  UpdateInvoiceStatusInput,
} from './billing.types';
import { paymentGateway, type PaymentGatewayProvider } from './payment-gateway';

export class BillingService {
  constructor(
    private readonly repository: BillingRepository = billingRepository,
    private readonly gateway: PaymentGatewayProvider = paymentGateway,
  ) {}

  private generateNumber(prefix: string): string {
    const year = new Date().getUTCFullYear();
    const suffix = randomBytes(4).toString('hex').toUpperCase();
    return `${prefix}-${year}-${suffix}`;
  }

  private async ensureBranchAccess(actor: BillingActorContext, branchId: string): Promise<void> {
    if (actor.role === RoleName.ADMIN) return;
    const allowed = await this.repository.hasBranchAccess(actor.userId, branchId);
    if (!allowed) {
      throw AppError.forbidden('You do not have access to this branch');
    }
  }

  private computeLineItem(item: CreateInvoiceItemInput) {
    const unitPrice = toDecimal(item.unitPrice);
    const gross = mulMoney(unitPrice, item.quantity);
    const discountAmount = toDecimal(item.discountAmount ?? '0.00');
    const taxAmount = toDecimal(item.taxAmount ?? '0.00');

    if (isGreaterThan(discountAmount, gross)) {
      throw AppError.badRequest(
        `Discount (${discountAmount.toString()}) cannot exceed line gross (${gross.toString()}) for '${item.description}'`,
      );
    }

    const lineTotal = addMoney(subMoney(gross, discountAmount), taxAmount);
    return {
      itemType: item.itemType,
      diagnosticTestId: item.diagnosticTestId,
      description: item.description,
      quantity: item.quantity,
      unitPrice,
      discountAmount,
      taxAmount,
      lineTotal,
    };
  }

  // --------------------------------------------------------------------------
  // Invoices
  // --------------------------------------------------------------------------

  async createInvoice(input: CreateInvoiceInput, actor: BillingActorContext) {
    await this.ensureBranchAccess(actor, input.branchId);

    const branch = await this.repository.findBranch(input.branchId);
    if (!branch) {
      throw AppError.notFound('Active branch not found');
    }

    const patient = await this.repository.findPatient(input.patientId);
    if (!patient) {
      throw AppError.notFound('Active patient not found');
    }

    if (input.appointmentId) {
      const appt = await this.repository.findAppointment(input.appointmentId);
      if (!appt) throw AppError.notFound('Appointment not found');
      if (appt.patientId !== input.patientId || appt.branchId !== input.branchId) {
        throw AppError.badRequest('Appointment does not match patient and branch');
      }
      if (appt.invoice) {
        throw AppError.conflict('An invoice already exists for this appointment');
      }
    }

    if (input.testOrderId) {
      const order = await this.repository.findTestOrder(input.testOrderId);
      if (!order) throw AppError.notFound('Test order not found');
      if (order.patientId !== input.patientId || order.branchId !== input.branchId) {
        throw AppError.badRequest('Test order does not match patient and branch');
      }
      if (order.invoice) {
        throw AppError.conflict('An invoice already exists for this test order');
      }
    }

    const computedItems = input.items.map((item) => this.computeLineItem(item));
    const subtotal = sumMoney(computedItems.map((i) => i.lineTotal));
    const invoiceDiscount = toDecimal(input.discountAmount ?? '0.00');
    const invoiceTax = toDecimal(input.taxAmount ?? '0.00');

    if (isGreaterThan(invoiceDiscount, subtotal)) {
      throw AppError.badRequest('Invoice discount cannot exceed subtotal');
    }

    const totalAmount = addMoney(subMoney(subtotal, invoiceDiscount), invoiceTax);
    const status = input.issueImmediately ? InvoiceStatus.ISSUED : InvoiceStatus.DRAFT;

    return this.repository.createInvoice({
      invoiceNumber: this.generateNumber('INV'),
      patientId: input.patientId,
      branchId: input.branchId,
      appointmentId: input.appointmentId,
      testOrderId: input.testOrderId,
      issuedById: actor.userId,
      status,
      currency: input.currency ?? 'USD',
      subtotal,
      discountAmount: invoiceDiscount,
      taxAmount: invoiceTax,
      totalAmount,
      balanceDue: totalAmount,
      issuedAt: input.issueImmediately ? new Date() : undefined,
      dueDate: input.dueDate,
      notes: input.notes,
      items: computedItems,
    });
  }

  async getInvoiceById(invoiceId: string, actor: BillingActorContext) {
    const invoice = await this.repository.findInvoiceById(invoiceId);
    if (!invoice) {
      throw AppError.notFound('Invoice not found');
    }

    if (actor.role === RoleName.PATIENT) {
      if (invoice.patient.userId !== actor.userId) {
        throw AppError.forbidden('You can only view your own invoices');
      }
    } else {
      await this.ensureBranchAccess(actor, invoice.branchId);
    }

    return invoice;
  }

  async listInvoices(query: ListInvoicesQuery, actor: BillingActorContext) {
    const scope: { patientId?: string | undefined; branchIds?: string[] | undefined } = {};

    if (actor.role === RoleName.PATIENT) {
      const patient = await this.repository.findPatientByUserId(actor.userId);
      if (!patient) {
        return {
          items: [],
          meta: { page: query.page, limit: query.limit, total: 0, totalPages: 0 },
        };
      }
      if (query.patientId && query.patientId !== patient.id) {
        throw AppError.forbidden('Patients can only view their own invoices');
      }
      scope.patientId = patient.id;
    } else if (actor.role !== RoleName.ADMIN) {
      if (query.branchId) {
        await this.ensureBranchAccess(actor, query.branchId);
      } else {
        scope.branchIds = await this.repository.getUserBranchIds(actor.userId);
      }
    }

    const { items, total } = await this.repository.listInvoices(query, scope);
    return {
      items,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async addInvoiceItem(
    invoiceId: string,
    input: AddInvoiceItemInput,
    actor: BillingActorContext,
  ) {
    const invoice = await this.repository.findInvoiceById(invoiceId);
    if (!invoice) {
      throw AppError.notFound('Invoice not found');
    }

    await this.ensureBranchAccess(actor, invoice.branchId);

    if (
      invoice.status !== InvoiceStatus.DRAFT &&
      invoice.status !== InvoiceStatus.ISSUED
    ) {
      throw AppError.badRequest(`Cannot add items to an invoice with status ${invoice.status}`);
    }

    if (isGreaterThan(invoice.paidAmount, 0)) {
      throw AppError.badRequest('Cannot modify items after payments have been recorded');
    }

    const item = this.computeLineItem(input);
    const newSubtotal = addMoney(invoice.subtotal, item.lineTotal);
    const newTotalAmount = addMoney(
      subMoney(newSubtotal, invoice.discountAmount),
      invoice.taxAmount,
    );
    const newBalanceDue = subMoney(newTotalAmount, invoice.paidAmount);

    return this.repository.addInvoiceItemAndRecalculate({
      invoiceId,
      branchId: invoice.branchId,
      actorId: actor.userId,
      item,
      newSubtotal,
      newTotalAmount,
      newBalanceDue,
    });
  }

  async updateInvoiceStatus(
    invoiceId: string,
    input: UpdateInvoiceStatusInput,
    actor: BillingActorContext,
  ) {
    const invoice = await this.repository.findInvoiceById(invoiceId);
    if (!invoice) {
      throw AppError.notFound('Invoice not found');
    }

    await this.ensureBranchAccess(actor, invoice.branchId);

    if (input.status === 'ISSUED') {
      if (invoice.status !== InvoiceStatus.DRAFT) {
        throw AppError.badRequest('Only DRAFT invoices can be issued');
      }
      return this.repository.updateInvoiceStatus({
        invoiceId,
        branchId: invoice.branchId,
        status: InvoiceStatus.ISSUED,
        actorId: actor.userId,
      });
    }

    // VOID
    if (isGreaterThan(invoice.paidAmount, 0)) {
      throw AppError.badRequest('Cannot void an invoice that already has payments; issue a refund instead');
    }
    if (invoice.status === InvoiceStatus.VOID) {
      throw AppError.badRequest('Invoice is already void');
    }

    return this.repository.updateInvoiceStatus({
      invoiceId,
      branchId: invoice.branchId,
      status: InvoiceStatus.VOID,
      voidReason: input.voidReason,
      actorId: actor.userId,
    });
  }

  // --------------------------------------------------------------------------
  // Payments & Receipts
  // --------------------------------------------------------------------------

  private ensureInvoicePayable(invoice: InvoiceWithRelations, amount: Prisma.Decimal): void {
    if (
      invoice.status === InvoiceStatus.VOID ||
      invoice.status === InvoiceStatus.PAID ||
      invoice.status === InvoiceStatus.REFUNDED
    ) {
      throw AppError.badRequest(`Invoice with status ${invoice.status} cannot accept payments`);
    }

    if (isZeroMoney(invoice.balanceDue) || isLessThan(invoice.balanceDue, 0)) {
      throw AppError.badRequest('Invoice has no remaining balance due');
    }

    if (isGreaterThan(amount, invoice.balanceDue)) {
      throw AppError.badRequest(
        `Payment amount (${amount.toString()}) exceeds outstanding balance (${invoice.balanceDue.toString()})`,
      );
    }
  }

  async recordPayment(
    invoiceId: string,
    input: RecordPaymentInput,
    actor: BillingActorContext,
  ): Promise<PaymentWithRelations> {
    const invoice = await this.repository.findInvoiceById(invoiceId);
    if (!invoice) {
      throw AppError.notFound('Invoice not found');
    }

    if (actor.role === RoleName.PATIENT) {
      if (invoice.patient.userId !== actor.userId) {
        throw AppError.forbidden('Patients can only pay their own invoices');
      }
      if (input.method !== PaymentMethod.ONLINE) {
        throw AppError.forbidden('Patients can only initiate ONLINE payments');
      }
    } else {
      await this.ensureBranchAccess(actor, invoice.branchId);
    }

    const amount = toDecimal(input.amount);
    const idempotencyKey = input.idempotencyKey?.trim();
    const txRef = idempotencyKey
      ? `IDEM:${idempotencyKey}`
      : (input.transactionReference ?? this.generateNumber('TXN'));

    // Check idempotency before charging or inserting
    const existingByRef = await this.repository.findPaymentByTransactionRef(txRef);
    if (existingByRef) {
      if (
        existingByRef.invoiceId !== invoiceId ||
        !isZeroMoney(subMoney(existingByRef.amount, amount))
      ) {
        throw AppError.conflict(
          'Idempotency key / transaction reference already used for a different payment',
        );
      }
      return existingByRef;
    }

    this.ensureInvoicePayable(invoice, amount);

    let paymentStatus: PaymentStatus = PaymentStatus.SUCCEEDED;
    let finalTxRef = txRef;

    if (input.method === PaymentMethod.ONLINE) {
      const gatewayResult = await this.gateway.chargeOnline({
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        amount,
        currency: invoice.currency,
        idempotencyKey: txRef,
        simulateFailure: input.simulateFailure,
      });

      if (!idempotencyKey && !input.transactionReference) {
        finalTxRef = gatewayResult.gatewayReference;
      }

      if (gatewayResult.status === 'FAILED') {
        paymentStatus = PaymentStatus.FAILED;
      }
    }

    const newPaidAmount =
      paymentStatus === PaymentStatus.SUCCEEDED
        ? addMoney(invoice.paidAmount, amount)
        : toDecimal(invoice.paidAmount);

    const newBalanceDue = subMoney(invoice.totalAmount, newPaidAmount);
    const newInvoiceStatus =
      paymentStatus !== PaymentStatus.SUCCEEDED
        ? invoice.status
        : isZeroMoney(newBalanceDue)
          ? InvoiceStatus.PAID
          : InvoiceStatus.PARTIALLY_PAID;

    try {
      const payment = await this.repository.recordPaymentTransaction({
        paymentNumber: this.generateNumber('PAY'),
        invoiceId: invoice.id,
        branchId: invoice.branchId,
        patientUserId: invoice.patient.userId,
        invoiceNumber: invoice.invoiceNumber,
        currency: invoice.currency,
        receivedById: actor.userId,
        amount,
        method: input.method,
        status: paymentStatus,
        transactionReference: finalTxRef,
        notes: input.notes,
        newPaidAmount,
        newBalanceDue,
        newInvoiceStatus,
      });

      if (payment.status === PaymentStatus.FAILED) {
        throw AppError.badRequest('Online payment was declined by the payment gateway');
      }

      return payment;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const concurrent = await this.repository.findPaymentByTransactionRef(finalTxRef);
        if (concurrent && concurrent.invoiceId === invoiceId) {
          return concurrent;
        }
        throw AppError.conflict('Duplicate payment transaction reference');
      }
      throw error;
    }
  }

  async listPayments(query: ListPaymentsQuery, actor: BillingActorContext) {
    const scope: { patientId?: string | undefined; branchIds?: string[] | undefined } = {};

    if (actor.role === RoleName.PATIENT) {
      const patient = await this.repository.findPatientByUserId(actor.userId);
      if (!patient) {
        return {
          items: [],
          meta: { page: query.page, limit: query.limit, total: 0, totalPages: 0 },
        };
      }
      scope.patientId = patient.id;
    } else if (actor.role !== RoleName.ADMIN) {
      if (query.branchId) {
        await this.ensureBranchAccess(actor, query.branchId);
      } else {
        scope.branchIds = await this.repository.getUserBranchIds(actor.userId);
      }
    }

    const { items, total } = await this.repository.listPayments(query, scope);
    return {
      items,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async getPaymentReceipt(
    paymentId: string,
    actor: BillingActorContext,
  ): Promise<PaymentReceiptDto> {
    const payment = await this.repository.findPaymentById(paymentId);
    if (!payment) {
      throw AppError.notFound('Payment not found');
    }

    if (actor.role === RoleName.PATIENT) {
      if (payment.invoice.patient.userId !== actor.userId) {
        throw AppError.forbidden('You can only view receipts for your own payments');
      }
    } else {
      await this.ensureBranchAccess(actor, payment.branchId);
    }

    return {
      receiptNumber: `RCP-${payment.paymentNumber}`,
      paymentId: payment.id,
      paymentNumber: payment.paymentNumber,
      transactionReference: payment.transactionReference,
      paidAt: payment.paidAt.toISOString(),
      method: payment.method,
      status: payment.status,
      amountPaid: toDecimal(payment.amount).toFixed(2),
      currency: payment.invoice.currency,
      invoice: {
        id: payment.invoice.id,
        invoiceNumber: payment.invoice.invoiceNumber,
        status: payment.invoice.status,
        totalAmount: toDecimal(payment.invoice.totalAmount).toFixed(2),
        totalPaidToDate: toDecimal(payment.invoice.paidAmount).toFixed(2),
        refundedAmount: toDecimal(payment.invoice.refundedAmount).toFixed(2),
        outstandingBalance: toDecimal(payment.invoice.balanceDue).toFixed(2),
      },
      patient: {
        id: payment.invoice.patient.id,
        patientCode: payment.invoice.patient.patientCode,
        fullName: `${payment.invoice.patient.firstName} ${payment.invoice.patient.lastName}`,
      },
      branch: payment.branch,
    };
  }

  // --------------------------------------------------------------------------
  // Refunds
  // --------------------------------------------------------------------------

  async requestRefund(
    invoiceId: string,
    input: RequestRefundInput,
    actor: BillingActorContext,
  ) {
    const invoice = await this.repository.findInvoiceById(invoiceId);
    if (!invoice) {
      throw AppError.notFound('Invoice not found');
    }

    await this.ensureBranchAccess(actor, invoice.branchId);

    const payment = await this.repository.findPaymentById(input.paymentId);
    if (!payment || payment.invoiceId !== invoiceId) {
      throw AppError.notFound('Payment not found on this invoice');
    }

    if (payment.status !== PaymentStatus.SUCCEEDED) {
      throw AppError.badRequest('Only SUCCEEDED payments can be refunded');
    }

    const alreadyRefundedOnPayment = sumMoney(
      payment.refunds
        .filter((r) => r.status === RefundStatus.PROCESSED || r.status === RefundStatus.APPROVED)
        .map((r) => r.amount),
    );
    const refundableRemaining = subMoney(payment.amount, alreadyRefundedOnPayment);
    const requestedAmount = toDecimal(input.amount);

    if (isGreaterThan(requestedAmount, refundableRemaining)) {
      throw AppError.badRequest(
        `Requested refund (${requestedAmount.toString()}) exceeds refundable amount (${refundableRemaining.toString()})`,
      );
    }

    return this.repository.createRefundRequest({
      refundNumber: this.generateNumber('REF'),
      invoiceId,
      paymentId: payment.id,
      branchId: invoice.branchId,
      requestedById: actor.userId,
      amount: requestedAmount,
      reason: input.reason,
    });
  }

  async reviewRefund(
    refundId: string,
    input: ReviewRefundInput,
    actor: BillingActorContext,
  ) {
    const refund = await this.repository.findRefundById(refundId);
    if (!refund) {
      throw AppError.notFound('Refund request not found');
    }

    if (refund.status !== RefundStatus.REQUESTED) {
      throw AppError.badRequest(
        `Refund with status ${refund.status} cannot be modified (completed refunds are immutable)`,
      );
    }

    if (input.decision === 'REJECTED') {
      return this.repository.rejectRefund({
        refundId,
        branchId: refund.branchId,
        approvedById: actor.userId,
        rejectedReason: input.rejectedReason ?? 'Rejected by administrator',
      });
    }

    let refundReference = this.generateNumber('RFD');
    if (refund.payment.method === PaymentMethod.ONLINE) {
      const gatewayRefund = await this.gateway.refundOnline({
        paymentReference: refund.payment.transactionReference ?? refund.payment.paymentNumber,
        amount: toDecimal(refund.amount),
        currency: refund.invoice.currency,
        reason: refund.reason,
      });
      refundReference = gatewayRefund.refundReference;
    }

    const newRefundedAmount = addMoney(refund.invoice.refundedAmount, refund.amount);
    const newInvoiceStatus = isLessThan(newRefundedAmount, refund.invoice.paidAmount)
      ? InvoiceStatus.PARTIALLY_REFUNDED
      : InvoiceStatus.REFUNDED;

    return this.repository.approveAndProcessRefund({
      refundId,
      invoiceId: refund.invoiceId,
      branchId: refund.branchId,
      patientUserId: refund.invoice.patient.userId,
      refundNumber: refund.refundNumber,
      amount: toDecimal(refund.amount),
      currency: refund.invoice.currency,
      approvedById: actor.userId,
      refundReference,
      newRefundedAmount,
      newInvoiceStatus,
    });
  }

  async listRefunds(query: ListRefundsQuery, actor: BillingActorContext) {
    const scope: { branchIds?: string[] | undefined } = {};
    if (actor.role !== RoleName.ADMIN) {
      if (query.branchId) {
        await this.ensureBranchAccess(actor, query.branchId);
      } else {
        scope.branchIds = await this.repository.getUserBranchIds(actor.userId);
      }
    }

    const { items, total } = await this.repository.listRefunds(query, scope);
    return {
      items,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }
}

export const billingService = new BillingService();
