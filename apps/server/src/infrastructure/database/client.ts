import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from './generated/client.js';

export type Database = PrismaClient;

export function createPrismaClient(databaseUrl: string): PrismaClient {
  const adapter = new PrismaMariaDb(databaseUrl);
  return new PrismaClient({ adapter });
}

let shared: PrismaClient | null = null;

export function getPrismaClient(databaseUrl: string): PrismaClient {
  shared ??= createPrismaClient(databaseUrl);
  return shared;
}

export async function disconnectPrismaClient(): Promise<void> {
  if (!shared) return;
  await shared.$disconnect();
  shared = null;
}
