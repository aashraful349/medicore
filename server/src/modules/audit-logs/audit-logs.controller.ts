import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { auditLogService, type AuditLogService } from './audit-logs.service';
import type { ListAuditLogsQuery } from './audit-logs.types';

export class AuditLogController {
  constructor(private readonly service: AuditLogService = auditLogService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const query = req.query as unknown as ListAuditLogsQuery;
    const result = await this.service.listAuditLogs(query);
    sendSuccess(res, result.items, 'Audit logs retrieved successfully', 200, result.meta);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const auditLogId = req.params['auditLogId'] as string;
    const log = await this.service.getAuditLogById(auditLogId);
    sendSuccess(res, log, 'Audit log entry retrieved successfully');
  };
}

export const auditLogController = new AuditLogController();
