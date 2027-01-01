import { describe, expect, it } from 'vitest';
import { signAccessToken, verifyAccessToken } from '../common/security/access-token.js';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  hashPassword,
  passwordSchema,
  verifyPassword,
} from '../common/security/password.js';
import { generateOpaqueToken, hashToken } from '../common/security/random-token.js';
import { normalizeEmail, normalizePhone } from '../common/utils/normalize.js';
import { addCalendarDays, diffCalendarDays, localDateInTimezone } from '../common/utils/date.js';

const tokenConfig = { secret: 'unit-test-secret-at-least-32-characters-long', ttlSeconds: 900 };

describe('normalization', () => {
  it('normalizes email: trim + lowercase', () => {
    expect(normalizeEmail('  Nama@Kampus.AC.ID ')).toBe('nama@kampus.ac.id');
    expect(normalizeEmail('A@B.CO')).toBe('a@b.co');
  });

  it('normalizes Indonesian phone formats to E.164', () => {
    expect(normalizePhone('0812-3456-7890')).toBe('+6281234567890');
    expect(normalizePhone('+62 812 3456 7890')).toBe('+6281234567890');
    expect(normalizePhone('6281234567890')).toBe('+6281234567890');
    expect(normalizePhone('(0812) 3456.7890')).toBe('+6281234567890');
    expect(normalizePhone('abc')).toBeNull();
    expect(normalizePhone('+1 555 0100')).toBeNull();
  });
});

describe('password policy & token hash', () => {
  it('enforces length-only policy 12..200', () => {
    expect(PASSWORD_MIN_LENGTH).toBe(12);
    expect(PASSWORD_MAX_LENGTH).toBe(200);
    expect(passwordSchema.safeParse('a'.repeat(11)).success).toBe(false);
    expect(passwordSchema.safeParse('a'.repeat(12)).success).toBe(true);
    expect(passwordSchema.safeParse('a'.repeat(201)).success).toBe(false);
  });

  it('hashes passwords with argon2 and verifies', async () => {
    const hash = await hashPassword('Passphrase-Yang-Kuat-2026!');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(hash).not.toContain('Passphrase');
    expect(await verifyPassword(hash, 'Passphrase-Yang-Kuat-2026!')).toBe(true);
    expect(await verifyPassword(hash, 'wrong-password-2026')).toBe(false);
  });

  it('hashes opaque tokens with sha256 hex (never stores raw token)', () => {
    const token = generateOpaqueToken();
    expect(token.length).toBeGreaterThanOrEqual(43);
    const hash = hashToken(token);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).not.toContain(token);
    expect(hashToken(token)).toBe(hash);
  });
});

describe('access token JWT', () => {
  it('issues and verifies token with claims and 15-minute expiry', async () => {
    const before = Math.floor(Date.now() / 1000);
    const token = await signAccessToken(tokenConfig, {
      sub: 'usr_1',
      role: 'MAHASISWA',
      accountStatus: 'ACTIVE',
    });
    const claims = await verifyAccessToken(tokenConfig, token);
    expect(claims).toEqual({ sub: 'usr_1', role: 'MAHASISWA', accountStatus: 'ACTIVE' });
    const payload = JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString()) as {
      exp: number;
      iat: number;
    };
    expect(payload.exp - payload.iat).toBe(900);
    expect(payload.iat).toBeGreaterThanOrEqual(before);
  });

  it('rejects expired token and wrong secret', async () => {
    const expired = await signAccessToken(
      { secret: tokenConfig.secret, ttlSeconds: -10 },
      { sub: 'usr_1', role: 'MAHASISWA', accountStatus: 'ACTIVE' },
    );
    await expect(verifyAccessToken(tokenConfig, expired)).rejects.toThrow();
    const valid = await signAccessToken(tokenConfig, {
      sub: 'usr_1',
      role: 'ADMIN',
      accountStatus: 'ACTIVE',
    });
    await expect(
      verifyAccessToken(
        { secret: 'another-secret-at-least-32-characters-long', ttlSeconds: 900 },
        valid,
      ),
    ).rejects.toThrow();
  });
});

describe('calendar date computation in APP_TIMEZONE', () => {
  it('handles midnight UTC vs campus local date (Asia/Jakarta)', () => {
    expect(localDateInTimezone(new Date('2026-12-31T17:00:00.000Z'), 'Asia/Jakarta')).toBe('2027-01-01');
    expect(localDateInTimezone(new Date('2026-12-31T16:59:59.999Z'), 'Asia/Jakarta')).toBe('2026-12-31');
    expect(localDateInTimezone(new Date('2026-12-31T23:59:59.999Z'), 'Asia/Jakarta')).toBe('2027-01-01');
  });

  it('handles month/year boundaries', () => {
    expect(addCalendarDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addCalendarDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(diffCalendarDays('2026-01-15', '2026-02-01')).toBe(17);
  });
});
