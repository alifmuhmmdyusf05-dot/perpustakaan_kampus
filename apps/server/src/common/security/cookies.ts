import type { CookieOptions, Response } from 'express';
import type { AppConfig } from '../../config/env.js';

// ponytail: CSRF strategy (double-submit / SameSite) belum diputuskan -> OD-07. SameSite dari config (default lax).
export function refreshCookieOptions(config: AppConfig): CookieOptions {
  return {
    httpOnly: true,
    secure: config.auth.cookieSecure || config.nodeEnv === 'production',
    sameSite: config.auth.cookieSameSite,
    path: '/',
    maxAge: config.auth.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
  };
}

export function setRefreshCookie(res: Response, config: AppConfig, token: string): void {
  res.cookie(config.auth.cookieName, token, refreshCookieOptions(config));
}

export function clearRefreshCookie(res: Response, config: AppConfig): void {
  const options = refreshCookieOptions(config);
  delete options.maxAge;
  res.clearCookie(config.auth.cookieName, options);
}
