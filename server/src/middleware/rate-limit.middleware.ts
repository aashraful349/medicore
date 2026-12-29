import { rateLimit, type RateLimitRequestHandler } from 'express-rate-limit';
import { env } from '../config/env';

export interface AuthRateLimiterOptions {
  windowMs?: number;
  max?: number;
  message?: string;
}

/**
 * Creates a rate limiter for sensitive authentication endpoints.
 */
export function createAuthRateLimiter(
  options: AuthRateLimiterOptions = {},
): RateLimitRequestHandler {
  return rateLimit({
    windowMs: options.windowMs ?? 15 * 60 * 1_000,
    max: options.max ?? (env.IS_TEST ? 100 : 20),
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message: options.message ?? 'Too many authentication attempts. Please try again later.',
        code: 'TOO_MANY_REQUESTS',
      });
    },
  });
}

export const authRateLimiter = createAuthRateLimiter();
