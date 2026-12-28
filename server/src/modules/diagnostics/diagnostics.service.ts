import { randomBytes } from 'node:crypto';
import {
  DiagnosticReportStatus,
  RoleName,
  SampleStatus,
  TestOrderStatus,
} from '@prisma/client';
import { AppError } from '../../utils/app-error';
import {
  fileStorage,
  validateReportUploadFile,
  type FileStorageProvider,
} from '../../utils/storage';
import {
  diagnosticRepository,
  type DiagnosticReportWithRelations,
  type DiagnosticRepository,
  type TestOrderWithRelations,
} from './diagnostics.repository';
import type {
  AssignOrderItemTechnicianInput,
  CollectSampleInput,
  CreateDiagnosticTestInput,
  CreateReportInput,
  CreateTestOrderInput,
  DiagnosticActorContext,
  EnterTestResultInput,
  ListDiagnosticTestsQuery,
  ListReportsQuery,
  ListTestOrdersQuery,
  ReviewReportInput,
  UpdateDiagnosticTestInput,
  UpdateReportInput,
  UpdateSampleStatusInput,
} from './diagnostics.types';

const SAMPLE_TRANSITIONS: Record<SampleStatus, SampleStatus[]> = {
  [SampleStatus.COLLECTED]: [SampleStatus.RECEIVED, SampleStatus.IN_TESTING, SampleStatus.REJECTED],
  [SampleStatus.RECEIVED]: [SampleStatus.IN_TESTING, SampleStatus.REJECTED],
  [SampleStatus.IN_TESTING]: [SampleStatus.DISPOSED, SampleStatus.REJECTED],
  [SampleStatus.REJECTED]: [],
  [SampleStatus.DISPOSED]: [],
};

export class DiagnosticService {
  constructor(
    private readonly repository: DiagnosticRepository = diagnosticRepository,
    private readonly storage: FileStorageProvider = fileStorage,
  ) {}

  private generateCode(prefix: string): string {
    const year = new Date().getUTCFullYear();
    const suffix = randomBytes(4).toString('hex').toUpperCase();
    return `${prefix}-${year}-${suffix}`;
  }

  private async ensureBranchAccess(actor: DiagnosticActorContext, branchId: string): Promise<void> {
    if (actor.role === RoleName.ADMIN) return;
    const allowed = await this.repository.hasBranchAccess(actor.userId, branchId);
    if (!allowed) {
      throw AppError.forbidden('You do not have access to this branch');
    }
  }

  private async ensureCanViewOrder(
    order: TestOrderWithRelations,
    actor: DiagnosticActorContext,
  ): Promise<void> {
    if (actor.role === RoleName.ADMIN) return;

    if (actor.role === RoleName.PATIENT) {
      if (order.patient.userId !== actor.userId) {
        throw AppError.forbidden('You can only view your own diagnostic orders');
      }
      return;
    }

    if (actor.role === RoleName.DOCTOR) {
      if (order.doctor?.userId === actor.userId) return;
      await this.ensureBranchAccess(actor, order.branchId);
      return;
    }

    await this.ensureBranchAccess(actor, order.branchId);
  }

  private async ensureCanViewReport(
    report: DiagnosticReportWithRelations,
    actor: DiagnosticActorContext,
  ): Promise<void> {
    if (actor.role === RoleName.ADMIN) return;

    if (actor.role === RoleName.PATIENT) {
      if (report.testOrder.patient.userId !== actor.userId) {
        throw AppError.forbidden('You can only view your own diagnostic reports');
      }
      if (
        report.status !== DiagnosticReportStatus.APPROVED ||
        report.publishedAt === null
      ) {
        throw AppError.forbidden('Report has not been published yet');
      }
      return;
    }

    if (actor.role === RoleName.DOCTOR) {
      if (report.testOrder.doctor?.userId === actor.userId) {
        return;
      }
      await this.ensureBranchAccess(actor, report.testOrder.branchId);
      return;
    }

    if (
      actor.role === RoleName.LAB_TECHNICIAN ||
      actor.role === RoleName.LAB_REVIEWER
    ) {
      await this.ensureBranchAccess(actor, report.testOrder.branchId);
      return;
    }

    throw AppError.forbidden('You do not have permission to access medical reports');
  }

