import { RoleName } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database';
import { AppError } from '../utils/app-error';
import { verifyAccessToken } from '../utils/jwt';

const uuidSchema = z.string().uuid();

/**
 * Verifies the Bearer JWT access token and attaches the decoded user payload to `req.user`.
 * Never trusts role or branch claims from client headers or request bodies.
 */
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(AppError.unauthorized('Authentication token is required'));
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next(AppError.unauthorized('Authentication token is required'));
    return;
  }

  try {
    req.user = verifyAccessToken(token);
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Restricts access to users whose authenticated role is included in `allowedRoles`.
 */
export function authorize(...allowedRoles: RoleName[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(AppError.unauthorized('Authentication required'));
      return;
    }

    if (
      allowedRoles.length > 0 &&
      !allowedRoles.includes(req.user.role as RoleName)
    ) {
      next(AppError.forbidden('You do not have permission to access this resource'));
      return;
    }

    next();
  };
}

export interface BranchAccessOptions {
  source?: 'params' | 'query' | 'body' | 'auto';
  field?: string;
  allowAdminBypass?: boolean;
  optional?: boolean;
}

function extractBranchId(req: Request, options: BranchAccessOptions): unknown {
  const field = options.field ?? 'branchId';
  const source = options.source ?? 'auto';

  if (source === 'params') return req.params[field];
  if (source === 'query') return req.query[field];
  if (source === 'body') {
    return typeof req.body === 'object' && req.body !== null
      ? (req.body as Record<string, unknown>)[field]
      : undefined;
  }

  return (
    req.params[field] ??
    req.query[field] ??
    (typeof req.body === 'object' && req.body !== null
      ? (req.body as Record<string, unknown>)[field]
      : undefined)
  );
}

/**
 * Enforces branch-level authorization against `UserBranchAccess` in PostgreSQL.
 * ADMIN users bypass branch checks unless `allowAdminBypass` is set to `false`.
 */
export function requireBranchAccess(options: BranchAccessOptions = {}) {
  const { allowAdminBypass = true, optional = false } = options;

  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        next(AppError.unauthorized('Authentication required'));
        return;
      }

      const rawBranchId = extractBranchId(req, options);
      if (rawBranchId === undefined || rawBranchId === null || rawBranchId === '') {
        if (optional) {
          next();
          return;
        }
        next(AppError.badRequest('Branch identifier is required'));
        return;
      }

      const parsedBranch = uuidSchema.safeParse(rawBranchId);
      if (!parsedBranch.success) {
        next(AppError.badRequest('Invalid branch identifier'));
        return;
      }

      const branchId = parsedBranch.data;

      if (allowAdminBypass && req.user.role === RoleName.ADMIN) {
        req.branchId = branchId;
        next();
        return;
      }

      const access = await prisma.userBranchAccess.findUnique({
        where: {
          userId_branchId: {
            userId: req.user.sub,
            branchId,
          },
        },
        select: {
          revokedAt: true,
          branch: {
            select: { isActive: true },
          },
        },
      });

      if (!access || access.revokedAt !== null || !access.branch.isActive) {
        next(AppError.forbidden('You do not have access to this branch'));
        return;
      }

      req.branchId = branchId;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export type OwnerUserIdResolver = (req: Request) => Promise<string | null | undefined> | string | null | undefined;

/**
 * Resource-level authorization: permits the resource owner (`req.user.sub === ownerUserId`)
 * OR any user whose role is in `allowedRoles`.
 */
export function requireSelfOrRoles(
  resolveOwnerUserId: OwnerUserIdResolver,
  ...allowedRoles: RoleName[]
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        next(AppError.unauthorized('Authentication required'));
        return;
      }

      if (allowedRoles.includes(req.user.role as RoleName)) {
        next();
        return;
      }

      const ownerUserId = await resolveOwnerUserId(req);
      if (!ownerUserId || ownerUserId !== req.user.sub) {
        next(AppError.forbidden('You do not have permission to access this resource'));
        return;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
