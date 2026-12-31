import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import argon2 from 'argon2';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../src/infrastructure/database/generated/client.js';

interface MasterData {
  faculties: { code: string; name: string; isActive?: boolean }[];
  studyPrograms: {
    facultyCode: string;
    code: string;
    name: string;
    degreeLevel?: string;
    isActive?: boolean;
  }[];
}

const rootEnv = resolve(import.meta.dirname, '../../.env');
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL wajib diisi untuk seed.');

const prisma = new PrismaClient({ adapter: new PrismaMariaDb(databaseUrl) });

function loadMasterData(): MasterData | null {
  const file = process.env.SEED_MASTER_DATA_FILE ?? resolve(import.meta.dirname, 'data/master-data.json');
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, 'utf8')) as MasterData;
}

async function seedMasterData(data: MasterData): Promise<void> {
  for (const faculty of data.faculties) {
    await prisma.faculty.upsert({
      where: { code: faculty.code },
      create: { id: `fac_${faculty.code}`, code: faculty.code, name: faculty.name, isActive: faculty.isActive ?? true },
      update: { name: faculty.name, isActive: faculty.isActive ?? true },
    });
  }
  for (const program of data.studyPrograms) {
    const faculty = await prisma.faculty.findUniqueOrThrow({ where: { code: program.facultyCode } });
    await prisma.studyProgram.upsert({
      where: { code: program.code },
      create: {
        id: `prog_${program.code}`,
        facultyId: faculty.id,
        code: program.code,
        name: program.name,
        degreeLevel: program.degreeLevel ?? null,
        isActive: program.isActive ?? true,
      },
      update: {
        facultyId: faculty.id,
        name: program.name,
        degreeLevel: program.degreeLevel ?? null,
        isActive: program.isActive ?? true,
      },
    });
  }
}

async function seedAdmin(): Promise<void> {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) return;
  if (password.length < 12) throw new Error('SEED_ADMIN_PASSWORD minimal 12 karakter.');

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return;

  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  await prisma.user.create({
    data: {
      id: `usr_${email}`,
      fullName: 'Administrator',
      email,
      passwordHash,
      role: 'ADMIN',
      accountStatus: 'ACTIVE',
      mustChangePassword: true,
    },
  });
}

async function main(): Promise<void> {
  const master = loadMasterData();
  if (master) {
    await seedMasterData(master);
  } else {
    console.warn('Master data fakultas/prodi tidak disediakan; seed master dilewati (OD-03).');
  }
  await seedAdmin();
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
