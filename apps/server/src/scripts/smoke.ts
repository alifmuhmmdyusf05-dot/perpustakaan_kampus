// Smoke test terhadap API staging/production: health + public catalog.
// Usage: SMOKE_API_URL=https://api.staging.example/api/v1 pnpm smoke
const baseUrl = process.env.SMOKE_API_URL ?? process.env.STAGING_API_URL;

if (!baseUrl) {
  console.error('SMOKE_API_URL wajib diisi.');
  process.exit(2);
}

async function check(path: string): Promise<unknown> {
  const res = await fetch(`${baseUrl}${path}`, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`smoke ${path} -> HTTP ${res.status}`);
  const body = (await res.json()) as { data?: unknown; meta?: { requestId?: string } };
  if (!body.meta?.requestId) throw new Error(`smoke ${path}: requestId hilang`);
  console.log(`ok ${path} (requestId=${body.meta.requestId})`);
  return body.data;
}

async function main(): Promise<void> {
  const health = (await check('/health')) as { status?: string };
  if (health.status !== 'ok') throw new Error(`health tidak ok: ${JSON.stringify(health)}`);
  await check('/public/categories');
  await check('/public/books?limit=1');
  console.log('smoke lulus');
}

void main();

export {};
