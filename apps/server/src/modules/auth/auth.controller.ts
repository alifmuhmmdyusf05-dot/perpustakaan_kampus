import type { Request, Response } from 'express';
import { sendData, sendNoContent } from '../../common/http/response.js';
import { setRefreshCookie, clearRefreshCookie } from '../../common/security/cookies.js';
import type { AppConfig } from '../../config/env.js';
import type { AuthService } from './auth.service.js';
import type {
  ChangePasswordBody,
  ForgotPasswordBody,
  LoginBody,
  RegisterBody,
  ResetPasswordBody,
  VerifyEmailBody,
} from './auth.schema.js';

export function createAuthController(config: AppConfig, service: AuthService) {
  const refreshTokenOf = (req: Request): string | undefined =>
    (req.cookies as Record<string, string | undefined> | undefined)?.[config.auth.cookieName];

  return {
    async register(req: Request, res: Response): Promise<void> {
      const data = await service.register(req.valid?.body as RegisterBody);
      sendData(res, data, {}, 201);
    },

    async verifyEmail(req: Request, res: Response): Promise<void> {
      const { token } = req.valid?.body as VerifyEmailBody;
      sendData(res, await service.verifyEmail(token));
    },

    async login(req: Request, res: Response): Promise<void> {
      const { email, password } = req.valid?.body as LoginBody;
      const session = await service.login(email, password);
      setRefreshCookie(res, config, session.refreshToken);
      sendData(res, {
        accessToken: session.accessToken,
        expiresIn: session.expiresIn,
        user: session.user,
        tokenType: 'Bearer',
      });
    },

    async refresh(req: Request, res: Response): Promise<void> {
      const token = refreshTokenOf(req);
      if (!token) {
        clearRefreshCookie(res, config);
        res.status(401).json({
          error: {
            code: 'UNAUTHENTICATED',
            message: 'Sesi tidak valid. Silakan masuk kembali.',
            requestId: String(res.locals.requestId ?? ''),
          },
        });
        return;
      }
      const session = await service.refresh(token);
      setRefreshCookie(res, config, session.refreshToken);
      sendData(res, {
        accessToken: session.accessToken,
        expiresIn: session.expiresIn,
        user: session.user,
        tokenType: 'Bearer',
      });
    },

    async logout(req: Request, res: Response): Promise<void> {
      await service.logout(refreshTokenOf(req));
      clearRefreshCookie(res, config);
      sendNoContent(res);
    },

    async forgotPassword(req: Request, res: Response): Promise<void> {
      const { email } = req.valid?.body as ForgotPasswordBody;
      sendData(res, await service.forgotPassword(email));
    },

    async resetPassword(req: Request, res: Response): Promise<void> {
      const { token, newPassword } = req.valid?.body as ResetPasswordBody;
      sendData(res, await service.resetPassword(token, newPassword));
    },

    async changePassword(req: Request, res: Response): Promise<void> {
      const { currentPassword, newPassword } = req.valid?.body as ChangePasswordBody;
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({
          error: {
            code: 'UNAUTHENTICATED',
            message: 'Sesi tidak valid. Silakan masuk kembali.',
            requestId: String(res.locals.requestId ?? ''),
          },
        });
        return;
      }
      sendData(
        res,
        await service.changePassword(userId, currentPassword, newPassword, refreshTokenOf(req)),
      );
    },
  };
}
