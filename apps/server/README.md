# Server

Express 5 + TypeScript API. Base path `/api/v1`.

## Scripts

| Script | Fungsi |
|---|---|
| `pnpm dev` | Jalankan server dengan watch mode (memuat `../../.env` bila ada). |
| `pnpm build` | Compile TypeScript ke `dist/`. |
| `pnpm start` | Jalankan hasil build. |
| `pnpm lint` | ESLint. |
| `pnpm typecheck` | `tsc --noEmit`. |
| `pnpm test` | Unit test (Vitest). |
| `pnpm test:integration` | Integration test (Vitest, folder `src/tests/integration`). |

## Environment

Schema ada di `src/config/env.ts`. Nama variabel mengikuti `.env.example` di root repo. Startup gagal dengan pesan aman bila variabel wajib tidak ada atau tidak valid.

Keputusan default: refresh session 14 hari (`REFRESH_TOKEN_TTL_DAYS`), access token 900 detik (`ACCESS_TOKEN_TTL_SECONDS`), rate limit publik 120/menit dan auth 10/menit.
