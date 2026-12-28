import {
  AuditAction,
  InvoiceItemType,
  InvoiceStatus,
  NotificationChannel,
  NotificationType,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  RefundStatus,
} from '@prisma/client';
import { prisma } from '../../config/database';
import type {
  ListInvoicesQuery,
  ListPaymentsQuery,
  ListRefundsQuery,
} from './billing.types';

const invoiceInclude = {
  patient: {
    select: {
      id: true,
      userId: true,
      patientCode: true,
      firstName: true,
      lastName: true,
      phone: true,
      email: true,
    },
  },
  branch: {
    select: { id: true, code: true, name: true, city: true },
  },
  items: {
    orderBy: { createdAt: 'asc' },
    include: {
      diagnosticTest: {
        select: { id: true, code: true, name: true },
      },
    },
  },
  payments: {
    orderBy: { paidAt: 'desc' },
  },
  refunds: {
    orderBy: { createdAt: 'desc' },
  },
} satisfies Prisma.InvoiceInclude;

const paymentInclude = {
  invoice: {
    select: {
      id: true,
      invoiceNumber: true,
      status: true,
      currency: true,
      totalAmount: true,
      paidAmount: true,
      refundedAmount: true,
      balanceDue: true,
      patient: {
        select: {
          id: true,
          userId: true,
          patientCode: true,
          firstName: true,
          lastName: true,
        },
      },
    },
  },
  branch: {
    select: { id: true, code: true, name: true },
  },
  receivedBy: {
    select: { id: true, firstName: true, lastName: true },
  },
  refunds: true,
} satisfies Prisma.PaymentInclude;

const refundInclude = {
  invoice: {
    select: {
      id: true,
      invoiceNumber: true,
      status: true,
      currency: true,
      totalAmount: true,
      paidAmount: true,
      refundedAmount: true,
      balanceDue: true,
      patient: {
        select: {
          id: true,
          userId: true,
          patientCode: true,
          firstName: true,
          lastName: true,
        },
      },
    },
  },
  payment: {
    select: {
      id: true,
      paymentNumber: true,
      amount: true,
      method: true,
      transactionReference: true,
    },
  },
  branch: {
    select: { id: true, code: true, name: true },
  },
  requestedBy: {
    select: { id: true, firstName: true, lastName: true },
  },
  approvedBy: {
    select: { id: true, firstName: true, lastName: true },
  },
} satisfies Prisma.RefundInclude;

export type InvoiceWithRelations = Prisma.InvoiceGetPayload<{
  include: typeof invoiceInclude;
}>;

export type PaymentWithRelations = Prisma.PaymentGetPayload<{
  include: typeof paymentInclude;
}>;

export type RefundWithRelations = Prisma.RefundGetPayload<{
  include: typeof refundInclude;
}>;

export class BillingRepository {
  async hasBranchAccess(userId: string, branchId: string): Promise<boolean> {
    const access = await prisma.userBranchAccess.findUnique({
      where: { userId_branchId: { userId, branchId } },
      select: { revokedAt: true, branch: { select: { isActive: true } } },
    });
    return Boolean(access && access.revokedAt === null && access.branch.isActive);
  }

  async getUserBranchIds(userId: string): Promise<string[]> {
    const rows = await prisma.userBranchAccess.findMany({
      where: { userId, revokedAt: null, branch: { isActive: true } },
      select: { branchId: true },
    });
    return rows.map((r) => r.branchId);
  }

  async findBranch(branchId: string) {
    return prisma.branch.findFirst({ where: { id: branchId, isActive: true } });
  }

  async findPatient(patientId: string) {
    return prisma.patient.findFirst({ where: { id: patientId, deletedAt: null, isActive: true } });
  }

  async findPatientByUserId(userId: string) {
    return prisma.patient.findFirst({ where: { userId, deletedAt: null, isActive: true } });
  }

