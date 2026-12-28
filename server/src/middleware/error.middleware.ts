import { Prisma } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { logger } from '../config/logger';
import type { ApiErrorDetail, ApiErrorResponse } from '../types/api.types';
import { AppError } from '../utils/app-error';

interface NormalizedError {
  statusCode: number;
  code: string;
  message: string;
  errors?: ApiErrorDetail[];
  isOperational: boolean;
}

function normalizePrismaError(error: Prisma.PrismaClientKnownRequestError): NormalizedError {
  switch (error.code) {
    case 'P2002':
      return {
        statusCode: 409,
        code: 'CONFLICT',
        message: 'A record with this unique value already exists',
        isOperational: true,
      };
    case 'P2025':
      return {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Requested record was not found',
        isOperational: true,
      };
    case 'P2003':
      return {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Invalid reference to a related record',
        isOperational: true,
      };
    default:
      return {
        statusCode: 500,
        code: 'DATABASE_ERROR',
        message: 'Database operation failed',
        isOperational: false,
      };
  }
}

function normalizeError(error: unknown): NormalizedError {
  if (error instanceof AppError) {
    const normalized: NormalizedError = {
      statusCode: error.statusCode,
      code: error.code,
      message: error.message,
      isOperational: error.isOperational,
    };
    if (error.errors) {
      normalized.errors = error.errors;
    }
    return normalized;
  }

  if (error instanceof ZodError) {
    return {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      errors: error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
      isOperational: true,
    };
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return normalizePrismaError(error);
  }

  if (error instanceof Prisma.PrismaClientValidationError) {
    return {
      statusCode: 400,
      code: 'DATABASE_VALIDATION_ERROR',
      message: 'Invalid database query parameters',
      isOperational: true,
    };
  }

  if (error instanceof multer.MulterError) {
    return {
      statusCode: error.code === 'LIMIT_FILE_SIZE' ? 413 : 400,
      code: 'FILE_UPLOAD_ERROR',
      message:
        error.code === 'LIMIT_FILE_SIZE'
          ? 'Uploaded file exceeds the maximum allowed size'
          : error.message,
      isOperational: true,
    };
  }

  if (error instanceof SyntaxError && 'status' in error && error.status === 400) {
    return {
      statusCode: 400,
      code: 'INVALID_JSON',
      message: 'Malformed JSON request body',
      isOperational: true,
    };
  }

  return {
    statusCode: 500,
    code: 'INTERNAL_SERVER_ERROR',
    message: env.IS_PRODUCTION ? 'An unexpected error occurred' : (
      error instanceof Error ? error.message : 'An unexpected error occurred'
    ),
    isOperational: false,
  };
}

export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const normalized = normalizeError(error);
  const requestId = typeof req.id === 'string' ? req.id : undefined;

  if (normalized.statusCode >= 500 || !normalized.isOperational) {
    logger.error(
      {
        err: error,
        requestId,
        method: req.method,
        url: req.originalUrl,
        statusCode: normalized.statusCode,
      },
      normalized.message,
    );
  } else {
    logger.warn(
      {
        requestId,
        method: req.method,
        url: req.originalUrl,
        statusCode: normalized.statusCode,
        code: normalized.code,
      },
      normalized.message,
    );
  }

  const responseBody: ApiErrorResponse = {
    success: false,
    message: normalized.message,
    code: normalized.code,
    ...(normalized.errors ? { errors: normalized.errors } : {}),
    ...(requestId ? { requestId } : {}),
    ...(!env.IS_PRODUCTION && error instanceof Error && error.stack ? { stack: error.stack } : {}),
  };

  res.status(normalized.statusCode).json(responseBody);
}
