import {
  AuditAction,
  DiagnosticReportStatus,
  NotificationChannel,
  NotificationType,
  Prisma,
  ReportReviewAction,
  RoleName,
  SampleStatus,
  TestOrderItemStatus,
  TestOrderStatus,
} from '@prisma/client';
import { prisma } from '../../config/database';
import type {
  CollectSampleInput,
  CreateDiagnosticTestInput,
  EnterTestResultInput,
  ListDiagnosticTestsQuery,
  ListReportsQuery,
  ListTestOrdersQuery,
  UpdateDiagnosticTestInput,
  UpdateReportInput,
} from './diagnostics.types';

const orderInclude = {
  patient: {
    select: {
      id: true,
      userId: true,
      patientCode: true,
      firstName: true,
      lastName: true,
    },
  },
  branch: {
    select: { id: true, code: true, name: true },
  },
  doctor: {
    select: {
      id: true,
      userId: true,
      qualification: true,
      user: { select: { firstName: true, lastName: true } },
    },
  },
  items: {
    include: {
      diagnosticTest: {
        select: {
          id: true,
          code: true,
          name: true,
          category: true,
          sampleType: true,
          turnaroundHours: true,
          requiresFasting: true,
        },
      },
      performedBy: {
        select: { id: true, firstName: true, lastName: true },
      },
    },
  },
  samples: true,
  reports: {
    orderBy: { version: 'desc' },
    select: {
      id: true,
      reportNumber: true,
      version: true,
      isLatest: true,
      status: true,
      publishedAt: true,
    },
  },
} satisfies Prisma.TestOrderInclude;

const reportInclude = {
  testOrder: {
    select: {
      id: true,
      orderNumber: true,
      branchId: true,
      patientId: true,
      doctorId: true,
      patient: {
        select: {
          id: true,
          userId: true,
          patientCode: true,
          firstName: true,
          lastName: true,
        },
      },
      doctor: {
        select: {
          id: true,
          userId: true,
          user: { select: { firstName: true, lastName: true } },
        },
      },
      branch: {
        select: { id: true, code: true, name: true },
      },
      items: {
        include: {
          diagnosticTest: {
            select: { id: true, code: true, name: true, category: true },
          },
        },
      },
    },
  },
  authoredBy: {
    select: { id: true, firstName: true, lastName: true },
  },
  reviewedBy: {
    select: { id: true, firstName: true, lastName: true },
  },
  reviews: {
    orderBy: { createdAt: 'asc' },
    include: {
      reviewer: {
        select: { id: true, firstName: true, lastName: true },
      },
    },
  },
} satisfies Prisma.DiagnosticReportInclude;

export type TestOrderWithRelations = Prisma.TestOrderGetPayload<{
  include: typeof orderInclude;
}>;

export type DiagnosticReportWithRelations = Prisma.DiagnosticReportGetPayload<{
  include: typeof reportInclude;
}>;

export class DiagnosticRepository {
  // --------------------------------------------------------------------------
  // Helpers
  // --------------------------------------------------------------------------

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

  async findDoctor(doctorId: string) {
    return prisma.doctor.findFirst({ where: { id: doctorId, isActive: true } });
  }

  async findDoctorByUserId(userId: string) {
    return prisma.doctor.findFirst({ where: { userId, isActive: true } });
  }

  async findTechnicianUser(userId: string) {
    return prisma.user.findFirst({
      where: {
        id: userId,
        isActive: true,
        deletedAt: null,
        role: { name: RoleName.LAB_TECHNICIAN },
      },
      select: { id: true, firstName: true, lastName: true },
    });
  }

  // --------------------------------------------------------------------------
  // Diagnostic Test Catalog
  // --------------------------------------------------------------------------

  async findTestById(id: string) {
    return prisma.diagnosticTest.findUnique({ where: { id } });
  }

  async findTestByCode(code: string) {
    return prisma.diagnosticTest.findUnique({ where: { code } });
  }

  async findActiveTestsByIds(ids: string[]) {
    return prisma.diagnosticTest.findMany({
      where: { id: { in: ids }, isActive: true },
    });
  }

