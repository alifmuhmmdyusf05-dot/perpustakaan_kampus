// T15.4: hapus token password reset & email verification yang sudah dipakai/expired.
// Aman diulang; token yang masih valid (usedAt null & expiresAt > now) tidak disentuh.
import type { Database } from '../../infrastructure/database/client.js';

type TokenModel = {
  deleteMany(args: { where: Record<string, unknown> }): Promise<{ count: number }>;
};

export type TokenCleanupDb = {
  passwordResetToken: TokenModel;
  emailVerificationToken: TokenModel;
};

export async function purgeExpiredAuthTokens(
  db: TokenCleanupDb,
  now: Date,
): Promise<{ passwordReset: number; emailVerification: number }> {
  const where = {
    OR: [{ usedAt: { not: null } }, { expiresAt: { lt: now } }],
  };
  const [passwordReset, emailVerification] = await Promise.all([
    db.passwordResetToken.deleteMany({ where }),
    db.emailVerificationToken.deleteMany({ where }),
  ]);
  return { passwordReset: passwordReset.count, emailVerification: emailVerification.count };
}

export function createPrismaTokenCleanupDb(db: Database): TokenCleanupDb {
  return {
    passwordResetToken: db.passwordResetToken,
    emailVerificationToken: db.emailVerificationToken,
  };
}
