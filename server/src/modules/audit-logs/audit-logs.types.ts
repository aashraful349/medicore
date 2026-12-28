import type { AuditAction } from '@prisma/client';

export interface ListAuditLogsQuery {
  actorId?: string | undefined;
  branchId?: string | undefined;
  action?: AuditAction | undefined;
  entityType?: string | undefined;
  entityId?: string | undefined;
  fromDate?: Date | undefined;
  toDate?: Date | undefined;
  page: number;
  limit: number;
}