  // --------------------------------------------------------------------------
  // Diagnostic Test Catalog
  // --------------------------------------------------------------------------

  async listTests(query: ListDiagnosticTestsQuery, actorRole: string) {
    const effectiveQuery: ListDiagnosticTestsQuery = {
      ...query,
      includeInactive: actorRole === RoleName.ADMIN ? Boolean(query.includeInactive) : false,
    };

    const { items, total } = await this.repository.listTests(effectiveQuery);
    return {
      items,
      meta: {
        page: effectiveQuery.page,
        limit: effectiveQuery.limit,
        total,
        totalPages: Math.ceil(total / effectiveQuery.limit),
      },
    };
  }

  async getTestById(testId: string) {
    const test = await this.repository.findTestById(testId);
    if (!test) {
      throw AppError.notFound('Diagnostic test not found');
    }
    return test;
  }

  async createTest(input: CreateDiagnosticTestInput, actorId: string) {
    const existing = await this.repository.findTestByCode(input.code);
    if (existing) {
      throw AppError.conflict(`Diagnostic test with code '${input.code}' already exists`);
    }
    return this.repository.createTest(input, actorId);
  }

  async updateTest(testId: string, input: UpdateDiagnosticTestInput, actorId: string) {
    const existing = await this.repository.findTestById(testId);
    if (!existing) {
      throw AppError.notFound('Diagnostic test not found');
    }
    return this.repository.updateTest(testId, input, actorId);
  }

  // --------------------------------------------------------------------------
  // Diagnostic Orders & Samples
  // --------------------------------------------------------------------------

  async createOrder(input: CreateTestOrderInput, actor: DiagnosticActorContext) {
    if (actor.role === RoleName.RECEPTIONIST || actor.role === RoleName.DOCTOR) {
      await this.ensureBranchAccess(actor, input.branchId);
    }

    const branch = await this.repository.findBranch(input.branchId);
    if (!branch) {
      throw AppError.notFound('Active branch not found');
    }

    const patient = await this.repository.findPatient(input.patientId);
    if (!patient) {
      throw AppError.notFound('Active patient not found');
    }

    if (input.doctorId) {
      const doctor = await this.repository.findDoctor(input.doctorId);
      if (!doctor) {
        throw AppError.notFound('Active doctor not found');
      }
    }

    const uniqueTestIds = [...new Set(input.diagnosticTestIds)];
    const tests = await this.repository.findActiveTestsByIds(uniqueTestIds);
    if (tests.length !== uniqueTestIds.length) {
      throw AppError.badRequest('One or more selected diagnostic tests are invalid or inactive');
    }

    return this.repository.createOrder({
      orderNumber: this.generateCode('ORD'),
      patientId: input.patientId,
      branchId: input.branchId,
      doctorId: input.doctorId,
      consultationId: input.consultationId,
      orderedById: actor.userId,
      priority: input.priority ?? 'ROUTINE',
      clinicalIndication: input.clinicalIndication,
      notes: input.notes,
      tests: tests.map((t) => ({
        id: t.id,
        unitPrice: t.unitPrice,
        referenceRangeText: t.referenceRangeText,
      })),
    });
  }

  async getOrderById(orderId: string, actor: DiagnosticActorContext) {
    const order = await this.repository.findOrderById(orderId);
    if (!order) {
      throw AppError.notFound('Diagnostic order not found');
    }
    await this.ensureCanViewOrder(order, actor);
    return order;
  }

  async listOrders(query: ListTestOrdersQuery, actor: DiagnosticActorContext) {
    const effectiveQuery: ListTestOrdersQuery = { ...query };
    let scopedBranchIds: string[] | undefined;

    if (actor.role === RoleName.PATIENT) {
      const patient = await this.repository.findPatientByUserId(actor.userId);
      if (!patient) {
        return {
          items: [],
          meta: { page: query.page, limit: query.limit, total: 0, totalPages: 0 },
        };
      }
      if (query.patientId && query.patientId !== patient.id) {
        throw AppError.forbidden('Patients can only view their own diagnostic orders');
      }
      effectiveQuery.patientId = patient.id;
    } else if (actor.role !== RoleName.ADMIN) {
      if (query.branchId) {
        await this.ensureBranchAccess(actor, query.branchId);
      } else {
        scopedBranchIds = await this.repository.getUserBranchIds(actor.userId);
      }
    }

    const { items, total } = await this.repository.listOrders(effectiveQuery, scopedBranchIds);
    return {
      items,
      meta: {
        page: effectiveQuery.page,
        limit: effectiveQuery.limit,
        total,
        totalPages: Math.ceil(total / effectiveQuery.limit),
      },
    };
  }

