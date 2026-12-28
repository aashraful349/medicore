import type { Response } from 'express';
import type { ApiSuccessResponse } from '../types/api.types';

export function sendSuccess<T>(
  res: Response,
  data: T,
  message = 'Success',
  statusCode = 200,
  meta?: Record<string, unknown>,
): Response<ApiSuccessResponse<T>> {
  const payload: ApiSuccessResponse<T> = {
    success: true,
    message,
    data,
    ...(meta !== undefined ? { meta } : {}),
  };

  return res.status(statusCode).json(payload);
}
