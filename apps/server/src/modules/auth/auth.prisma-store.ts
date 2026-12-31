import type { Database } from '../../infrastructure/database/client.js';
import { withTransaction } from '../../infrastructure/database/transaction.js';
import type { AuthStore } from './auth.repository.js';

const userSelect = {
  id: true,
  fullName: true,
  email: true,
  passwordHash: true,
  role: true,
  accountStatus: true,
  deletedAt: true,
} as const;

export function createPrismaAuthStore(db: Database): AuthStore {
  return {
    findUserByEmail(email) {
      return db.user.findFirst({ where: { email, deletedAt: null }, select: userSelect });
    },

    findUserById(id) {
      return db.user.findFirst({ where: { id, deletedAt: null }, select: userSelect });
    },

    async isFacultyActive(facultyId) {
      const faculty = await db.faculty.findFirst({
        where: { id: facultyId, isActive: true },
        select: { id: true },
      });
      return faculty !== null;
    },

    async isStudyProgramActive(studyProgramId, facultyId) {
      const program = await db.studyProgram.findFirst({
        where: { id: studyProgramId, facultyId, isActive: true },
        select: { id: true },
      });
      return program !== null;
    },

    async createPendingMember(data, userId, verification) {
      return withTransaction(db, async (tx) => {
        const user = await tx.user.create({
          data: {
            id: userId,
            fullName: data.fullName,
            email: data.email,
            passwordHash: data.passwordHash,
            phone: data.phone,
            role: data.role,
            accountStatus: 'PENDING',
            facultyId: data.facultyId,
            studyProgramId: data.studyProgramId,
            cohortYear: data.cohortYear,
            studentNumber: data.studentNumber,
            employeeNumber: data.employeeNumber,
          },
          select: { id: true },
        });
        await tx.emailVerificationToken.create({
          data: {
            id: verification.id,
            userId: user.id,
            tokenHash: verification.tokenHash,
            expiresAt: verification.expiresAt,
          },
        });
        return user.id;
      });
    },

    findVerificationToken(tokenHash) {
      return db.emailVerificationToken.findUnique({
        where: { tokenHash },
        select: { id: true, userId: true, tokenHash: true, expiresAt: true, usedAt: true },
      });
    },

    async activateAccount(tokenId, userId, now) {
      await withTransaction(db, async (tx) => {
        const used = await tx.emailVerificationToken.updateMany({
          where: { id: tokenId, usedAt: null },
          data: { usedAt: now },
        });
        if (used.count === 0) throw new Error('TOKEN_ALREADY_USED');
        await tx.user.update({
          where: { id: userId },
          data: { emailVerifiedAt: now, accountStatus: 'ACTIVE' },
        });
      });
    },

    async createSession(session) {
      await db.refreshSession.create({ data: session });
    },

    findSessionByHash(tokenHash) {
      return db.refreshSession.findUnique({
        where: { tokenHash },
        select: { id: true, userId: true, tokenHash: true, expiresAt: true, revokedAt: true },
      });
    },

    async rotateSession(oldSessionId, next, now) {
      await withTransaction(db, async (tx) => {
        const revoked = await tx.refreshSession.updateMany({
          where: { id: oldSessionId, revokedAt: null },
          data: { revokedAt: now, lastUsedAt: now },
        });
        if (revoked.count === 0) throw new Error('SESSION_ALREADY_ROTATED');
        await tx.refreshSession.create({ data: { ...next, rotatedFromId: oldSessionId } });
      });
    },

    async revokeSession(sessionId, now) {
      await db.refreshSession.updateMany({
        where: { id: sessionId, revokedAt: null },
        data: { revokedAt: now },
      });
    },

    async revokeAllSessions(userId, now) {
      await db.refreshSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });
    },

    async revokeSessionsExcept(userId, keepSessionId, now) {
      await db.refreshSession.updateMany({
        where: {
          userId,
          revokedAt: null,
          ...(keepSessionId ? { id: { not: keepSessionId } } : {}),
        },
        data: { revokedAt: now },
      });
    },

    async createPasswordResetToken(userId, token) {
      await db.passwordResetToken.create({
        data: { id: token.id, userId, tokenHash: token.tokenHash, expiresAt: token.expiresAt },
      });
    },

    findPasswordResetToken(tokenHash) {
      return db.passwordResetToken.findUnique({
        where: { tokenHash },
        select: { id: true, userId: true, tokenHash: true, expiresAt: true, usedAt: true },
      });
    },

    async completePasswordReset(tokenId, userId, passwordHash, now) {
      await withTransaction(db, async (tx) => {
        const used = await tx.passwordResetToken.updateMany({
          where: { id: tokenId, usedAt: null },
          data: { usedAt: now },
        });
        if (used.count === 0) throw new Error('TOKEN_ALREADY_USED');
        await tx.user.update({ where: { id: userId }, data: { passwordHash } });
        await tx.refreshSession.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: now },
        });
      });
    },

    async updatePassword(userId, passwordHash) {
      await db.user.update({ where: { id: userId }, data: { passwordHash } });
    },

    async touchLogin(userId, now) {
      await db.user.update({ where: { id: userId }, data: { lastLoginAt: now } });
    },
  };
}
