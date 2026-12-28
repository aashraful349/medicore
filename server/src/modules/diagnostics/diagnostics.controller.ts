import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { AppError } from '../../utils/app-error';
import { diagnosticService, type DiagnosticService } from './diagnostics.service';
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

function getActor(req: Request): DiagnosticActorContext {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }
  return { userId: req.user.sub, role: req.user.role };
}

export class DiagnosticController {
  constructor(private readonly service: DiagnosticService = diagnosticService) {}

  // Catalog
  listTests = async (req: Request, res: Response): Promise<void> => {
    const query = req.query as unknown as ListDiagnosticTestsQuery;
    const result = await this.service.listTests(query, req.user?.role ?? '');
    sendSuccess(res, result.items, 'Diagnostic tests retrieved successfully', 200, result.meta);
  };

  getTestById = async (req: Request, res: Response): Promise<void> => {
    const testId = req.params['testId'] as string;
    const test = await this.service.getTestById(testId);
    sendSuccess(res, test, 'Diagnostic test retrieved successfully');
  };

  createTest = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const input = req.body as CreateDiagnosticTestInput;
    const test = await this.service.createTest(input, actor.userId);
    sendSuccess(res, test, 'Diagnostic test created successfully', 201);
  };

  updateTest = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const testId = req.params['testId'] as string;
    const input = req.body as UpdateDiagnosticTestInput;
    const test = await this.service.updateTest(testId, input, actor.userId);
    sendSuccess(res, test, 'Diagnostic test updated successfully');
  };

  // Orders & Samples
  createOrder = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const input = req.body as CreateTestOrderInput;
    const order = await this.service.createOrder(input, actor);
    sendSuccess(res, order, 'Diagnostic test order created successfully', 201);
  };

  listOrders = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const query = req.query as unknown as ListTestOrdersQuery;
    const result = await this.service.listOrders(query, actor);
    sendSuccess(res, result.items, 'Diagnostic orders retrieved successfully', 200, result.meta);
  };

  listPatientOrders = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const patientId = req.params['patientId'] as string;
    const query = req.query as unknown as ListTestOrdersQuery;
    const result = await this.service.listOrders({ ...query, patientId }, actor);
    sendSuccess(res, result.items, 'Patient diagnostic orders retrieved', 200, result.meta);
  };

  getOrderById = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const orderId = req.params['orderId'] as string;
    const order = await this.service.getOrderById(orderId, actor);
    sendSuccess(res, order, 'Diagnostic order retrieved successfully');
  };

  assignTechnician = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const orderId = req.params['orderId'] as string;
    const itemId = req.params['itemId'] as string;
    const input = req.body as AssignOrderItemTechnicianInput;
    const item = await this.service.assignTechnician(orderId, itemId, input, actor);
    sendSuccess(res, item, 'Laboratory technician assigned successfully');
  };

  collectSample = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const orderId = req.params['orderId'] as string;
    const input = req.body as CollectSampleInput;
    const sample = await this.service.collectSample(orderId, input, actor);
    sendSuccess(res, sample, 'Sample collected successfully', 201);
  };

  updateSampleStatus = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const sampleId = req.params['sampleId'] as string;
    const input = req.body as UpdateSampleStatusInput;
    const sample = await this.service.updateSampleStatus(sampleId, input, actor);
    sendSuccess(res, sample, 'Sample status updated successfully');
  };

  enterItemResult = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const orderId = req.params['orderId'] as string;
    const itemId = req.params['itemId'] as string;
    const input = req.body as EnterTestResultInput;
    const item = await this.service.enterItemResult(orderId, itemId, input, actor);
    sendSuccess(res, item, 'Test result recorded successfully');
  };

  // Reports & Review
  createReport = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const input = req.body as CreateReportInput;
    const report = await this.service.createReport(input, actor);
    sendSuccess(res, report, 'Diagnostic report draft created', 201);
  };

  listReports = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const query = req.query as unknown as ListReportsQuery;
    const result = await this.service.listReports(query, actor);
    sendSuccess(res, result.items, 'Diagnostic reports retrieved successfully', 200, result.meta);
  };

  getReportById = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const reportId = req.params['reportId'] as string;
    const report = await this.service.getReportById(reportId, actor);
    sendSuccess(res, report, 'Diagnostic report retrieved successfully');
  };

  updateReport = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const reportId = req.params['reportId'] as string;
    const input = req.body as UpdateReportInput;
    const report = await this.service.updateReportDraft(reportId, input, actor);
    sendSuccess(res, report, 'Diagnostic report draft updated');
  };

  uploadAttachment = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const reportId = req.params['reportId'] as string;
    const report = await this.service.uploadReportAttachment(reportId, req.file, actor);
    sendSuccess(res, report, 'Report attachment uploaded successfully');
  };

  downloadAttachment = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const reportId = req.params['reportId'] as string;
    const file = await this.service.downloadReportAttachment(reportId, actor);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
    res.status(200).send(file.buffer);
  };

  submitReport = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const reportId = req.params['reportId'] as string;
    const report = await this.service.submitReportForReview(reportId, actor);
    sendSuccess(res, report, 'Diagnostic report submitted for review');
  };

  reviewReport = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const reportId = req.params['reportId'] as string;
    const input = req.body as ReviewReportInput;
    const report = await this.service.reviewReport(reportId, input, actor);
    sendSuccess(res, report, `Diagnostic report ${input.decision.toLowerCase()}`);
  };

  publishReport = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const reportId = req.params['reportId'] as string;
    const report = await this.service.publishReport(reportId, actor);
    sendSuccess(res, report, 'Diagnostic report published successfully');
  };
}

export const diagnosticController = new DiagnosticController();
