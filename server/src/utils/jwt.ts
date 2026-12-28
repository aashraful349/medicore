import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from './app-error';

export interface JwtUserPayload {
  sub: string;
  role: string;
  email?: string;
}

export function signAccessToken(payload: JwtUserPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as NonNullable<SignOptions['expiresIn']>,
  };

  return jwt.sign(payload, env.JWT_ACCESS_SECRET, options);
}

export function signRefreshToken(payload: JwtUserPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as NonNullable<SignOptions['expiresIn']>,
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
    throw AppError.unauthorized('Invalid or expired refresh token');
  }
}
