import type { CookieOptions, Response } from 'express';
import { env } from '../config/env';
import { parseDurationToMs } from './jwt';

export const REFRESH_TOKEN_COOKIE_NAME = 'medicore_refresh_token';

export function getRefreshCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.IS_PRODUCTION,
    sameSite: env.COOKIE_SAME_SITE ?? (env.IS_PRODUCTION ? 'strict' : 'lax'),
    path: `${env.API_PREFIX}/auth`,
    maxAge: parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN),
  };
}

export function setRefreshTokenCookie(res: Response, refreshToken: string): void {
  res.cookie(REFRESH_TOKEN_COOKIE_NAME, refreshToken, getRefreshCookieOptions());
}

export function clearRefreshTokenCookie(res: Response): void {
  const { maxAge: _maxAge, ...clearOptions } = getRefreshCookieOptions();
  res.clearCookie(REFRESH_TOKEN_COOKIE_NAME, clearOptions);
}
