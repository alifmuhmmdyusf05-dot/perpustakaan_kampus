// Verifikasi migration bersih dari database kosong (dipakai CI/release check).
// Usage: MIGRATE_CHECK_URL=mysql://root:@127.0.0.1:3306 pnpm prisma:migrate:fresh
import { execFileSync } from 'node:child_process';
import mariadb from 'mariadb';

async function main(): Promise<void> {
  const base = process.env.MIGRATE_CHECK_URL ?? 'mysql://root:@127.0.0.1:3306';
  const dbName = process.env.MIGRATE_CHECK_DB ?? 'perpustakaan_kampus_fresh';
  const url = new URL(base);
  const dbUrl = `${url.protocol}//${url.username}:${url.password}@${url.hostname}:${url.port || 3306}/${dbName}`;

  const conn = await mariadb.createConnection({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
  });
  await conn.query(`DROP DATABASE IF EXISTS \`${dbName}\``);
  await conn.query(`CREATE DATABASE \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.end();

  execFileSync(process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, DATABASE_URL: dbUrl },
  });
  console.log(`migrate deploy bersih: ${dbName}`);

  const cleanup = await mariadb.createConnection({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
  });
  if (process.env.MIGRATE_CHECK_KEEP !== 'true') {
    await cleanup.query(`DROP DATABASE IF EXISTS \`${dbName}\``);
  }
  await cleanup.end();
}

void main();

export {};