  async listTests(query: ListDiagnosticTestsQuery) {
    const where: Prisma.DiagnosticTestWhereInput = {};
    if (!query.includeInactive) where.isActive = true;
    if (query.category) where.category = query.category;
    if (query.sampleType) where.sampleType = query.sampleType;
    if (query.search) {
      where.OR = [
        { code: { contains: query.search, mode: 'insensitive' } },
        { name: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      prisma.diagnosticTest.findMany({
        where,
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
        skip,
        take: query.limit,
      }),
      prisma.diagnosticTest.count({ where }),
    ]);

    return { items, total };
  }

  async createTest(input: CreateDiagnosticTestInput, actorId: string) {
    return prisma.$transaction(async (tx) => {
      const test = await tx.diagnosticTest.create({
        data: {
          code: input.code,
          name: input.name,
          category: input.category,
          sampleType: input.sampleType,
          unitPrice: new Prisma.Decimal(input.unitPrice),
          turnaroundHours: input.turnaroundHours,
          requiresFasting: input.requiresFasting ?? false,
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.referenceRangeText !== undefined
            ? { referenceRangeText: input.referenceRangeText }
            : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          action: AuditAction.CREATE,
          entityType: 'DiagnosticTest',
          entityId: test.id,
          description: `Created diagnostic test ${test.code} (${test.name}).`,
        },
      });

      return test;
    });
  }

  async updateTest(id: string, input: UpdateDiagnosticTestInput, actorId: string) {
    return prisma.$transaction(async (tx) => {
      const data: Prisma.DiagnosticTestUpdateInput = {};
      if (input.name !== undefined) data.name = input.name;
      if (input.category !== undefined) data.category = input.category;
      if (input.description !== undefined) data.description = input.description;
      if (input.sampleType !== undefined) data.sampleType = input.sampleType;
      if (input.unitPrice !== undefined) data.unitPrice = new Prisma.Decimal(input.unitPrice);
      if (input.turnaroundHours !== undefined) data.turnaroundHours = input.turnaroundHours;
      if (input.referenceRangeText !== undefined) {
        data.referenceRangeText = input.referenceRangeText;
      }
      if (input.requiresFasting !== undefined) data.requiresFasting = input.requiresFasting;
      if (input.isActive !== undefined) data.isActive = input.isActive;

      const updated = await tx.diagnosticTest.update({ where: { id }, data });

      await tx.auditLog.create({
        data: {
          actorId,
          action: AuditAction.UPDATE,
          entityType: 'DiagnosticTest',
          entityId: updated.id,
          description: `Updated diagnostic test ${updated.code}.`,
        },
      });

      return updated;
    });
  }

  // --------------------------------------------------------------------------
  // Test Orders, Items & Samples
  // --------------------------------------------------------------------------

  async createOrder(params: {
    orderNumber: string;
    patientId: string;
    branchId: string;
    doctorId?: string | undefined;
    consultationId?: string | undefined;
    orderedById: string;
    priority: Prisma.TestOrderUncheckedCreateInput['priority'];
    clinicalIndication?: string | undefined;
    notes?: string | undefined;
    tests: Array<{ id: string; unitPrice: Prisma.Decimal; referenceRangeText: string | null }>;
  }): Promise<TestOrderWithRelations> {
    return prisma.$transaction(async (tx) => {
      const order = await tx.testOrder.create({
        data: {
          orderNumber: params.orderNumber,
          patientId: params.patientId,
          branchId: params.branchId,
          orderedById: params.orderedById,
          priority: params.priority ?? 'ROUTINE',
          status: TestOrderStatus.ORDERED,
          ...(params.doctorId !== undefined ? { doctorId: params.doctorId } : {}),
          ...(params.consultationId !== undefined ? { consultationId: params.consultationId } : {}),
          ...(params.clinicalIndication !== undefined
            ? { clinicalIndication: params.clinicalIndication }
            : {}),
          ...(params.notes !== undefined ? { notes: params.notes } : {}),
          items: {
            create: params.tests.map((t) => ({
              diagnosticTestId: t.id,
              priceAtOrder: t.unitPrice,
              status: TestOrderItemStatus.PENDING,
              ...(t.referenceRangeText ? { referenceRange: t.referenceRangeText.slice(0, 255) } : {}),
            })),
          },
        },
        include: orderInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId: params.orderedById,
          branchId: params.branchId,
          action: AuditAction.CREATE,
          entityType: 'TestOrder',
          entityId: order.id,
          description: `Created diagnostic order ${order.orderNumber} with ${params.tests.length} test(s).`,
        },
      });

      return order;
    });
  }

