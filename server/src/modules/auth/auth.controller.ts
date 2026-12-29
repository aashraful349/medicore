import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { AppError } from '../../utils/app-error';
import {
  clearRefreshTokenCookie,
  REFRESH_TOKEN_COOKIE_NAME,
  setRefreshTokenCookie,
} from '../../utils/cookies';
import { authService, type AuthService } from './auth.service';
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  RequestMetadata,
  ResetPasswordInput,
} from './auth.types';

function extractMetadata(req: Request): RequestMetadata {
  const metadata: RequestMetadata = {};
  if (req.ip) metadata.ipAddress = req.ip;
  const userAgent = req.get('user-agent');
  if (userAgent) metadata.userAgent = userAgent;
  if (typeof req.id === 'string') metadata.requestId = req.id;
  return metadata;
}

export class AuthController {
  constructor(private readonly service: AuthService = authService) {}

  register = async (req: Request, res: Response): Promise<void> => {
    const input = req.body as RegisterInput;
    const result = await this.service.register(input, extractMetadata(req));

    setRefreshTokenCookie(res, result.refreshToken);

    sendSuccess(
      res,
      {
        user: result.user,
        accessToken: result.accessToken,
      },
      'Account registered successfully',
      201,
    );
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const input = req.body as LoginInput;
    const result = await this.service.login(input, extractMetadata(req));

    setRefreshTokenCookie(res, result.refreshToken);

    sendSuccess(
      res,
      {
        user: result.user,
        accessToken: result.accessToken,
      },
      'Login successful',
    );
  };

  refresh = async (req: Request, res: Response): Promise<void> => {
    const cookies = req.cookies as Record<string, string | undefined> | undefined;
    const refreshToken = cookies?.[REFRESH_TOKEN_COOKIE_NAME];

    const result = await this.service.refresh(refreshToken, extractMetadata(req));

    setRefreshTokenCookie(res, result.refreshToken);

    sendSuccess(
      res,
      {
        user: result.user,
        accessToken: result.accessToken,
      },
      'Token refreshed successfully',
    );
  };

  logout = async (req: Request, res: Response): Promise<void> => {
    const cookies = req.cookies as Record<string, string | undefined> | undefined;
    const refreshToken = cookies?.[REFRESH_TOKEN_COOKIE_NAME];

    await this.service.logout(refreshToken, req.user?.sub, extractMetadata(req));
    clearRefreshTokenCookie(res);

    sendSuccess(res, null, 'Logged out successfully');
  };

  logoutAll = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw AppError.unauthorized('Authentication required');
    }

    await this.service.logoutAll(req.user.sub, extractMetadata(req));
    clearRefreshTokenCookie(res);

    sendSuccess(res, null, 'All active sessions revoked');
  };

  forgotPassword = async (req: Request, res: Response): Promise<void> => {
    const input = req.body as ForgotPasswordInput;
    const result = await this.service.forgotPassword(input.email, extractMetadata(req));

    sendSuccess(res, result, result.message);
  };

  resetPassword = async (req: Request, res: Response): Promise<void> => {
    const input = req.body as ResetPasswordInput;
    await this.service.resetPassword(input, extractMetadata(req));
    clearRefreshTokenCookie(res);

    sendSuccess(res, null, 'Password has been reset successfully');
  };

  me = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw AppError.unauthorized('Authentication required');
    }

    const user = await this.service.getCurrentUser(req.user.sub);
    sendSuccess(res, user, 'Current user profile retrieved');
  };
}

export const authController = new AuthController();
