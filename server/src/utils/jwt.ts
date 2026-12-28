import { randomUUID } from 'node:crypto';
import jwt, { TokenExpiredError, type JwtPayload, type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from './app-error';

export interface JwtUserPayload {
  sub: string;
  role: string;
  email?: string;
}

const DURATION_UNITS_MS: Record<string, number> = {
  s: 1_000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};

/**
 * Parses a compact duration string (e.g. "15m", "7d", "3600s") into milliseconds.
 */
export function parseDurationToMs(duration: string): number {
  const trimmed = duration.trim();
  const match = /^(\d+)([smhd])$/i.exec(trimmed);
  if (!match) {
    const numeric = Number(trimmed);
    if (!Number.isNaN(numeric) && numeric > 0) {
      return numeric * 1_000;
    }
    throw new Error(`Invalid duration format: ${duration}`);
  }

  const amount = Number(match[1]);
  const unit = match[2]?.toLowerCase() ?? 's';
  const multiplier = DURATION_UNITS_MS[unit] ?? 1_000;
  return amount * multiplier;
}

export function signAccessToken(payload: JwtUserPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as NonNullable<SignOptions['expiresIn']>,
    jwtid: randomUUID(),
  };

  return jwt.sign(payload, env.JWT_ACCESS_SECRET, options);
}

export function signRefreshToken(payload: JwtUserPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as NonNullable<SignOptions['expiresIn']>,
    jwtid: randomUUID(),
  };

  return jwt.sign(payload, env.JWT_REFRESH_SECRET, options);
}

function parseUserPayload(decoded: string | JwtPayload): JwtUserPayload {
  if (typeof decoded === 'string' || typeof decoded.sub !== 'string') {
    throw AppError.unauthorized('Invalid token payload');
  }

  const role = typeof decoded['role'] === 'string' ? decoded['role'] : '';
  if (!role) {
    throw AppError.unauthorized('Invalid token payload');
  }

  const result: JwtUserPayload = {
    sub: decoded.sub,
    role,
  };

  if (typeof decoded['email'] === 'string') {
    result.email = decoded['email'];
  }

  return result;
}

export function verifyAccessToken(token: string): JwtUserPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
    return parseUserPayload(decoded);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (error instanceof TokenExpiredError) {
      throw AppError.unauthorized('Access token has expired');
    }
    throw AppError.unauthorized('Invalid or expired access token');
  }
}

export function verifyRefreshToken(token: string): JwtUserPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET);
    return parseUserPayload(decoded);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (error instanceof TokenExpiredError) {
      throw AppError.unauthorized('Refresh token has expired');
    }
    throw AppError.unauthorized('Invalid or expired refresh token');
  }
}
