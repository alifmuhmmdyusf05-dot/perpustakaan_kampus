import { parseEnv } from '../config/env.js';

export const TEST_ENV: NodeJS.ProcessEnv = {
  NODE_ENV: 'test',
  PORT: '3000',
  APP_TIMEZONE: 'Asia/Jakarta',
  DATABASE_URL: 'mysql://user:pass@localhost:3306/perpustakaan_test',
  CORS_ORIGINS: 'http://localhost:5173',
  ACCESS_TOKEN_SECRET: 'test-secret-that-is-at-least-32-characters-long',
  SMTP_HOST: 'localhost',
  SMTP_PORT: '1025',
  MAIL_FROM: 'Perpustakaan Kampus <no-reply@kampus.ac.id>',
  LOG_LEVEL: 'silent',
};

export const testConfig = parseEnv(TEST_ENV);
