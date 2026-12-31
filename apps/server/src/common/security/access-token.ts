import { SignJWT, jwtVerify } from 'jose';
import type { AccountStatus, UserRole } from '../../infrastructure/database/generated/enums.js';

export const USER_ROLES = ['MAHASISWA', 'DOSEN', 'ADMIN'] as const;
export const ACCOUNT_STATUSES = ['PENDING', 'ACTIVE', 'SUSPENDED', 'DISABLED'] as const;

export interface AccessTokenConfig {
  secret: string;
  ttlSeconds: number;
  issuer?: string;
  audience?: string;
}

export interface AccessTokenClaims {
  sub: string;
  role: UserRole;
  accountStatus: AccountStatus;
}

const TOKEN_TYPE = 'access';
const encoder = new TextEncoder();
const keyOf = (secret: string): Uint8Array => encoder.encode(secret);

export async function signAccessToken(
  config: AccessTokenConfig,
  claims: AccessTokenClaims,
): Promise<string> {
  let jwt = new SignJWT({
    typ: TOKEN_TYPE,
    role: claims.role,
    accountStatus: claims.accountStatus,
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + config.ttlSeconds);
  if (config.issuer) jwt = jwt.setIssuer(config.issuer);
  if (config.audience) jwt = jwt.setAudience(config.audience);
  return jwt.sign(keyOf(config.secret));
}

export async function verifyAccessToken(
  config: AccessTokenConfig,
  token: string,
): Promise<AccessTokenClaims> {
  const { payload } = await jwtVerify(token, keyOf(config.secret), {
    algorithms: ['HS256'],
    ...(config.issuer ? { issuer: config.issuer } : {}),
    ...(config.audience ? { audience: config.audience } : {}),
  });
  const { typ, sub, role, accountStatus } = payload;
  if (
    typ !== TOKEN_TYPE ||
    typeof sub !== 'string' ||
    sub.length === 0 ||
    !USER_ROLES.includes(role as UserRole) ||
    !ACCOUNT_STATUSES.includes(accountStatus as AccountStatus)
  ) {
    throw new Error('Access token tidak valid.');
  }
  return { sub, role: role as UserRole, accountStatus: accountStatus as AccountStatus };
}