  async assignTechnician(
    orderId: string,
    itemId: string,
    input: AssignOrderItemTechnicianInput,
    actor: DiagnosticActorContext,
  ) {
    const item = await this.repository.findOrderItemById(orderId, itemId);
    if (!item) {
      throw AppError.notFound('Test order item not found');
    }

    await this.ensureBranchAccess(actor, item.testOrder.branchId);

    const technician = await this.repository.findTechnicianUser(input.technicianUserId);
    if (!technician) {
      throw AppError.badRequest('Target user must be an active LAB_TECHNICIAN');
    }

    const techHasBranch = await this.repository.hasBranchAccess(
      input.technicianUserId,
      item.testOrder.branchId,
    );
    if (!techHasBranch) {
      throw AppError.badRequest('Technician does not have access to this branch');
    }

    return this.repository.assignTechnicianToItem({
      itemId,
      branchId: item.testOrder.branchId,
      technicianUserId: input.technicianUserId,
      actorId: actor.userId,
    });
  }

  async collectSample(
    orderId: string,
    input: CollectSampleInput,
    actor: DiagnosticActorContext,
  ) {
    const order = await this.repository.findOrderById(orderId);
    if (!order) {
      throw AppError.notFound('Diagnostic order not found');
    }

    await this.ensureBranchAccess(actor, order.branchId);

    if (
      order.status === TestOrderStatus.CANCELLED ||
      order.status === TestOrderStatus.COMPLETED
    ) {
      throw AppError.badRequest(`Cannot collect sample for ${order.status} order`);
    }

    if (input.testOrderItemId) {
      const item = order.items.find((i) => i.id === input.testOrderItemId);
      if (!item) {
        throw AppError.badRequest('Specified testOrderItemId does not belong to this order');
      }
    }

    return this.repository.collectSample({
      orderId,
      branchId: order.branchId,
      sampleCode: this.generateCode('SMP'),
      input,
      actorId: actor.userId,
    });
  }

  async updateSampleStatus(
    sampleId: string,
    input: UpdateSampleStatusInput,
    actor: DiagnosticActorContext,
  ) {
    const sample = await this.repository.findSampleById(sampleId);
    if (!sample) {
      throw AppError.notFound('Test sample not found');
    }

    await this.ensureBranchAccess(actor, sample.testOrder.branchId);

    const allowed = SAMPLE_TRANSITIONS[sample.status];
    if (!allowed.includes(input.status)) {
      throw AppError.badRequest(
        `Invalid sample status transition from ${sample.status} to ${input.status}`,
      );
    }

    return this.repository.updateSampleStatus({
      sampleId,
      orderId: sample.testOrderId,
      itemId: sample.testOrderItemId,
      branchId: sample.testOrder.branchId,
      status: input.status,
      rejectionReason: input.rejectionReason,
      storageLocation: input.storageLocation,
      notes: input.notes,
      actorId: actor.userId,
    });
  }

  async enterItemResult(
    orderId: string,
    itemId: string,
    input: EnterTestResultInput,
    actor: DiagnosticActorContext,
  ) {
    const item = await this.repository.findOrderItemById(orderId, itemId);
    if (!item) {
      throw AppError.notFound('Test order item not found');
    }

    await this.ensureBranchAccess(actor, item.testOrder.branchId);

    if (item.testOrder.status === TestOrderStatus.CANCELLED) {
      throw AppError.badRequest('Cannot enter results for a cancelled order');
    }

    return this.repository.enterItemResult({
      itemId,
      orderId,
      branchId: item.testOrder.branchId,
      input,
      actorId: actor.userId,
    });
  }

  // --------------------------------------------------------------------------
  // Diagnostic Reports & Review Workflow
  // --------------------------------------------------------------------------

