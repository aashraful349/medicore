import { RoleName } from '@prisma/client';
import { AppError } from '../../utils/app-error';
import {
  analyticsRepository,
  type AnalyticsRepository,
  type AnalyticsScope,
} from './analytics.repository';
import type { AnalyticsActorContext, AnalyticsFilterQuery } from './analytics.types';

export class AnalyticsService {
  constructor(private readonly repository: AnalyticsRepository = analyticsRepository) {}

  private async resolveScope(
    query: AnalyticsFilterQuery,
    actor: AnalyticsActorContext,
  ): Promise<AnalyticsScope> {
    let branchIds: string[] | undefined;

    if (actor.role === RoleName.ADMIN) {
      branchIds = query.branchId ? [query.branchId] : undefined;
    } else {
      if (query.branchId) {
        const allowed = await this.repository.hasBranchAccess(actor.userId, query.branchId);
        if (!allowed) {
          throw AppError.forbidden('You do not have access to analytics for this branch');
        }
        branchIds = [query.branchId];
      } else {
        branchIds = await this.repository.getUserBranchIds(actor.userId);
      }
    }

    return {
      branchIds,
      fromDate: query.fromDate,
      toDate: query.toDate,
    };
  }

  async getOverview(query: AnalyticsFilterQuery, actor: AnalyticsActorContext) {
    const scope = await this.resolveScope(query, actor);
    return this.repository.getOverview(scope);
  }

  async getDailyAppointments(query: AnalyticsFilterQuery, actor: AnalyticsActorContext) {
    const scope = await this.resolveScope(query, actor);
    return this.repository.getAppointmentTrends('day', scope);
  }

  async getMonthlyAppointments(query: AnalyticsFilterQuery, actor: AnalyticsActorContext) {
    const scope = await this.resolveScope(query, actor);
    return this.repository.getAppointmentTrends('month', scope);
  }

  async getRevenue(query: AnalyticsFilterQuery, actor: AnalyticsActorContext) {
    const scope = await this.resolveScope(query, actor);
    return this.repository.getRevenueAnalytics(scope);
  }

  async getDiagnostics(query: AnalyticsFilterQuery, actor: AnalyticsActorContext) {
    const scope = await this.resolveScope(query, actor);
    return this.repository.getDiagnosticStats(scope);
  }

  async getDoctors(query: AnalyticsFilterQuery, actor: AnalyticsActorContext) {
    const scope = await this.resolveScope(query, actor);
    return this.repository.getDoctorStats(scope);
  }

  async getBranchPerformance(query: AnalyticsFilterQuery, actor: AnalyticsActorContext) {
    const scope = await this.resolveScope(query, actor);
    return this.repository.getBranchPerformance(scope);
  }
}

export const analyticsService = new AnalyticsService();
