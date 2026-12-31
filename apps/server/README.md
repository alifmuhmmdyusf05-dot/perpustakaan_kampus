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

## Master data fakultas/prodi

- `GET /api/v1/public/faculties`: hanya `Faculty.isActive=true`, urutan deterministik `name asc`, lalu `code asc`.
- `GET /api/v1/public/study-programs?facultyId=`: `facultyId` wajib (400 `VALIDATION_ERROR` bila kosong/tidak ada); fakultas tidak dikenal/nonaktif → 404 `NOT_FOUND`; hanya prodi `isActive=true` milik fakultas tersebut, urutan `name asc`, lalu `code asc`.
- Tidak ada CRUD admin untuk master data pada MVP.

## Profil (`/me`)

- `GET /api/v1/me` dan `PATCH /api/v1/me` memakai identitas `request.user.id` dari access token aktif; tidak ada target `userId`.
- `PATCH /api/v1/me` hanya menerima `phone` (nullable, dinormalisasi ke `+62...`); field lain (role, accountStatus, email, faculty, prodi, cohortYear, dll.) ditolak 400 `VALIDATION_ERROR`.
- Output: `studentNumber`/`cohortYear` hanya untuk `MAHASISWA`, `employeeNumber` hanya untuk `DOSEN`; `passwordHash`, token, session tidak pernah dikembalikan.