  async createReport(input: CreateReportInput, actor: DiagnosticActorContext) {
    const order = await this.repository.findOrderById(input.testOrderId);
    if (!order) {
      throw AppError.notFound('Diagnostic order not found');
    }

    await this.ensureBranchAccess(actor, order.branchId);

    if (order.status === TestOrderStatus.CANCELLED) {
      throw AppError.badRequest('Cannot create a report for a cancelled order');
    }

    const latest = await this.repository.findLatestReportForOrder(input.testOrderId);
    if (
      latest &&
      latest.status !== DiagnosticReportStatus.REJECTED &&
      latest.status !== DiagnosticReportStatus.APPROVED
    ) {
      throw AppError.conflict(
        `An active report (${latest.reportNumber}, status: ${latest.status}) already exists for this order`,
      );
    }

    const nextVersion = latest ? latest.version + 1 : 1;
    const reportNumber = `${this.generateCode('RPT')}-V${nextVersion}`;

    return this.repository.createReport({
      reportNumber,
      testOrderId: order.id,
      branchId: order.branchId,
      version: nextVersion,
      previousReportId: latest?.id,
      summary: input.summary,
      findings: input.findings,
      interpretation: input.interpretation,
      authoredById: actor.userId,
    });
  }

  async updateReportDraft(
    reportId: string,
    input: UpdateReportInput,
    actor: DiagnosticActorContext,
  ) {
    const report = await this.repository.findReportById(reportId);
    if (!report) {
      throw AppError.notFound('Diagnostic report not found');
    }

    await this.ensureBranchAccess(actor, report.testOrder.branchId);

    if (
      report.status !== DiagnosticReportStatus.DRAFT &&
      report.status !== DiagnosticReportStatus.REVISION_REQUESTED
    ) {
      throw AppError.badRequest(
        `Only DRAFT or REVISION_REQUESTED reports can be edited (current: ${report.status})`,
      );
    }

    return this.repository.updateReportDraft({
      reportId,
      branchId: report.testOrder.branchId,
      input,
      actorId: actor.userId,
    });
  }

  async uploadReportAttachment(
    reportId: string,
    file: { originalname: string; mimetype: string; size: number; buffer: Buffer } | undefined,
    actor: DiagnosticActorContext,
  ) {
    if (!file) {
      throw AppError.badRequest('Attachment file is required');
    }

    validateReportUploadFile(file);

    const report = await this.repository.findReportById(reportId);
    if (!report) {
      throw AppError.notFound('Diagnostic report not found');
    }

    await this.ensureBranchAccess(actor, report.testOrder.branchId);

    if (
      report.status !== DiagnosticReportStatus.DRAFT &&
      report.status !== DiagnosticReportStatus.REVISION_REQUESTED
    ) {
      throw AppError.badRequest('Attachments can only be updated on editable reports');
    }

    const stored = await this.storage.save({
      buffer: file.buffer,
      originalName: file.originalname,
      mimeType: file.mimetype,
      folder: 'reports',
    });

    if (report.attachmentUrl) {
      await this.storage.delete(report.attachmentUrl);
    }

    return this.repository.setReportAttachment({
      reportId,
      branchId: report.testOrder.branchId,
      attachmentUrl: stored.storageKey,
      actorId: actor.userId,
    });
  }

  async downloadReportAttachment(reportId: string, actor: DiagnosticActorContext) {
    const report = await this.repository.findReportById(reportId);
    if (!report) {
      throw AppError.notFound('Diagnostic report not found');
    }

    await this.ensureCanViewReport(report, actor);

    if (!report.attachmentUrl) {
      throw AppError.notFound('This report does not have an attachment');
    }

    const buffer = await this.storage.read(report.attachmentUrl);
    const ext = report.attachmentUrl.split('.').pop()?.toLowerCase() ?? 'pdf';
    const mimeType =
      ext === 'png'
        ? 'image/png'
        : ext === 'jpg' || ext === 'jpeg'
          ? 'image/jpeg'
          : 'application/pdf';

    return {
      buffer,
      mimeType,
      fileName: `${report.reportNumber}.${ext}`,
    };
  }

