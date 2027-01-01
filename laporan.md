# Laporan — Task 16: Testing, Quality Gates & Release

Tanggal: 1 Januari 2027
Repo: `perpustakaan-kampus-spec` (monorepo pnpm; server = `apps/server`)
Acuan: `task-server/16_TESTING_AND_RELEASE.md`

## 1. Ringkasan hasil

| Gate | Perintah | Hasil |
|---|---|---|
| Lint | `pnpm --filter @perpustakaan/server lint` | LULUS (0 error) |
| Typecheck | `pnpm --filter @perpustakaan/server typecheck` | LULUS |
| Unit test | `pnpm --filter @perpustakaan/server test` | **21 file / 195 test LULUS** |
| Validasi schema Prisma | `pnpm --filter @perpustakaan/server prisma:validate` | LULUS |
| Migrasi MySQL test DB | `pnpm --filter @perpustakaan/server prisma:migrate:deploy` | LULUS |
| Migrasi dari DB kosong | `pnpm --filter @perpustakaan/server prisma:migrate:fresh` | LULUS (`20261231070608_init` applied) |
| Integration test | `pnpm --filter @perpustakaan/server test:integration` | **9 file / 41 test LULUS** (3x run berturut-turut hijau) |
| Concurrency test | `pnpm --filter @perpustakaan/server test:concurrency` | **5 test LULUS** |
| Build | `pnpm --filter @perpustakaan/server build` | LULUS |

Tidak ada test yang di-skip dan tidak ada asersi yang dilemahkan.

## 2. File yang ditambah/diubah

### Kode produksi
- `apps/server/src/routes.ts` — `/health` kini mengembalikan `status`, `buildVersion` (dari `package.json`), `migrationLevel` (`MIGRATION_LEVEL`), `timezone` (`APP_TIMEZONE`); export `BUILD_VERSION`.
- `apps/server/src/server.ts` — log startup mencatat `buildVersion`, `migrationLevel`, `timezone`, `health` tanpa secret.
- `apps/server/src/modules/loans/loans.prisma-store.ts` — **perbaikan bug**: `reconcileOverdue` sekarang memakai guard `status: 'BORROWED'` pada `updateMany` dan hanya menulis audit untuk baris yang benar-benar berubah. Sebelumnya loan yang baru saja `RETURNED` di transaksi lain bisa tertimpa menjadi `OVERDUE` (data corruption race).
- `apps/server/vitest.integration.config.ts` — `fileParallelism: false` + `sequence: { concurrent: false }` (satu MySQL test DB dipakai bersama, file integration dijalankan serial).
- `apps/server/package.json` — script baru: `test:concurrency`, `prisma:validate`, `prisma:migrate:fresh`, `smoke`.

### Test baru
| File | Layer | Isi |
|---|---|---|
| `src/tests/domain-rules.test.ts` | Unit | Normalisasi email/HP, password policy 12–200 + argon2, sha256 token hash, JWT issue/verify + expiry 900s, boundary midnight UTC vs `Asia/Jakarta`, pergantian bulan/tahun |
| `src/tests/loan-rules.test.ts` | Unit | `dueDate` 1 Jan→15 Jan, lateDays 0/1, effective OVERDUE, dosen tanpa dueDate/never overdue, tabel damage rate lengkap, ROUND_HALF_UP, LOST+REPLACEMENT = 0, dispensasi hanya denda kerusakan |
| `src/tests/api-contract.test.ts` | Unit/kontrak | Envelope success + `requestId`, envelope paginated, envelope error (`code`/`details`/`requestId`), Decimal sebagai string, mapping 400/401/403/404/409/422/429/500, allowlist query parser |
| `src/tests/integration/auth.integration.test.ts` | Integration | register→verify→ACTIVE, login→rotasi refresh→token lama ditolak→logout, forgot-password generik, reset password one-time + semua sesi dicabut |
| `src/tests/integration/concurrency.test.ts` | Concurrency | 2 checkout bersamaan pada copy sama → 201+409 `BOOK_COPY_UNAVAILABLE`; Idempotency-Key checkout bersamaan → 1 eksekusi; 2 return bersamaan → 200+409 `LOAN_ALREADY_RETURNED`; Idempotency-Key return bersamaan → 1 denda; ISBN & inventoryCode duplikat bersamaan → 201+409 |
| `src/tests/integration/admin.integration.test.ts` | Integration | status anggota + pencabutan sesi + audit, reset password admin + audit, KPI dashboard + bucket tanggal, visit dedupe harian + hitung dashboard, penolakan field PII/fingerprint |
| `src/tests/integration/returns.integration.test.ts` | Integration | dueDate/lateDays mahasiswa, dosen tanpa denda keterlambatan, LOST+FINE vs LOST+REPLACEMENT, validasi nominal dispensasi + audit, idempotency replay/konflik |

