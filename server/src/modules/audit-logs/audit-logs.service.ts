import type { AuditAction, Prisma } from '@prisma/client';
import { AppError } from '../../utils/app-error';
import { auditLogRepository, type AuditLogRepository } from './audit-logs.repository';
import type { ListAuditLogsQuery } from './audit-logs.types';

const SENSITIVE_AUDIT_KEYS = new Set([
  'password',
  'passwordHash',
  'token',
  'accessToken',
  'refreshToken',
  'tokenHash',
  'secret',
  'cvv',
  'cardNumber',
  'diagnosis',
  'findings',
  'clinicalNotes',
  'allergies',
]);

export function sanitizeAuditValues(
  values: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!values) return undefined;
  const sanitized: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(values)) {
    if (SENSITIVE_AUDIT_KEYS.has(key)) {
      sanitized[key] = '[REDACTED]';
    } else {
      sanitized[key] = val;
    }
  }
  return sanitized;
}

export class AuditLogService {
  constructor(private readonly repository: AuditLogRepository = auditLogRepository) {}

  async listAuditLogs(query: ListAuditLogsQuery) {
    const { items, total } = await this.repository.list(query);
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

  async getAuditLogById(auditLogId: string) {
    const log = await this.repository.findById(auditLogId);
    if (!log) {
      throw AppError.notFound('Audit log entry not found');
    }
    return log;
  }

  async recordSafeAudit(params: {
    actorId?: string | undefined;
    branchId?: string | undefined;
    action: AuditAction;
    entityType: string;
    entityId?: string | undefined;
    description: string;
    oldValues?: Record<string, unknown> | undefined;
    newValues?: Record<string, unknown> | undefined;
    ipAddress?: string | undefined;
    userAgent?: string | undefined;
    requestId?: string | undefined;
  }) {
    return this.repository.create({
      ...params,
      oldValues: sanitizeAuditValues(params.oldValues) as Prisma.InputJsonValue | undefined,
      newValues: sanitizeAuditValues(params.newValues) as Prisma.InputJsonValue | undefined,
    });
  }
}

export const auditLogService = new AuditLogService();