  async findAppointment(appointmentId: string) {
    return prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: { invoice: { select: { id: true } } },
    });
  }

  async findTestOrder(testOrderId: string) {
    return prisma.testOrder.findUnique({
      where: { id: testOrderId },
      include: { invoice: { select: { id: true } } },
    });
  }

  async createInvoice(params: {
    invoiceNumber: string;
    patientId: string;
    branchId: string;
    appointmentId?: string | undefined;
    testOrderId?: string | undefined;
    issuedById: string;
    status: InvoiceStatus;
    currency: string;
    subtotal: Prisma.Decimal;
    discountAmount: Prisma.Decimal;
    taxAmount: Prisma.Decimal;
    totalAmount: Prisma.Decimal;
    balanceDue: Prisma.Decimal;
    issuedAt?: Date | undefined;
    dueDate?: Date | undefined;
    notes?: string | undefined;
    items: Array<{
      itemType: InvoiceItemType;
      diagnosticTestId?: string | undefined;
      description: string;
      quantity: number;
      unitPrice: Prisma.Decimal;
      discountAmount: Prisma.Decimal;
      taxAmount: Prisma.Decimal;
      lineTotal: Prisma.Decimal;
    }>;
  }): Promise<InvoiceWithRelations> {
    return prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.create({
        data: {
          invoiceNumber: params.invoiceNumber,
          patientId: params.patientId,
          branchId: params.branchId,
          issuedById: params.issuedById,
          status: params.status,
          currency: params.currency,
          subtotal: params.subtotal,
          discountAmount: params.discountAmount,
          taxAmount: params.taxAmount,
          totalAmount: params.totalAmount,
          paidAmount: new Prisma.Decimal('0.00'),
          refundedAmount: new Prisma.Decimal('0.00'),
          balanceDue: params.balanceDue,
          ...(params.appointmentId !== undefined ? { appointmentId: params.appointmentId } : {}),
          ...(params.testOrderId !== undefined ? { testOrderId: params.testOrderId } : {}),
          ...(params.issuedAt !== undefined ? { issuedAt: params.issuedAt } : {}),
          ...(params.dueDate !== undefined ? { dueDate: params.dueDate } : {}),
          ...(params.notes !== undefined ? { notes: params.notes } : {}),
          items: {
            create: params.items.map((item) => ({
              itemType: item.itemType,
              description: item.description,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              discountAmount: item.discountAmount,
              taxAmount: item.taxAmount,
              lineTotal: item.lineTotal,
              ...(item.diagnosticTestId !== undefined
                ? { diagnosticTestId: item.diagnosticTestId }
                : {}),
            })),
          },
        },
        include: invoiceInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId: params.issuedById,
          branchId: params.branchId,
          action: AuditAction.CREATE,
          entityType: 'Invoice',
          entityId: invoice.id,
          description: `Generated invoice ${invoice.invoiceNumber} for ${invoice.totalAmount.toString()} ${invoice.currency}.`,
        },
      });

      return invoice;
    });
  }

  async findInvoiceById(invoiceId: string): Promise<InvoiceWithRelations | null> {
    return prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: invoiceInclude,
    });
  }

  async listInvoices(
    query: ListInvoicesQuery,
    scope: { patientId?: string | undefined; branchIds?: string[] | undefined },
  ) {
    const where: Prisma.InvoiceWhereInput = {};
    if (scope.patientId) {
      where.patientId = scope.patientId;
    } else if (query.patientId) {
      where.patientId = query.patientId;
    }

    if (query.branchId) {
      where.branchId = query.branchId;
    } else if (scope.branchIds) {
      where.branchId = { in: scope.branchIds };
    }

    if (query.status) where.status = query.status;

    if (query.search) {
      where.OR = [
        { invoiceNumber: { contains: query.search, mode: 'insensitive' } },
        { patient: { firstName: { contains: query.search, mode: 'insensitive' } } },
        { patient: { lastName: { contains: query.search, mode: 'insensitive' } } },
        { patient: { patientCode: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        include: invoiceInclude,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      prisma.invoice.count({ where }),
    ]);

    return { items, total };
  }

  async addInvoiceItemAndRecalculate(params: {
    invoiceId: string;
    branchId: string;
    actorId: string;
    item: {
      itemType: InvoiceItemType;
      diagnosticTestId?: string | undefined;
      description: string;
      quantity: number;
      unitPrice: Prisma.Decimal;
      discountAmount: Prisma.Decimal;
      taxAmount: Prisma.Decimal;
      lineTotal: Prisma.Decimal;
    };
    newSubtotal: Prisma.Decimal;
    newTotalAmount: Prisma.Decimal;
    newBalanceDue: Prisma.Decimal;
  }): Promise<InvoiceWithRelations> {
    return prisma.$transaction(async (tx) => {
      await tx.invoiceItem.create({
        data: {
          invoiceId: params.invoiceId,
          itemType: params.item.itemType,
          description: params.item.description,
          quantity: params.item.quantity,
          unitPrice: params.item.unitPrice,
          discountAmount: params.item.discountAmount,
          taxAmount: params.item.taxAmount,
          lineTotal: params.item.lineTotal,
          ...(params.item.diagnosticTestId !== undefined
            ? { diagnosticTestId: params.item.diagnosticTestId }
            : {}),
        },
      });

      const updated = await tx.invoice.update({
        where: { id: params.invoiceId },
        data: {
          subtotal: params.newSubtotal,
          totalAmount: params.newTotalAmount,
          balanceDue: params.newBalanceDue,
        },
        include: invoiceInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId: params.actorId,
          branchId: params.branchId,
          action: AuditAction.UPDATE,
          entityType: 'Invoice',
          entityId: updated.id,
          description: `Added line item to invoice ${updated.invoiceNumber}.`,
        },
      });

      return updated;
    });
  }

  async updateInvoiceStatus(params: {
    invoiceId: string;
    branchId: string;
    status: InvoiceStatus;
    voidReason?: string | undefined;
    actorId: string;
  }): Promise<InvoiceWithRelations> {
    return prisma.$transaction(async (tx) => {
      const now = new Date();
      const updated = await tx.invoice.update({
        where: { id: params.invoiceId },
        data: {
          status: params.status,
          ...(params.status === InvoiceStatus.ISSUED ? { issuedAt: now } : {}),
          ...(params.status === InvoiceStatus.VOID
            ? { voidedAt: now, voidReason: params.voidReason ?? 'Voided by staff' }
            : {}),
        },
        include: invoiceInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId: params.actorId,
          branchId: params.branchId,
          action: AuditAction.STATUS_CHANGE,
          entityType: 'Invoice',
          entityId: updated.id,
          description: `Changed invoice ${updated.invoiceNumber} status to ${params.status}.`,
        },
      });

      return updated;
    });
  }

  // --------------------------------------------------------------------------
  // Payments
  // --------------------------------------------------------------------------

  async findPaymentById(paymentId: string): Promise<PaymentWithRelations | null> {
    return prisma.payment.findUnique({
      where: { id: paymentId },
      include: paymentInclude,
    });
  }

  async findPaymentByTransactionRef(transactionReference: string): Promise<PaymentWithRelations | null> {
    return prisma.payment.findUnique({
      where: { transactionReference },
      include: paymentInclude,
    });
  }

  async recordPaymentTransaction(params: {
    paymentNumber: string;
    invoiceId: string;
    branchId: string;
    patientUserId: string | null;
    invoiceNumber: string;
    currency: string;
    receivedById: string;
    amount: Prisma.Decimal;
    method: PaymentMethod;
    status: PaymentStatus;
    transactionReference: string;
    notes?: string | undefined;
    newPaidAmount: Prisma.Decimal;
    newBalanceDue: Prisma.Decimal;
    newInvoiceStatus: InvoiceStatus;
  }): Promise<PaymentWithRelations> {
    return prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          paymentNumber: params.paymentNumber,
          invoiceId: params.invoiceId,
          branchId: params.branchId,
          receivedById: params.receivedById,
          amount: params.amount,
          method: params.method,
          status: params.status,
          transactionReference: params.transactionReference,
          ...(params.notes !== undefined ? { notes: params.notes } : {}),
        },
        include: paymentInclude,
      });

      if (params.status === PaymentStatus.SUCCEEDED) {
        await tx.invoice.update({
          where: { id: params.invoiceId },
          data: {
            paidAmount: params.newPaidAmount,
            balanceDue: params.newBalanceDue,
            status: params.newInvoiceStatus,
          },
        });

        if (params.patientUserId) {
          await tx.notification.create({
            data: {
              userId: params.patientUserId,
              branchId: params.branchId,
              type: NotificationType.PAYMENT_RECEIVED,
              channel: NotificationChannel.IN_APP,
              title: 'Payment Received',
              message: `Payment ${params.paymentNumber} of ${params.amount.toString()} ${params.currency} received for invoice ${params.invoiceNumber}.`,
              entityType: 'Payment',
              entityId: payment.id,
              sentAt: new Date(),
            },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          actorId: params.receivedById,
          branchId: params.branchId,
          action: AuditAction.PAYMENT,
          entityType: 'Payment',
          entityId: payment.id,
          description: `Recorded ${params.status} payment ${payment.paymentNumber} (${params.amount.toString()} ${params.currency}) via ${params.method}.`,
        },
      });

      // Re-fetch with updated invoice balances
      const refreshed = await tx.payment.findUniqueOrThrow({
        where: { id: payment.id },
        include: paymentInclude,
      });

      return refreshed;
    });
  }

  async listPayments(
    query: ListPaymentsQuery,
    scope: { patientId?: string | undefined; branchIds?: string[] | undefined },
  ) {
    const where: Prisma.PaymentWhereInput = {};
    if (query.invoiceId) where.invoiceId = query.invoiceId;
    if (query.method) where.method = query.method;
    if (query.status) where.status = query.status;

    if (query.branchId) {
      where.branchId = query.branchId;
    } else if (scope.branchIds) {
      where.branchId = { in: scope.branchIds };
    }

    if (scope.patientId) {
      where.invoice = { patientId: scope.patientId };
    }

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        include: paymentInclude,
        orderBy: { paidAt: 'desc' },
        skip,
        take: query.limit,
      }),
      prisma.payment.count({ where }),
    ]);

    return { items, total };
  }

  // --------------------------------------------------------------------------
  // Refunds
  // --------------------------------------------------------------------------

  async findRefundById(refundId: string): Promise<RefundWithRelations | null> {
    return prisma.refund.findUnique({
      where: { id: refundId },
      include: refundInclude,
    });
  }

  async createRefundRequest(params: {
    refundNumber: string;
    invoiceId: string;
    paymentId: string;
    branchId: string;
    requestedById: string;
    amount: Prisma.Decimal;
    reason: string;
  }): Promise<RefundWithRelations> {
    return prisma.$transaction(async (tx) => {
      const refund = await tx.refund.create({
        data: {
          refundNumber: params.refundNumber,
          invoiceId: params.invoiceId,
          paymentId: params.paymentId,
          branchId: params.branchId,
          requestedById: params.requestedById,
          amount: params.amount,
          reason: params.reason,
          status: RefundStatus.REQUESTED,
        },
        include: refundInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId: params.requestedById,
          branchId: params.branchId,
          action: AuditAction.REFUND,
          entityType: 'Refund',
          entityId: refund.id,
          description: `Requested refund ${refund.refundNumber} for ${refund.amount.toString()}.`,
        },
      });

      return refund;
    });
  }

  async rejectRefund(params: {
    refundId: string;
    branchId: string;
    approvedById: string;
    rejectedReason: string;
  }): Promise<RefundWithRelations> {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.refund.update({
        where: { id: params.refundId },
        data: {
          status: RefundStatus.REJECTED,
          approvedById: params.approvedById,
          rejectedReason: params.rejectedReason,
        },
        include: refundInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId: params.approvedById,
          branchId: params.branchId,
          action: AuditAction.REJECT,
          entityType: 'Refund',
          entityId: updated.id,
          description: `Rejected refund ${updated.refundNumber}.`,
        },
      });

      return updated;
    });
  }

  async approveAndProcessRefund(params: {
    refundId: string;
    invoiceId: string;
    branchId: string;
    patientUserId: string | null;
    refundNumber: string;
    amount: Prisma.Decimal;
    currency: string;
    approvedById: string;
    refundReference: string;
    newRefundedAmount: Prisma.Decimal;
    newInvoiceStatus: InvoiceStatus;
  }): Promise<RefundWithRelations> {
    return prisma.$transaction(async (tx) => {
      const now = new Date();
      const updated = await tx.refund.update({
        where: { id: params.refundId },
        data: {
          status: RefundStatus.PROCESSED,
          approvedById: params.approvedById,
          refundReference: params.refundReference,
          processedAt: now,
        },
        include: refundInclude,
      });

      await tx.invoice.update({
        where: { id: params.invoiceId },
        data: {
          refundedAmount: params.newRefundedAmount,
          status: params.newInvoiceStatus,
        },
      });

      if (params.patientUserId) {
        await tx.notification.create({
          data: {
            userId: params.patientUserId,
            branchId: params.branchId,
            type: NotificationType.REFUND_UPDATE,
            channel: NotificationChannel.IN_APP,
            title: 'Refund Processed',
            message: `Refund ${params.refundNumber} of ${params.amount.toString()} ${params.currency} has been processed.`,
            entityType: 'Refund',
            entityId: updated.id,
            sentAt: now,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: params.approvedById,
          branchId: params.branchId,
          action: AuditAction.REFUND,
          entityType: 'Refund',
          entityId: updated.id,
          description: `Approved and processed refund ${updated.refundNumber} (${params.amount.toString()} ${params.currency}).`,
        },
      });

      return tx.refund.findUniqueOrThrow({
        where: { id: updated.id },
        include: refundInclude,
      });
    });
  }

  async listRefunds(
    query: ListRefundsQuery,
    scope: { branchIds?: string[] | undefined },
  ) {
    const where: Prisma.RefundWhereInput = {};
    if (query.invoiceId) where.invoiceId = query.invoiceId;
    if (query.status) where.status = query.status;
    if (query.branchId) {
      where.branchId = query.branchId;
    } else if (scope.branchIds) {
      where.branchId = { in: scope.branchIds };
    }

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      prisma.refund.findMany({
        where,
        include: refundInclude,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      prisma.refund.count({ where }),
    ]);

    return { items, total };
  }
}

export const billingRepository = new BillingRepository();
