import {
  AppointmentStatus,
  InvoiceStatus,
  PaymentStatus,
  Prisma,
} from '@prisma/client';
import { prisma } from '../../config/database';
import { toDecimal } from '../../utils/money';

export interface AnalyticsScope {
  branchIds?: string[] | undefined; // undefined means all branches (ADMIN)
  fromDate?: Date | undefined;
  toDate?: Date | undefined;
}

export class AnalyticsRepository {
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

  private buildBranchFilter(branchIds?: string[]) {
    return branchIds ? { in: branchIds } : undefined;
  }

  private buildDateRange(fromDate?: Date, toDate?: Date) {
    if (!fromDate && !toDate) return undefined;
    return {
      ...(fromDate ? { gte: fromDate } : {}),
      ...(toDate ? { lte: toDate } : {}),
    };
  }

  async getOverview(scope: AnalyticsScope) {
    const branchFilter = this.buildBranchFilter(scope.branchIds);
    const apptDateFilter = this.buildDateRange(scope.fromDate, scope.toDate);
    const createdRange = this.buildDateRange(scope.fromDate, scope.toDate);

    const [
      totalPatients,
      totalAppointments,
      appointmentByStatus,
      invoiceAgg,
      paymentAgg,
      totalTestOrders,
    ] = await Promise.all([
      prisma.patient.count({
        where: {
          deletedAt: null,
          ...(branchFilter ? { registeredBranchId: branchFilter } : {}),
          ...(createdRange ? { createdAt: createdRange } : {}),
        },
      }),
      prisma.appointment.count({
        where: {
          ...(branchFilter ? { branchId: branchFilter } : {}),
          ...(apptDateFilter ? { scheduledStartAt: apptDateFilter } : {}),
        },
      }),
      prisma.appointment.groupBy({
        by: ['status'],
        where: {
          ...(branchFilter ? { branchId: branchFilter } : {}),
          ...(apptDateFilter ? { scheduledStartAt: apptDateFilter } : {}),
        },
        _count: { _all: true },
      }),
      prisma.invoice.aggregate({
        where: {
          status: { not: InvoiceStatus.VOID },
          ...(branchFilter ? { branchId: branchFilter } : {}),
          ...(createdRange ? { createdAt: createdRange } : {}),
        },
        _sum: {
          totalAmount: true,
          paidAmount: true,
          refundedAmount: true,
          balanceDue: true,
        },
        _count: { _all: true },
      }),
      prisma.payment.aggregate({
        where: {
          status: PaymentStatus.SUCCEEDED,
          ...(branchFilter ? { branchId: branchFilter } : {}),
          ...(createdRange ? { paidAt: createdRange } : {}),
        },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.testOrder.count({
        where: {
          ...(branchFilter ? { branchId: branchFilter } : {}),
          ...(createdRange ? { orderedAt: createdRange } : {}),
        },
      }),
    ]);

    return {
      totalPatients,
      totalAppointments,
      appointmentsByStatus: appointmentByStatus.map((row) => ({
        status: row.status,
        count: row._count._all,
      })),
      totalTestOrders,
      financials: {
        invoiceCount: invoiceAgg._count._all,
        totalBilled: toDecimal(invoiceAgg._sum.totalAmount ?? 0).toFixed(2),
        totalPaid: toDecimal(invoiceAgg._sum.paidAmount ?? 0).toFixed(2),
        totalRefunded: toDecimal(invoiceAgg._sum.refundedAmount ?? 0).toFixed(2),
        outstandingBalance: toDecimal(invoiceAgg._sum.balanceDue ?? 0).toFixed(2),
        succeededPaymentsCount: paymentAgg._count._all,
        succeededPaymentsTotal: toDecimal(paymentAgg._sum.amount ?? 0).toFixed(2),
      },
    };
  }

  async getAppointmentTrends(
    granularity: 'day' | 'month',
    scope: AnalyticsScope,
  ) {
    const conditions: Prisma.Sql[] = [Prisma.sql`1=1`];

    if (scope.branchIds && scope.branchIds.length > 0) {
      conditions.push(
        Prisma.sql`"branch_id" IN (${Prisma.join(
          scope.branchIds.map((id) => Prisma.sql`${id}::uuid`),
        )})`,
      );
    } else if (scope.branchIds && scope.branchIds.length === 0) {
      return [];
    }

    if (scope.fromDate) {
      conditions.push(Prisma.sql`"scheduled_start_at" >= ${scope.fromDate}`);
    }
    if (scope.toDate) {
      conditions.push(Prisma.sql`"scheduled_start_at" <= ${scope.toDate}`);
    }

    const whereSql = Prisma.join(conditions, ' AND ');
    const truncUnit = granularity === 'day' ? Prisma.raw(`'day'`) : Prisma.raw(`'month'`);
    const dateFormat = granularity === 'day' ? Prisma.raw(`'YYYY-MM-DD'`) : Prisma.raw(`'YYYY-MM'`);

    const rows = await prisma.$queryRaw<
      Array<{
        period: string;
        total: bigint;
        completed: bigint;
        cancelled: bigint;
        no_show: bigint;
      }>
    >`
      SELECT
        TO_CHAR(DATE_TRUNC(${truncUnit}, "scheduled_start_at" AT TIME ZONE 'UTC'), ${dateFormat}) AS "period",
        COUNT(*)::bigint AS "total",
        COUNT(*) FILTER (WHERE "status" = 'COMPLETED')::bigint AS "completed",
        COUNT(*) FILTER (WHERE "status" = 'CANCELLED')::bigint AS "cancelled",
        COUNT(*) FILTER (WHERE "status" = 'NO_SHOW')::bigint AS "no_show"
      FROM "appointments"
      WHERE ${whereSql}
      GROUP BY 1
      ORDER BY 1 ASC
    `;

    return rows.map((r) => ({
      period: r.period,
      total: Number(r.total),
      completed: Number(r.completed),
      cancelled: Number(r.cancelled),
      noShow: Number(r.no_show),
    }));
  }

  async getRevenueAnalytics(scope: AnalyticsScope) {
    const branchFilter = this.buildBranchFilter(scope.branchIds);
    const dateRange = this.buildDateRange(scope.fromDate, scope.toDate);

    const [invoiceSummary, outstandingSummary, byMethod, refundSummary] = await Promise.all([
      prisma.invoice.aggregate({
        where: {
          status: { not: InvoiceStatus.VOID },
          ...(branchFilter ? { branchId: branchFilter } : {}),
          ...(dateRange ? { createdAt: dateRange } : {}),
        },
        _sum: {
          subtotal: true,
          discountAmount: true,
          taxAmount: true,
          totalAmount: true,
          paidAmount: true,
          refundedAmount: true,
          balanceDue: true,
        },
        _count: { _all: true },
      }),
      prisma.invoice.aggregate({
        where: {
          status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID] },
          balanceDue: { gt: 0 },
          ...(branchFilter ? { branchId: branchFilter } : {}),
          ...(dateRange ? { createdAt: dateRange } : {}),
        },
        _sum: { balanceDue: true },
        _count: { _all: true },
      }),
      prisma.payment.groupBy({
        by: ['method'],
        where: {
          status: PaymentStatus.SUCCEEDED,
          ...(branchFilter ? { branchId: branchFilter } : {}),
          ...(dateRange ? { paidAt: dateRange } : {}),
        },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.refund.aggregate({
        where: {
          status: 'PROCESSED',
          ...(branchFilter ? { branchId: branchFilter } : {}),
          ...(dateRange ? { processedAt: dateRange } : {}),
        },
        _sum: { amount: true },
        _count: { _all: true },
      }),
    ]);

    return {
      invoicesCount: invoiceSummary._count._all,
      grossSubtotal: toDecimal(invoiceSummary._sum.subtotal ?? 0).toFixed(2),
      totalDiscounts: toDecimal(invoiceSummary._sum.discountAmount ?? 0).toFixed(2),
      totalTax: toDecimal(invoiceSummary._sum.taxAmount ?? 0).toFixed(2),
      totalBilled: toDecimal(invoiceSummary._sum.totalAmount ?? 0).toFixed(2),
      totalCollected: toDecimal(invoiceSummary._sum.paidAmount ?? 0).toFixed(2),
      totalRefunded: toDecimal(refundSummary._sum.amount ?? 0).toFixed(2),
      refundsCount: refundSummary._count._all,
      outstandingInvoicesCount: outstandingSummary._count._all,
      outstandingBalanceTotal: toDecimal(outstandingSummary._sum.balanceDue ?? 0).toFixed(2),
      collectionsByMethod: byMethod.map((m) => ({
        method: m.method,
        count: m._count._all,
        totalAmount: toDecimal(m._sum.amount ?? 0).toFixed(2),
      })),
    };
  }

  async getDiagnosticStats(scope: AnalyticsScope) {
    const branchFilter = this.buildBranchFilter(scope.branchIds);
    const dateRange = this.buildDateRange(scope.fromDate, scope.toDate);

    const [ordersByStatus, topTestGroups, reportsByStatus] = await Promise.all([
      prisma.testOrder.groupBy({
        by: ['status'],
        where: {
          ...(branchFilter ? { branchId: branchFilter } : {}),
          ...(dateRange ? { orderedAt: dateRange } : {}),
        },
        _count: { _all: true },
      }),
      prisma.testOrderItem.groupBy({
        by: ['diagnosticTestId'],
        where: {
          testOrder: {
            ...(branchFilter ? { branchId: branchFilter } : {}),
            ...(dateRange ? { orderedAt: dateRange } : {}),
          },
        },
        _count: { _all: true },
        _sum: { priceAtOrder: true },
      }),
      prisma.diagnosticReport.groupBy({
        by: ['status'],
        where: {
          testOrder: {
            ...(branchFilter ? { branchId: branchFilter } : {}),
            ...(dateRange ? { orderedAt: dateRange } : {}),
          },
        },
        _count: { _all: true },
      }),
    ]);

    const testIds = topTestGroups.map((g) => g.diagnosticTestId);
    const tests = testIds.length
      ? await prisma.diagnosticTest.findMany({
          where: { id: { in: testIds } },
          select: { id: true, code: true, name: true, category: true },
        })
      : [];
    const testMap = new Map(tests.map((t) => [t.id, t]));

    return {
      ordersByStatus: ordersByStatus.map((o) => ({
        status: o.status,
        count: o._count._all,
      })),
      reportsByStatus: reportsByStatus.map((r) => ({
        status: r.status,
        count: r._count._all,
      })),
      topTests: topTestGroups
        .map((g) => {
          const test = testMap.get(g.diagnosticTestId);
          return {
            diagnosticTestId: g.diagnosticTestId,
            code: test?.code ?? 'UNKNOWN',
            name: test?.name ?? 'Unknown Test',
            category: test?.category ?? null,
            orderCount: g._count._all,
            totalRevenue: toDecimal(g._sum.priceAtOrder ?? 0).toFixed(2),
          };
        })
        .sort((a, b) => b.orderCount - a.orderCount)
        .slice(0, 10),
    };
  }

  async getDoctorStats(scope: AnalyticsScope) {
    const branchFilter = this.buildBranchFilter(scope.branchIds);
    const dateRange = this.buildDateRange(scope.fromDate, scope.toDate);

    const grouped = await prisma.appointment.groupBy({
      by: ['doctorId', 'status'],
      where: {
        ...(branchFilter ? { branchId: branchFilter } : {}),
        ...(dateRange ? { scheduledStartAt: dateRange } : {}),
      },
      _count: { _all: true },
    });

    const doctorIds = [...new Set(grouped.map((g) => g.doctorId))];
    const doctors = doctorIds.length
      ? await prisma.doctor.findMany({
          where: { id: { in: doctorIds } },
          select: {
            id: true,
            qualification: true,
            user: { select: { firstName: true, lastName: true } },
          },
        })
      : [];

    const doctorMap = new Map(doctors.map((d) => [d.id, d]));
    const statsMap = new Map<
      string,
      {
        doctorId: string;
        doctorName: string;
        qualification: string;
        totalAppointments: number;
        completed: number;
        cancelled: number;
        noShow: number;
      }
    >();

    for (const row of grouped) {
      const doc = doctorMap.get(row.doctorId);
      const entry = statsMap.get(row.doctorId) ?? {
        doctorId: row.doctorId,
        doctorName: doc ? `Dr. ${doc.user.firstName} ${doc.user.lastName}` : 'Unknown Doctor',
        qualification: doc?.qualification ?? '',
        totalAppointments: 0,
        completed: 0,
        cancelled: 0,
        noShow: 0,
      };

      const count = row._count._all;
      entry.totalAppointments += count;
      if (row.status === AppointmentStatus.COMPLETED) entry.completed += count;
      if (row.status === AppointmentStatus.CANCELLED) entry.cancelled += count;
      if (row.status === AppointmentStatus.NO_SHOW) entry.noShow += count;

      statsMap.set(row.doctorId, entry);
    }

    return [...statsMap.values()].sort((a, b) => b.totalAppointments - a.totalAppointments);
  }

  async getBranchPerformance(scope: AnalyticsScope) {
    const branchFilter = this.buildBranchFilter(scope.branchIds);
    const dateRange = this.buildDateRange(scope.fromDate, scope.toDate);

    const [branches, apptGroups, invoiceGroups, orderGroups] = await Promise.all([
      prisma.branch.findMany({
        where: {
          isActive: true,
          ...(branchFilter ? { id: branchFilter } : {}),
        },
        select: { id: true, code: true, name: true, city: true },
        orderBy: { name: 'asc' },
      }),
      prisma.appointment.groupBy({
        by: ['branchId'],
        where: {
          ...(branchFilter ? { branchId: branchFilter } : {}),
          ...(dateRange ? { scheduledStartAt: dateRange } : {}),
        },
        _count: { _all: true },
      }),
      prisma.invoice.groupBy({
        by: ['branchId'],
        where: {
          status: { not: InvoiceStatus.VOID },
          ...(branchFilter ? { branchId: branchFilter } : {}),
          ...(dateRange ? { createdAt: dateRange } : {}),
        },
        _sum: { totalAmount: true, paidAmount: true, balanceDue: true },
        _count: { _all: true },
      }),
      prisma.testOrder.groupBy({
        by: ['branchId'],
        where: {
          ...(branchFilter ? { branchId: branchFilter } : {}),
          ...(dateRange ? { orderedAt: dateRange } : {}),
        },
        _count: { _all: true },
      }),
    ]);

    const apptMap = new Map(apptGroups.map((a) => [a.branchId, a._count._all]));
    const orderMap = new Map(orderGroups.map((o) => [o.branchId, o._count._all]));
    const invMap = new Map(invoiceGroups.map((i) => [i.branchId, i]));

    return branches.map((b) => {
      const inv = invMap.get(b.id);
      return {
        branchId: b.id,
        branchCode: b.code,
        branchName: b.name,
        city: b.city,
        appointmentsCount: apptMap.get(b.id) ?? 0,
        diagnosticOrdersCount: orderMap.get(b.id) ?? 0,
        invoicesCount: inv?._count._all ?? 0,
        totalBilled: toDecimal(inv?._sum.totalAmount ?? 0).toFixed(2),
        totalCollected: toDecimal(inv?._sum.paidAmount ?? 0).toFixed(2),
        outstandingBalance: toDecimal(inv?._sum.balanceDue ?? 0).toFixed(2),
      };
    });
  }
}

export const analyticsRepository = new AnalyticsRepository();
