import { describe, expect, it } from 'vitest';
import { EnvValidationError, parseEnv } from '../config/env.js';
import { TEST_ENV } from './setup.js';

describe('env validation', () => {
  it('parses valid config with defaults', () => {
    const config = parseEnv(TEST_ENV);
    expect(config.timezone).toBe('Asia/Jakarta');
    expect(config.auth.accessTokenTtlSeconds).toBe(900);
    expect(config.auth.refreshTokenTtlDays).toBe(14);
    expect(config.corsOrigins).toEqual(['http://localhost:5173']);
  });

  it('fails when required config missing', () => {
    const rest = { ...TEST_ENV };
    delete rest.APP_TIMEZONE;
    expect(() => parseEnv(rest)).toThrow(EnvValidationError);
  });

  it('rejects invalid timezone', () => {
    expect(() => parseEnv({ ...TEST_ENV, APP_TIMEZONE: 'Mars/Olympus' })).toThrow(
      EnvValidationError,
    );
  });

  it('rejects wildcard CORS origin', () => {
    expect(() => parseEnv({ ...TEST_ENV, CORS_ORIGINS: '*' })).toThrow(EnvValidationError);
  });

  it('requires secure cookie in production', () => {
    expect(() =>
      parseEnv({ ...TEST_ENV, NODE_ENV: 'production', COOKIE_SECURE: 'false' }),
    ).toThrow(EnvValidationError);
  });

  it('treats empty issuer/audience as unset', () => {
    const config = parseEnv({ ...TEST_ENV, ACCESS_TOKEN_ISSUER: '', ACCESS_TOKEN_AUDIENCE: '' });
    expect(config.auth.accessTokenIssuer).toBeNull();
    expect(config.auth.accessTokenAudience).toBeNull();
  });

  it('rejects short access token secret', () => {
    expect(() => parseEnv({ ...TEST_ENV, ACCESS_TOKEN_SECRET: 'short' })).toThrow(
      EnvValidationError,
    );
  });

  it('treats empty SEED_ADMIN_EMAIL/PASSWORD as unset (.env.example default)', () => {
    const config = parseEnv({ ...TEST_ENV, SEED_ADMIN_EMAIL: '', SEED_ADMIN_PASSWORD: '' });
    expect(config.seedAdmin).toBeNull();
  });

  it('still rejects half-filled or invalid SEED_ADMIN_*', () => {
    expect(() => parseEnv({ ...TEST_ENV, SEED_ADMIN_EMAIL: 'a@b.ac.id', SEED_ADMIN_PASSWORD: '' })).toThrow(
      EnvValidationError,
    );
    expect(() => parseEnv({ ...TEST_ENV, SEED_ADMIN_EMAIL: 'bukan-email', SEED_ADMIN_PASSWORD: 'Password-Kuat-2026' })).toThrow(
      EnvValidationError,
    );
    expect(() => parseEnv({ ...TEST_ENV, SEED_ADMIN_EMAIL: 'a@b.ac.id', SEED_ADMIN_PASSWORD: 'pendek' })).toThrow(
      EnvValidationError,
    );
  });
});
