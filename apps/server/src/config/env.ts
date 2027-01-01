import { z } from 'zod';

const booleanString = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

const timezoneString = z.string().refine(
  (value) => {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: value });
      return true;
    } catch {
      return false;
    }
  },
  { message: 'APP_TIMEZONE harus berupa IANA timezone yang valid.' },
);

const originList = z
  .string()
  .transform((value) =>
    value
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0),
  )
  .refine((origins) => origins.length > 0, {
    message: 'CORS_ORIGINS wajib berisi minimal satu origin.',
  })
  .refine(
    (origins) =>
      origins.every((origin) => {
        if (origin === '*') return false;
        try {
          const url = new URL(origin);
          return url.origin === origin && (url.protocol === 'http:' || url.protocol === 'https:');
        } catch {
          return false;
        }
      }),
    { message: 'CORS_ORIGINS harus berisi origin http(s) valid tanpa wildcard.' },
  );

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    APP_TIMEZONE: timezoneString,
    DATABASE_URL: z.string().refine((value) => /^(mysql|mariadb):\/\//.test(value), {
      message: 'DATABASE_URL harus memakai skema mysql:// atau mariadb://.',
    }),
    CORS_ORIGINS: originList,
    ACCESS_TOKEN_SECRET: z.string().min(32, 'ACCESS_TOKEN_SECRET minimal 32 karakter.'),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
    ACCESS_TOKEN_ISSUER: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(1).optional(),
    ),
    ACCESS_TOKEN_AUDIENCE: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(1).optional(),
    ),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(14),
    PASSWORD_RESET_TOKEN_TTL_MINUTES: z.coerce.number().int().min(1).max(1440).default(30),
    EMAIL_VERIFICATION_TOKEN_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(24),
    APP_BASE_URL: z.string().url().default('http://localhost:5173'),
    COOKIE_NAME: z.string().min(1).default('perpus_refresh'),
    COOKIE_SECURE: booleanString.default(false),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    SMTP_HOST: z.string().min(1),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535),
    SMTP_USER: z.string().default(''),
    SMTP_PASSWORD: z.string().default(''),
    MAIL_FROM: z.string().min(3),
    RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().min(1).max(3600).default(60),
    RATE_LIMIT_PUBLIC_MAX: z.coerce.number().int().min(1).default(120),
    RATE_LIMIT_AUTH_MAX: z.coerce.number().int().min(1).default(10),
    COVER_URL_ALLOWED_HOSTS: z
      .string()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((item) => item.trim().toLowerCase())
          .filter((item) => item.length > 0),
      ),
    // Retention raw VisitEvent (bulan kalender); >13 bulan dihapus job retention.
    VISITOR_RETENTION_MONTHS: z.coerce.number().int().min(1).max(120).default(13),
    // Secret HMAC untuk hash visitorSessionId; wajib di production, fallback ke ACCESS_TOKEN_SECRET di dev/test.
    ANALYTICS_HMAC_SECRET: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(32, 'ANALYTICS_HMAC_SECRET minimal 32 karakter.').optional(),
    ),
    // .env.example menulis SEED_ADMIN_EMAIL= / SEED_ADMIN_PASSWORD= (string kosong); treat as unset.
    SEED_ADMIN_EMAIL: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().email().optional(),
    ),
    SEED_ADMIN_PASSWORD: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(12).optional(),
    ),
    // T15.8: worker job eksplisit (bukan dari import app.ts). Interval default operasional awal.
    JOB_ENABLED: booleanString.default(false),
    JOB_INTERVAL_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
    JOB_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(3),
    // OD-18: admin dengan kewenangan khusus untuk POST /admin/loans/:loanId/correction (allowlist ID).
    CORRECTION_ADMIN_IDS: z
      .string()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((item) => item.trim())
          .filter((item) => item.length > 0),
      ),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).default('info'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && !env.COOKIE_SECURE) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE wajib true pada production.',
      });
    }
    if (env.COOKIE_SAME_SITE === 'none' && !env.COOKIE_SECURE) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SAME_SITE'],
        message: 'COOKIE_SAME_SITE=none membutuhkan COOKIE_SECURE=true.',
      });
    }
    if (env.NODE_ENV === 'production' && !env.ANALYTICS_HMAC_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['ANALYTICS_HMAC_SECRET'],
        message: 'ANALYTICS_HMAC_SECRET wajib diisi pada production.',
      });
    }
    const hasEmail = Boolean(env.SEED_ADMIN_EMAIL);
    const hasPassword = Boolean(env.SEED_ADMIN_PASSWORD);
    if (hasEmail !== hasPassword) {
      ctx.addIssue({
        code: 'custom',
        path: ['SEED_ADMIN_EMAIL'],
        message: 'SEED_ADMIN_EMAIL dan SEED_ADMIN_PASSWORD harus diisi bersamaan.',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export interface AppConfig {
  nodeEnv: Env['NODE_ENV'];
  port: number;
  timezone: string;
  databaseUrl: string;
  corsOrigins: string[];
  auth: {
    accessTokenSecret: string;
    accessTokenTtlSeconds: number;
    accessTokenIssuer: string | null;
    accessTokenAudience: string | null;
    refreshTokenTtlDays: number;
    passwordResetTokenTtlMinutes: number;
    emailVerificationTokenTtlHours: number;
    cookieName: string;
    cookieSecure: boolean;
    cookieSameSite: 'lax' | 'strict' | 'none';
  };
  appBaseUrl: string;
  smtp: {
    host: string;
    port: number;
    user: string;
    password: string;
    from: string;
  };
  rateLimit: {
    windowSeconds: number;
    publicMax: number;
    authMax: number;
  };
  seedAdmin: { email: string; password: string } | null;
  correctionAdminIds: string[];
  visitorRetentionMonths: number;
  analyticsHmacSecret: string;
  jobs: {
    enabled: boolean;
    intervalMinutes: number;
    maxAttempts: number;
  };
  coverUrlAllowedHosts: string[];
  logLevel: Env['LOG_LEVEL'];
}

export class EnvValidationError extends Error {
  constructor(readonly issues: string[]) {
    super(`Konfigurasi environment tidak valid: ${issues.join('; ')}`);
    this.name = 'EnvValidationError';
  }
}

export function parseEnv(raw: NodeJS.ProcessEnv): AppConfig {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues.map((issue) => {
      const field = issue.path.join('.') || 'env';
      return `${field}: ${issue.message}`;
    });
    throw new EnvValidationError(issues);
  }
  const env = result.data;
  return {
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    timezone: env.APP_TIMEZONE,
    databaseUrl: env.DATABASE_URL,
    corsOrigins: env.CORS_ORIGINS,
    auth: {
      accessTokenSecret: env.ACCESS_TOKEN_SECRET,
      accessTokenTtlSeconds: env.ACCESS_TOKEN_TTL_SECONDS,
      accessTokenIssuer: env.ACCESS_TOKEN_ISSUER ?? null,
      accessTokenAudience: env.ACCESS_TOKEN_AUDIENCE ?? null,
      refreshTokenTtlDays: env.REFRESH_TOKEN_TTL_DAYS,
      passwordResetTokenTtlMinutes: env.PASSWORD_RESET_TOKEN_TTL_MINUTES,
      emailVerificationTokenTtlHours: env.EMAIL_VERIFICATION_TOKEN_TTL_HOURS,
      cookieName: env.COOKIE_NAME,
      cookieSecure: env.COOKIE_SECURE,
      cookieSameSite: env.COOKIE_SAME_SITE,
    },
    appBaseUrl: env.APP_BASE_URL,
    smtp: {
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      user: env.SMTP_USER,
      password: env.SMTP_PASSWORD,
      from: env.MAIL_FROM,
    },
    rateLimit: {
      windowSeconds: env.RATE_LIMIT_WINDOW_SECONDS,
      publicMax: env.RATE_LIMIT_PUBLIC_MAX,
      authMax: env.RATE_LIMIT_AUTH_MAX,
    },
    seedAdmin:
      env.SEED_ADMIN_EMAIL && env.SEED_ADMIN_PASSWORD
        ? { email: env.SEED_ADMIN_EMAIL, password: env.SEED_ADMIN_PASSWORD }
        : null,
    coverUrlAllowedHosts: env.COVER_URL_ALLOWED_HOSTS,
    correctionAdminIds: env.CORRECTION_ADMIN_IDS,
    visitorRetentionMonths: env.VISITOR_RETENTION_MONTHS,
    analyticsHmacSecret: env.ANALYTICS_HMAC_SECRET ?? env.ACCESS_TOKEN_SECRET,
    jobs: {
      enabled: env.JOB_ENABLED,
      intervalMinutes: env.JOB_INTERVAL_MINUTES,
      maxAttempts: env.JOB_MAX_ATTEMPTS,
    },
    logLevel: env.LOG_LEVEL,
  };
}

export function loadConfig(raw: NodeJS.ProcessEnv = process.env): AppConfig {
  return parseEnv(raw);
}
