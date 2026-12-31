# 16 — Testing, Quality Gates & Release

## Goal

Memastikan aturan bisnis, keamanan, concurrency dan API teruji sebelum dianggap selesai.

## Test stack

- Vitest untuk unit/integration.
- Supertest untuk Express route.
- MySQL test database dengan Prisma migrations untuk integration test.
- Playwright end-to-end pada repository project bila UI tersedia; server agent minimal menyediakan API-ready tests.
- ESLint + Prettier + TypeScript typecheck.

## Test layers

### Unit tests

Wajib mencakup:
- Email/phone normalization.
- Password policy & token hash helper.
- JWT issue/verify expiration.
- Calendar date/dueDate computation in APP_TIMEZONE.
- Student lateDays/fine rules.
- Lecturer no-due-date/no-late-fine.
- Damage rate table: GOOD 0%; LIGHT_1 0%; LIGHT_2 0%; LIGHT_3 5%; MODERATE_1 10%; MODERATE_2 20%; SEVERE 50%; LOST 60% for FINE resolution.
- ROUND_HALF_UP decimal rounding.
- LOST+REPLACEMENT yields no 60% fine.
- Dispensation affects damage fine only.
- Query parser allowlists page/limit/sort/order/filter.
- Audit redaction.

### Integration tests

Wajib memakai MySQL test DB dan migration:
- Register -> verification token issuance -> verify -> ACTIVE.
- Login -> refresh rotation -> old token rejected -> logout.
- Forgot password generic response for existent and nonexistent emails.
- Reset password token one-time and sessions revoked.
- Member own loan access / cross-user access denied.
- Admin role guard on all admin paths.
- Public catalog search/filter/pagination.
- Admin create/edit/archive book/category/copy uniqueness.
- Member status changes and admin reset request audit.
- Checkout + copy state transaction.
- Return + copy state transaction + all fine calculations.
- Dispensation amount validation and audit.
- Dashboard KPI and date bucket aggregation.
- Visit event daily dedupe and dashboard count.
- Idempotency key replay and conflict.

### Concurrency tests

**Critical test:** dua checkout request concurrent untuk `BookCopy` yang sama. Expected: tepat satu success, satunya 409 `BOOK_COPY_UNAVAILABLE`; tidak ada dua loan aktif.

Wajib juga uji:
- dua return request concurrent untuk loan sama tidak menghasilkan double return/fine.
- same Idempotency-Key concurrent request tidak mengeksekusi dua kali.
- duplicate ISBN/barcode insert concurrent ditangani unique constraint.

### Timezone/date test cases

- Checkout 1 Jan -> due 15 Jan untuk mahasiswa.
- Return tepat pada dueDate -> lateDays 0.
- Return hari berikutnya -> lateDays 1.
- Loan belum kembali pada hari setelah dueDate -> effective OVERDUE.
- Dosen tidak memiliki dueDate dan tidak pernah overdue.
- Boundary midnight UTC versus campus local date.
- Pergantian bulan/tahun.

### API contract tests

- Success envelope and requestId.
- Paginated envelope values.
- Error envelope with error code/details/requestId.
- `Decimal` returned as string.
- Status code mapping 400/401/403/404/409/422/429/500.
- Query filters combine AND; q multi-field OR.

## Security testing

- No admin register route.
- Access token 15 minute expiry.
- Refresh token stored as hash, HttpOnly cookie, rotation.
- Reset/verification token stored as hash, one-time.
- Forgot password no account enumeration.
- No credential or token in log/error payload.
- All admin endpoints guarded server-side.
- Member cannot read other member loan detail.
- Analytics rejects PII/fingerprint fields or does not persist them.

## CI quality gate

Pipeline minimum:
1. Install lockfile-pinned dependencies.
2. Lint.
3. Typecheck.
4. Unit tests.
5. Validate Prisma schema.
6. Run migrations against MySQL test DB.
7. Integration tests.
8. Concurrency tests.
9. Build.
10. Run smoke test against deployed/staging API.

## Release/deployment rules

- Production migration memakai `prisma migrate deploy`.
- Jangan menjalankan `prisma db push` sebagai production migration strategy.
- Secrets hanya pada server environment/secret manager.
- CORS origin production eksplisit.
- DB backup terenkripsi dan hanya service account aplikasi memperoleh akses.
- Pisahkan dev/test/staging/production environment.
- Worker/scheduler deployment harus mencegah duplicate execution lintas instances.
- Catat build version, migration level, APP_TIMEZONE, health status pada operational logs tanpa secret.

## Final acceptance criteria

- Semua test domain kritis lulus.
- Semua route utama punya integration test.
- Concurrency checkout/return/idempotency terbukti aman di MySQL.
- Migration bersih dan dapat diterapkan dari database kosong.
- Lint, typecheck, unit/integration tests, migration validation, build lulus di CI.
- Tidak ada open decision yang diimplementasikan dengan asumsi tersembunyi.