  async submitReportForReview(reportId: string, actor: DiagnosticActorContext) {
    const report = await this.repository.findReportById(reportId);
    if (!report) {
      throw AppError.notFound('Diagnostic report not found');
    }

    await this.ensureBranchAccess(actor, report.testOrder.branchId);

    if (
      report.status !== DiagnosticReportStatus.DRAFT &&
      report.status !== DiagnosticReportStatus.REVISION_REQUESTED
    ) {
      throw AppError.badRequest(
        `Only DRAFT or REVISION_REQUESTED reports can be submitted (current: ${report.status})`,
      );
    }

    return this.repository.submitReportForReview({
      reportId,
      branchId: report.testOrder.branchId,
      actorId: actor.userId,
    });
  }

  async reviewReport(
    reportId: string,
    input: ReviewReportInput,
    actor: DiagnosticActorContext,
  ) {
    const report = await this.repository.findReportById(reportId);
    if (!report) {
      throw AppError.notFound('Diagnostic report not found');
    }

    await this.ensureBranchAccess(actor, report.testOrder.branchId);

    if (report.authoredById === actor.userId) {
      throw AppError.forbidden('Report authors cannot approve or review their own reports');
    }

    if (report.status !== DiagnosticReportStatus.SUBMITTED_FOR_REVIEW) {
      throw AppError.badRequest(
        `Only SUBMITTED_FOR_REVIEW reports can be reviewed (current: ${report.status})`,
      );
    }

    return this.repository.reviewReport({
      reportId,
      branchId: report.testOrder.branchId,
      decision: input.decision,
      reviewComments: input.reviewComments,
      reviewerId: actor.userId,
    });
  }

  async publishReport(reportId: string, actor: DiagnosticActorContext) {
    const report = await this.repository.findReportById(reportId);
    if (!report) {
      throw AppError.notFound('Diagnostic report not found');
    }

    await this.ensureBranchAccess(actor, report.testOrder.branchId);

    if (report.status !== DiagnosticReportStatus.APPROVED) {
      throw AppError.badRequest('Only APPROVED reports can be published');
    }

    if (report.publishedAt !== null) {
      throw AppError.conflict('Report is already published');
    }

    return this.repository.publishReport({
      reportId,
      testOrderId: report.testOrderId,
      branchId: report.testOrder.branchId,
      patientUserId: report.testOrder.patient.userId,
      reportNumber: report.reportNumber,
      actorId: actor.userId,
    });
  }

  async getReportById(reportId: string, actor: DiagnosticActorContext) {
    const report = await this.repository.findReportById(reportId);
    if (!report) {
      throw AppError.notFound('Diagnostic report not found');
    }

    await this.ensureCanViewReport(report, actor);
    return report;
  }

  async listReports(query: ListReportsQuery, actor: DiagnosticActorContext) {
    const effectiveQuery: ListReportsQuery = { ...query };
    const scope: {
      patientId?: string | undefined;
      doctorId?: string | undefined;
      branchIds?: string[] | undefined;
    } = {};

    if (actor.role === RoleName.PATIENT) {
      const patient = await this.repository.findPatientByUserId(actor.userId);
      if (!patient) {
        return {
          items: [],
          meta: { page: query.page, limit: query.limit, total: 0, totalPages: 0 },
        };
      }
      if (query.patientId && query.patientId !== patient.id) {
        throw AppError.forbidden('Patients can only view their own diagnostic reports');
      }
      scope.patientId = patient.id;
      effectiveQuery.publishedOnly = true;
    } else if (actor.role === RoleName.DOCTOR) {
      const doctor = await this.repository.findDoctorByUserId(actor.userId);
      if (!doctor) {
        throw AppError.forbidden('Doctor profile not found');
      }
      scope.doctorId = doctor.id;
    } else if (actor.role !== RoleName.ADMIN) {
      if (query.branchId) {
        await this.ensureBranchAccess(actor, query.branchId);
      } else {
        scope.branchIds = await this.repository.getUserBranchIds(actor.userId);
      }
    }

    const { items, total } = await this.repository.listReports(effectiveQuery, scope);
    return {
      items,
      meta: {
        page: effectiveQuery.page,
        limit: effectiveQuery.limit,
        total,
        totalPages: Math.ceil(total / effectiveQuery.limit),
      },
    };
  }
}

export const diagnosticService = new DiagnosticService();