Test unit & integration baseline (172 + 25 test) tetap dipertahankan dan lulus.

### CI / release
- `.github/workflows/ci.yml` — quality gate 10 langkah: install lockfile → lint → typecheck → unit → `prisma validate` → `migrate deploy` → `migrate fresh` → integration → concurrency → build → smoke staging (`STAGING_API_URL`).
- `apps/server/src/scripts/smoke.ts` — smoke test `/health`, `/public/categories`, `/public/books?limit=1` dan validasi `requestId`.
- `apps/server/src/scripts/migrate-fresh.ts` — drop/create DB baru, `prisma migrate deploy`, lalu drop (verifikasi migrasi dari DB kosong).
- `apps/server/README.md` — tabel script + bagian "CI & release".

## 3. Pemetaan ke acceptance criteria

| Kriteria | Status |
|---|---|
| Semua test domain kritis lulus | LULUS (unit 195 + integration 41 + concurrency 5) |
| Semua route utama punya integration test | LULUS untuk auth, members, catalog, books/copies, categories, loans, dashboard, analytics |
| Concurrency checkout/return/idempotency aman di MySQL | LULUS (5 test, termasuk kasus kritis) |
| Migrasi bersih dari DB kosong | LULUS (`prisma:migrate:fresh`) |
| Lint, typecheck, unit/integration, validasi migrasi, build lulus di CI | LULUS lokal; pipeline siap di `.github/workflows/ci.yml` |
| Tidak ada open decision dengan asumsi tersembunyi | Dicatat di bagian 4 |

## 4. Catatan & batasan (tidak disembunyikan)

- **Playwright/UI**: `apps/client` kosong (0 file), jadi E2E UI tidak dibuat. Server menyediakan API-ready tests sesuai bunyi spec.
- **Worker multi-instance**: lock scheduler saat ini in-process (`src/jobs/scheduler.ts`, OD-27). Deployment production wajib menjalankan **satu** replika worker sampai lock berbasis DB ditetapkan — dicatat di kode dan README.
- **Aturan operasional** (backup terenkripsi, secret manager, pemisahan environment) adalah kebijakan deployment, tidak bisa diuji di repo; dokumentasi ada di README bagian "CI & release".
- **Open decision** yang sudah diimplementasikan sebagai keputusan awal (OD-04, OD-05, OD-06, OD-08, OD-10, OD-13, OD-14, OD-17, OD-18, OD-20, OD-21, OD-23, OD-24, OD-27, OD-30, OD-33) tetap tercatat di `task-server/17_OPEN_DECISIONS.md` dan README modul; tidak ada asumsi baru yang ditambahkan oleh task ini selain guard status pada `reconcileOverdue` (perbaikan bug, bukan keputusan bisnis).
- **Bug yang ditemukan & diperbaiki**: `reconcileOverdue` tanpa guard status dapat menimpa loan `RETURNED` menjadi `OVERDUE` ketika ada query lain berjalan bersamaan (terlihat sebagai flaky test integration). Sudah diperbaiki di store dan diverifikasi dengan 3x run penuh.

## 5. Cara menjalankan ulang

```bash
pnpm install --frozen-lockfile
pnpm --filter @perpustakaan/server lint
pnpm --filter @perpustakaan/server typecheck
pnpm --filter @perpustakaan/server test
pnpm --filter @perpustakaan/server prisma:validate
TEST_DATABASE_URL=mysql://root:@127.0.0.1:3306/perpustakaan_kampus_test pnpm --filter @perpustakaan/server prisma:migrate:deploy
pnpm --filter @perpustakaan/server test:integration
pnpm --filter @perpustakaan/server test:concurrency
pnpm --filter @perpustakaan/server build
SMOKE_API_URL=https://<staging>/api/v1 pnpm --filter @perpustakaan/server smoke
```