  async findOrderById(orderId: string): Promise<TestOrderWithRelations | null> {
    return prisma.testOrder.findUnique({
      where: { id: orderId },
      include: orderInclude,
    });
  }

  async listOrders(query: ListTestOrdersQuery, scopedBranchIds?: string[]) {
    const where: Prisma.TestOrderWhereInput = {};
    if (query.patientId) where.patientId = query.patientId;
    if (query.doctorId) where.doctorId = query.doctorId;
    if (query.status) where.status = query.status;
    if (query.priority) where.priority = query.priority;
    if (query.branchId) {
      where.branchId = query.branchId;
    } else if (scopedBranchIds) {
      where.branchId = { in: scopedBranchIds };
    }

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      prisma.testOrder.findMany({
        where,
        include: orderInclude,
        orderBy: { orderedAt: 'desc' },
        skip,
        take: query.limit,
      }),
      prisma.testOrder.count({ where }),
    ]);

    return { items, total };
  }

  async findOrderItemById(orderId: string, itemId: string) {
    return prisma.testOrderItem.findFirst({
      where: { id: itemId, testOrderId: orderId },
      include: {
        testOrder: { select: { id: true, branchId: true, status: true } },
      },
    });
  }

  async assignTechnicianToItem(params: {
    itemId: string;
    branchId: string;
    technicianUserId: string;
    actorId: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.testOrderItem.update({
        where: { id: params.itemId },
        data: { performedById: params.technicianUserId },
        include: {
          diagnosticTest: { select: { id: true, code: true, name: true } },
          performedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: params.actorId,
          branchId: params.branchId,
          action: AuditAction.UPDATE,
          entityType: 'TestOrderItem',
          entityId: updated.id,
          description: `Assigned technician ${params.technicianUserId} to test order item.`,
        },
      });

      return updated;
    });
  }

  async collectSample(params: {
    orderId: string;
    branchId: string;
    sampleCode: string;
    input: CollectSampleInput;
    actorId: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const sample = await tx.testSample.create({
        data: {
          sampleCode: params.sampleCode,
          testOrderId: params.orderId,
          sampleType: params.input.sampleType,
          status: SampleStatus.COLLECTED,
          collectedById: params.actorId,
          ...(params.input.testOrderItemId !== undefined
            ? { testOrderItemId: params.input.testOrderItemId }
            : {}),
          ...(params.input.storageLocation !== undefined
            ? { storageLocation: params.input.storageLocation }
            : {}),
          ...(params.input.notes !== undefined ? { notes: params.input.notes } : {}),
        },
      });

      await tx.testOrder.updateMany({
        where: { id: params.orderId, status: TestOrderStatus.ORDERED },
        data: { status: TestOrderStatus.SAMPLE_COLLECTED },
      });

      if (params.input.testOrderItemId) {
        await tx.testOrderItem.updateMany({
          where: { id: params.input.testOrderItemId, status: TestOrderItemStatus.PENDING },
          data: { status: TestOrderItemStatus.SAMPLE_COLLECTED },
        });
      } else {
        await tx.testOrderItem.updateMany({
          where: { testOrderId: params.orderId, status: TestOrderItemStatus.PENDING },
          data: { status: TestOrderItemStatus.SAMPLE_COLLECTED },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: params.actorId,
          branchId: params.branchId,
          action: AuditAction.CREATE,
          entityType: 'TestSample',
          entityId: sample.id,
          description: `Collected sample ${sample.sampleCode} (${sample.sampleType}).`,
        },
      });

      return sample;
    });
  }

  async findSampleById(sampleId: string) {
    return prisma.testSample.findUnique({
      where: { id: sampleId },
      include: {
        testOrder: { select: { id: true, branchId: true, status: true } },
      },
    });
  }

  async updateSampleStatus(params: {
    sampleId: string;
    orderId: string;
    itemId: string | null;
    branchId: string;
    status: SampleStatus;
    rejectionReason?: string | undefined;
    storageLocation?: string | undefined;
    notes?: string | undefined;
    actorId: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const now = new Date();
      const data: Prisma.TestSampleUncheckedUpdateInput = {
        status: params.status,
      };

      if (params.storageLocation !== undefined) data.storageLocation = params.storageLocation;
      if (params.notes !== undefined) data.notes = params.notes;

      if (params.status === SampleStatus.RECEIVED) {
        data.receivedById = params.actorId;
        data.receivedAt = now;
      } else if (params.status === SampleStatus.REJECTED) {
        data.rejectedById = params.actorId;
        data.rejectedAt = now;
        if (params.rejectionReason !== undefined) {
          data.rejectionReason = params.rejectionReason;
        }
      }

      const updated = await tx.testSample.update({
        where: { id: params.sampleId },
        data,
      });

      if (params.status === SampleStatus.IN_TESTING) {
        await tx.testOrder.updateMany({
          where: {
            id: params.orderId,
            status: { in: [TestOrderStatus.ORDERED, TestOrderStatus.SAMPLE_COLLECTED] },
          },
          data: { status: TestOrderStatus.IN_PROGRESS },
        });

        await tx.testOrderItem.updateMany({
          where: {
            ...(params.itemId ? { id: params.itemId } : { testOrderId: params.orderId }),
            status: { in: [TestOrderItemStatus.PENDING, TestOrderItemStatus.SAMPLE_COLLECTED] },
          },
          data: { status: TestOrderItemStatus.IN_ANALYSIS },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: params.actorId,
          branchId: params.branchId,
          action: AuditAction.STATUS_CHANGE,
          entityType: 'TestSample',
          entityId: updated.id,
          description: `Updated sample ${updated.sampleCode} status to ${params.status}.`,
        },
      });

      return updated;
    });
  }

  async enterItemResult(params: {
    itemId: string;
    orderId: string;
    branchId: string;
    input: EnterTestResultInput;
    actorId: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.testOrderItem.update({
        where: { id: params.itemId },
        data: {
          resultValue: params.input.resultValue,
          status: TestOrderItemStatus.AWAITING_REVIEW,
          performedById: params.actorId,
          performedAt: new Date(),
          ...(params.input.resultUnit !== undefined ? { resultUnit: params.input.resultUnit } : {}),
          ...(params.input.referenceRange !== undefined
            ? { referenceRange: params.input.referenceRange }
            : {}),
          ...(params.input.abnormalFlag !== undefined
            ? { abnormalFlag: params.input.abnormalFlag }
            : {}),
          ...(params.input.technicianNotes !== undefined
            ? { technicianNotes: params.input.technicianNotes }
            : {}),
        },
        include: {
          diagnosticTest: { select: { id: true, code: true, name: true } },
          performedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      });

      await tx.testOrder.updateMany({
        where: {
          id: params.orderId,
          status: { in: [TestOrderStatus.ORDERED, TestOrderStatus.SAMPLE_COLLECTED] },
        },
        data: { status: TestOrderStatus.IN_PROGRESS },
      });

      await tx.auditLog.create({
        data: {
          actorId: params.actorId,
          branchId: params.branchId,
          action: AuditAction.UPDATE,
          entityType: 'TestOrderItem',
          entityId: updated.id,
          description: `Entered test result for ${updated.diagnosticTest.code}.`,
        },
      });

      return updated;
    });
  }

  // --------------------------------------------------------------------------
  // Diagnostic Reports & Review Workflow
  // --------------------------------------------------------------------------

  async findReportById(reportId: string): Promise<DiagnosticReportWithRelations | null> {
    return prisma.diagnosticReport.findUnique({
      where: { id: reportId },
      include: reportInclude,
    });
  }

  async findLatestReportForOrder(testOrderId: string) {
    return prisma.diagnosticReport.findFirst({
      where: { testOrderId, isLatest: true },
      orderBy: { version: 'desc' },
    });
  }

  async createReport(params: {
    reportNumber: string;
    testOrderId: string;
    branchId: string;
    version: number;
    previousReportId?: string | undefined;
    summary?: string | undefined;
    findings?: string | undefined;
    interpretation?: string | undefined;
    authoredById: string;
  }): Promise<DiagnosticReportWithRelations> {
    return prisma.$transaction(async (tx) => {
      if (params.previousReportId) {
        await tx.diagnosticReport.update({
          where: { id: params.previousReportId },
          data: { isLatest: false },
        });
      }

      const created = await tx.diagnosticReport.create({
        data: {
          reportNumber: params.reportNumber,
          testOrderId: params.testOrderId,
          version: params.version,
          isLatest: true,
          status: DiagnosticReportStatus.DRAFT,
          authoredById: params.authoredById,
          ...(params.previousReportId !== undefined
            ? { previousReportId: params.previousReportId }
            : {}),
          ...(params.summary !== undefined ? { summary: params.summary } : {}),
          ...(params.findings !== undefined ? { findings: params.findings } : {}),
          ...(params.interpretation !== undefined ? { interpretation: params.interpretation } : {}),
        },
        include: reportInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId: params.authoredById,
          branchId: params.branchId,
          action: AuditAction.CREATE,
          entityType: 'DiagnosticReport',
          entityId: created.id,
          description: `Created diagnostic report draft ${created.reportNumber} (v${created.version}).`,
        },
      });

      return created;
    });
  }

  async updateReportDraft(params: {
    reportId: string;
    branchId: string;
    input: UpdateReportInput;
    actorId: string;
  }): Promise<DiagnosticReportWithRelations> {
    return prisma.$transaction(async (tx) => {
      const data: Prisma.DiagnosticReportUpdateInput = {};
      if (params.input.summary !== undefined) data.summary = params.input.summary;
      if (params.input.findings !== undefined) data.findings = params.input.findings;
      if (params.input.interpretation !== undefined) {
        data.interpretation = params.input.interpretation;
      }

      const updated = await tx.diagnosticReport.update({
        where: { id: params.reportId },
        data,
        include: reportInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId: params.actorId,
          branchId: params.branchId,
          action: AuditAction.UPDATE,
          entityType: 'DiagnosticReport',
          entityId: updated.id,
          description: `Updated diagnostic report ${updated.reportNumber}.`,
        },
      });

      return updated;
    });
  }

  async setReportAttachment(params: {
    reportId: string;
    branchId: string;
    attachmentUrl: string;
    actorId: string;
  }): Promise<DiagnosticReportWithRelations> {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.diagnosticReport.update({
        where: { id: params.reportId },
        data: { attachmentUrl: params.attachmentUrl },
        include: reportInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId: params.actorId,
          branchId: params.branchId,
          action: AuditAction.UPDATE,
          entityType: 'DiagnosticReport',
          entityId: updated.id,
          description: `Attached file to diagnostic report ${updated.reportNumber}.`,
        },
      });

      return updated;
    });
  }

  async submitReportForReview(params: {
    reportId: string;
    branchId: string;
    actorId: string;
  }): Promise<DiagnosticReportWithRelations> {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.diagnosticReport.update({
        where: { id: params.reportId },
        data: {
          status: DiagnosticReportStatus.SUBMITTED_FOR_REVIEW,
          submittedAt: new Date(),
        },
        include: reportInclude,
      });

      await tx.diagnosticReportReview.create({
        data: {
          reportId: updated.id,
          reviewerId: params.actorId,
          action: ReportReviewAction.SUBMITTED,
          comments: 'Submitted report for reviewer evaluation.',
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: params.actorId,
          branchId: params.branchId,
          action: AuditAction.STATUS_CHANGE,
          entityType: 'DiagnosticReport',
          entityId: updated.id,
          description: `Submitted diagnostic report ${updated.reportNumber} for review.`,
        },
      });

      return updated;
    });
  }

  async reviewReport(params: {
    reportId: string;
    branchId: string;
    decision: 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED';
    reviewComments: string;
    reviewerId: string;
  }): Promise<DiagnosticReportWithRelations> {
    return prisma.$transaction(async (tx) => {
      const now = new Date();
      const statusMap: Record<'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED', DiagnosticReportStatus> = {
        APPROVED: DiagnosticReportStatus.APPROVED,
        REJECTED: DiagnosticReportStatus.REJECTED,
        REVISION_REQUESTED: DiagnosticReportStatus.REVISION_REQUESTED,
      };
      const actionMap: Record<'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED', ReportReviewAction> = {
        APPROVED: ReportReviewAction.APPROVED,
        REJECTED: ReportReviewAction.REJECTED,
        REVISION_REQUESTED: ReportReviewAction.REVISION_REQUESTED,
      };

      const updated = await tx.diagnosticReport.update({
        where: { id: params.reportId },
        data: {
          status: statusMap[params.decision],
          reviewedById: params.reviewerId,
          reviewedAt: now,
          reviewComments: params.reviewComments,
          ...(params.decision === 'APPROVED' ? { approvedAt: now } : {}),
          ...(params.decision === 'REJECTED' ? { rejectedReason: params.reviewComments } : {}),
        },
        include: reportInclude,
      });

      await tx.diagnosticReportReview.create({
        data: {
          reportId: updated.id,
          reviewerId: params.reviewerId,
          action: actionMap[params.decision],
          comments: params.reviewComments,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: params.reviewerId,
          branchId: params.branchId,
          action: params.decision === 'APPROVED' ? AuditAction.APPROVE : AuditAction.REJECT,
          entityType: 'DiagnosticReport',
          entityId: updated.id,
          description: `Report ${updated.reportNumber} ${params.decision} by reviewer.`,
        },
      });

      return updated;
    });
  }

  async publishReport(params: {
    reportId: string;
    testOrderId: string;
    branchId: string;
    patientUserId: string | null;
    reportNumber: string;
    actorId: string;
  }): Promise<DiagnosticReportWithRelations> {
    return prisma.$transaction(async (tx) => {
      const now = new Date();

      const updated = await tx.diagnosticReport.update({
        where: { id: params.reportId },
        data: { publishedAt: now },
        include: reportInclude,
      });

      await tx.testOrderItem.updateMany({
        where: {
          testOrderId: params.testOrderId,
          status: { not: TestOrderItemStatus.CANCELLED },
        },
        data: { status: TestOrderItemStatus.COMPLETED },
      });

      await tx.testOrder.update({
        where: { id: params.testOrderId },
        data: { status: TestOrderStatus.COMPLETED },
      });

      if (params.patientUserId) {
        await tx.notification.create({
          data: {
            userId: params.patientUserId,
            branchId: params.branchId,
            type: NotificationType.LAB_REPORT_READY,
            channel: NotificationChannel.IN_APP,
            title: 'Diagnostic Report Published',
            message: `Your diagnostic report ${params.reportNumber} is now available.`,
            entityType: 'DiagnosticReport',
            entityId: updated.id,
            sentAt: now,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: params.actorId,
          branchId: params.branchId,
          action: AuditAction.STATUS_CHANGE,
          entityType: 'DiagnosticReport',
          entityId: updated.id,
          description: `Published diagnostic report ${updated.reportNumber}.`,
        },
      });

      return updated;
    });
  }

  async listReports(
    query: ListReportsQuery,
    scope: {
      patientId?: string | undefined;
      doctorId?: string | undefined;
      branchIds?: string[] | undefined;
    },
  ) {
    const where: Prisma.DiagnosticReportWhereInput = {};
    const orderFilter: Prisma.TestOrderWhereInput = {};

    if (query.patientId) orderFilter.patientId = query.patientId;
    if (scope.patientId) orderFilter.patientId = scope.patientId;
    if (query.branchId) {
      orderFilter.branchId = query.branchId;
    } else if (scope.branchIds) {
      orderFilter.branchId = { in: scope.branchIds };
    }
    if (scope.doctorId) {
      orderFilter.doctorId = scope.doctorId;
    }

    if (Object.keys(orderFilter).length > 0) {
      where.testOrder = orderFilter;
    }

    if (query.status) where.status = query.status;
    if (query.publishedOnly) {
      where.publishedAt = { not: null };
      where.status = DiagnosticReportStatus.APPROVED;
    }

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      prisma.diagnosticReport.findMany({
        where,
        include: reportInclude,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      prisma.diagnosticReport.count({ where }),
    ]);

    return { items, total };
  }
}

export const diagnosticRepository = new DiagnosticRepository();
