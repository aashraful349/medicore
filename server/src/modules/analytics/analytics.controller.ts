import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { AppError } from '../../utils/app-error';
import { analyticsService, type AnalyticsService } from './analytics.service';
import type { AnalyticsActorContext, AnalyticsFilterQuery } from './analytics.types';

function getActor(req: Request): AnalyticsActorContext {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }
  return { userId: req.user.sub, role: req.user.role };
}

export class AnalyticsController {
  constructor(private readonly service: AnalyticsService = analyticsService) {}

  overview = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const query = req.query as unknown as AnalyticsFilterQuery;
    const data = await this.service.getOverview(query, actor);
    sendSuccess(res, data, 'Overview analytics retrieved successfully');
  };

  dailyAppointments = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const query = req.query as unknown as AnalyticsFilterQuery;
    const data = await this.service.getDailyAppointments(query, actor);
    sendSuccess(res, data, 'Daily appointment analytics retrieved successfully');
  };

  monthlyAppointments = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const query = req.query as unknown as AnalyticsFilterQuery;
    const data = await this.service.getMonthlyAppointments(query, actor);
    sendSuccess(res, data, 'Monthly appointment analytics retrieved successfully');
  };

  revenue = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const query = req.query as unknown as AnalyticsFilterQuery;
    const data = await this.service.getRevenue(query, actor);
    sendSuccess(res, data, 'Revenue analytics retrieved successfully');
  };

  diagnostics = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const query = req.query as unknown as AnalyticsFilterQuery;
    const data = await this.service.getDiagnostics(query, actor);
    sendSuccess(res, data, 'Diagnostic analytics retrieved successfully');
  };

  doctors = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const query = req.query as unknown as AnalyticsFilterQuery;
    const data = await this.service.getDoctors(query, actor);
    sendSuccess(res, data, 'Doctor appointment analytics retrieved successfully');
  };

  branches = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const query = req.query as unknown as AnalyticsFilterQuery;
    const data = await this.service.getBranchPerformance(query, actor);
    sendSuccess(res, data, 'Branch performance analytics retrieved successfully');
  };
}

export const analyticsController = new AnalyticsController();
