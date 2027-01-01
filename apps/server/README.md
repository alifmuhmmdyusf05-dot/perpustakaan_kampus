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
| `pnpm test:concurrency` | Concurrency test checkout/return/idempotency/unique insert (MySQL). |
| `pnpm prisma:validate` | Validasi schema Prisma. |
| `pnpm prisma:migrate:deploy` | `prisma migrate deploy` (production migration). |
| `pnpm prisma:migrate:fresh` | Verifikasi migration bersih dari database kosong (`MIGRATE_CHECK_URL`). |
| `pnpm smoke` | Smoke test API staging/production (`SMOKE_API_URL`). |

Integration/concurrency test memakai `TEST_DATABASE_URL` (default `mysql://root:@127.0.0.1:3306/perpustakaan_kampus_test`).

## CI & release

`.github/workflows/ci.yml` menjalankan: install lockfile → lint → typecheck → unit → `prisma validate` → `migrate deploy` → `migrate fresh` → integration → concurrency → build → smoke staging (`STAGING_API_URL`).

Aturan release: production migration hanya `prisma migrate deploy`, **jangan `prisma db push`**. Secrets hanya di secret manager server. CORS production eksplisit (tanpa `*`). `/api/v1/health` + log startup mencatat `buildVersion`, `migrationLevel` (`MIGRATION_LEVEL`), `APP_TIMEZONE`, `health` tanpa secret.

## Environment

Schema ada di `src/config/env.ts`. Nama variabel mengikuti `.env.example` di root repo. Startup gagal dengan pesan aman bila variabel wajib tidak ada atau tidak valid.

Keputusan default: refresh session 14 hari (`REFRESH_TOKEN_TTL_DAYS`), access token 900 detik (`ACCESS_TOKEN_TTL_SECONDS`), rate limit publik 120/menit dan auth 10/menit.

## Pinjaman (`/me/loans`, `/admin/loans`)

Aturan domain (semua dihitung server; client tidak boleh mengirim `dueDate`, harga, role, atau denda):
- Mahasiswa: `dueDate = borrowedLocalDate + 14 hari kalender`; tanggal `dueDate` masih bebas denda; `OVERDUE` mulai tanggal lokal setelah `dueDate`; `lateDays = max(0, returnLocalDate - dueDate)`; `lateFineAmount = lateDays × Rp2.000`.
- Dosen: `dueDate = null`, tidak pernah `OVERDUE`, `lateFineAmount = 0`.
- `borrowedLocalDate`/`returnedLocalDate` memakai `APP_TIMEZONE`.
- Damage rate: `GOOD|LIGHT_1|LIGHT_2` 0%, `LIGHT_3` 5%, `MODERATE_1` 10%, `MODERATE_2` 20%, `SEVERE` 50%, `LOST` 60%. `damageFineBeforeDispensation = ROUND_HALF_UP(bookPriceAtCheckout × rate)` dari snapshot checkout (harga katalog saat ini diabaikan).
- Copy setelah return: `GOOD|LIGHT_1|LIGHT_2 → AVAILABLE`, `LIGHT_3|MODERATE_1|MODERATE_2|SEVERE → REPAIR`; admin boleh override `copyNextStatus` ke `AVAILABLE|REPAIR` (allowlist) untuk non-LOST. `LOST → LOST` selalu; `copyNextStatus` untuk `LOST` ditolak 422.
- `LOST + FINE` mengenakan 60%; `LOST + REPLACEMENT` → `damageFineAmount = 0` (tidak keduanya).
- Status efektif `OVERDUE` direkonsiliasi saat query (`reconcileOverdue`) dan tersimpan; `RETURNED` tidak pernah diubah kembali; dosen tidak pernah `OVERDUE`.

Endpoint:
- `GET /api/v1/me/loans` (member aktif): scope selalu `request.user.id`; query `status=BORROWED|OVERDUE|RETURNED` (status efektif), `from`/`to` (filter `borrowedLocalDate`, inklusif), `page`, `limit`, `sort=borrowedAt|returnedAt|dueDate`, `order`.
- `GET /api/v1/me/loans/:loanId`: ownership wajib; bukan milik sendiri → 404 `NOT_FOUND` (anti-enumeration).
- `GET /api/v1/admin/loans/today`: keputusan OD-21 (implementasi awal) = checkout dengan `borrowedLocalDate` hari ini menurut `APP_TIMEZONE`; response `data: items`, `meta: { date, totalItems }`.
- `POST /api/v1/admin/loans`: body `{ userId, copyId, notes? }`. Snapshot book/category/inventory/price/borrower/faculty/prodi/cohort/admin; `transactionCode = TRX-YYYYMMDD-<16 acak>`; lock `BookCopy` + cek status `AVAILABLE` + tidak ada loan aktif; `409 BOOK_COPY_UNAVAILABLE` bila sudah diambil; audit `LOAN_CHECKOUT`; semua dalam satu transaksi. Mendukung `Idempotency-Key` (scope `POST /admin/loans`, TTL 24 jam; key sama + payload beda → 409).
- `GET /api/v1/admin/loans`: filter `q` (OR: borrowerName/bookTitle/categoryName/adminName), `category` (nama atau ID snapshot kategori pertama), `bookName`, `borrowerName`, `adminName`, `cohortYear`, `facultyId`, `studyProgramId`, `borrowerRole`, `status`, `from`/`to` (`borrowedLocalDate`), `page`, `limit`, `sort=borrowedAt|returnedAt|dueDate|borrowedLocalDate`, `order`. Semua dari snapshot checkout.
- `GET /api/v1/admin/loans/:loanId`: detail transaksi.
- `POST /api/v1/admin/loans/:loanId/return`: lock `Loan` + `BookCopy`, tolak loan `RETURNED` → `409 LOAN_ALREADY_RETURNED`; hitung late/damage fine, update loan + copy status + audit `LOAN_RETURNED` dalam satu transaksi; `Idempotency-Key` (scope per loan). Response membawa `id, status, returnedAt, returnedLocalDate, condition, copyNextStatus, lostResolution, lateDays, lateFineAmount, damageRate, damageFineBeforeDispensation, damageFineAmount, totalFineAmount, dispensationStatus` (`APPROVED|REJECTED|null`).
- `POST /api/v1/admin/loans/:loanId/dispensation`: body `{ approved, reason (1-1000), waivedAmount? }`. Hanya loan `RETURNED` dengan kondisi `LIGHT_3|MODERATE_1|MODERATE_2|SEVERE|LOST(FINE)` dan `damageFineBeforeDispensation > 0` (selain itu 422 `INVALID_STATE`). `waivedAmount` default = denda efektif yang tersisa; `approved=true` → `APPROVED` dan `approvedAmount = waivedAmount`, `approved=false` → `REJECTED` dan `approvedAmount = 0`. `Dispensation` append-only (Loan 1:N); total approved dihitung ulang di dalam lock sehingga tidak double count; `damageFineAmount = max(0, damageFineBeforeDispensation - totalApproved)`; `lateFineAmount` tidak berubah; `totalFineAmount = lateFineAmount + damageFineAmount`. Approver = admin dari token (client tidak boleh kirim `approverId`). Audit `LOAN_DISPENSATION_APPROVED` / `LOAN_DISPENSATION_REJECTED` (before/after + reason) dalam transaksi yang sama.
- `POST /api/v1/admin/loans/:loanId/correction`: body `{ type: "LOST_REPLACEMENT_TO_FINE", reason (1-1000) }` (OD-18; hanya action yang sudah ditentukan, tidak ada edit generik). Wajib admin dalam allowlist `CORRECTION_ADMIN_IDS` (selain itu 403). Hanya loan `RETURNED` + `LOST` + `REPLACEMENT` yang sudah melewati 30 hari kalender sejak `returnedLocalDate` (422 bila belum). Server hitung `damageFineAmount`/`totalFineAmount` dari snapshot + dispensasi approved; audit `LOAN_CORRECTION_LOST_REPLACEMENT_TO_FINE`. Tidak ada auto-conversion. OD-17: field `replacementDueDate`/evidence belum ada di schema — migration ditunda sampai model disepakati.

## Admin kategori (`/admin/categories`)

Semua route: `requireAuth` + `requireActiveAccount` + `requireRole('ADMIN')`. Semua mutasi menulis `AuditLog` (actor, entity, before/after, `requestId`).

- `GET /api/v1/admin/categories`: mencakup kategori aktif dan nonaktif; query `q` (OR: name/slug/description), `isActive=true|false`, `sort` `name|slug|createdAt|updatedAt` (default `name`), `order` (default `asc`), `page`, `limit`. Item memuat `id, name, slug, description, isActive, createdAt, updatedAt, bookCount` (jumlah relasi BookCategory).
- `POST /api/v1/admin/categories`: `name` wajib (1..100), `slug` opsional (bila kosong dibentuk dari `name`, huruf kecil + tanda hubung tunggal, max 120), `description` nullable (max 500), `isActive` default `true`. Slug unik → 409 `CONFLICT`. BookCategory tidak tersentuh. Response 201, audit `CATEGORY_CREATED`.
- `PATCH /api/v1/admin/categories/:categoryId`: allowlist `name`, `slug`, `description`, `isActive` (unknown key 400). Rename tidak mengubah slug otomatis. Slug baru harus unik → 409. Relasi BookCategory tidak dihapus. Audit `CATEGORY_UPDATED` (before/after).
- `POST /api/v1/admin/categories/:categoryId/archive`: `isActive=false`, tanpa hard delete; kategori sudah nonaktif → 409 `CONFLICT`; unknown → 404. Relasi BookCategory dan snapshot `Loan.bookCategoryIdSnapshot`/`bookCategoryNameSnapshot` tidak berubah. Audit `CATEGORY_ARCHIVED`.
- Dampak publik: kategori nonaktif tidak muncul di `GET /public/categories` dan tidak muncul di `categories` item buku publik; buku tetap tampil di katalog publik (tidak ikut hilang).

## Admin buku & eksemplar (`/admin/books`, `/admin/copies`)

Semua route: `requireAuth` + `requireActiveAccount` + `requireRole('ADMIN')`. Semua mutasi menulis `AuditLog` (actor, entity, before/after, `requestId`).

- `GET /api/v1/admin/books`: termasuk buku aktif dan arsip; query `q` (OR: title/isbn/publisher), `categoryId`, `isActive=true|false`, `sort` `title|createdAt|updatedAt|publishedYear` (default `updatedAt`), `order`, `page`, `limit`. Item memuat `price` (string desimal), `isActive`, `archivedAt`, `categories[{id,name,isActive}]`, `copyCounts { total, AVAILABLE, BORROWED, REPAIR, LOST, ARCHIVED }`, `borrowCount` (lifetime Loan per `bookIdSnapshot`).
- `POST /api/v1/admin/books`: `title` wajib, `authors` array string nonblank, `isbn` nullable dinormalisasi (10/13 digit, unik → 409), `price` string DECIMAL(12,2) non-negatif, `coverUrl` https + host allowlist config, `categoryIds` harus kategori valid & aktif (400 bila tidak). Book + BookCategory + audit `BOOK_CREATED` dalam satu transaksi. Response 201.
- `GET /api/v1/admin/books/:bookId`: metadata + ringkasan copies; tidak ada data pinjaman pribadi.
- `PATCH /api/v1/admin/books/:bookId`: allowlist field (unknown key ditolak 400). Update relasi kategori atomik (deleteMany `notIn` + createMany `skipDuplicates`). Perubahan harga tidak menyentuh `Loan.bookPriceAtCheckout` lama.
- `POST /api/v1/admin/books/:bookId/archive`: `isActive=false`, `archivedAt=now`, audit `BOOK_ARCHIVED`. Keputusan OD-20: ditolak 422 `INVALID_STATE` bila masih ada eksemplar `BORROWED`; buku sudah arsip → 409. Tidak pernah hard-delete; Loan/BookCopy aktif tidak disentuh.
- `GET /api/v1/admin/books/:bookId/copies`: semua eksemplar (semua status) urut `inventoryCode asc`, lalu `id asc`; memuat `inventoryCode`, `acquiredAt`, `conditionNote`, `archivedAt`, `hasActiveLoan`; tanpa PII peminjam.
- `POST /api/v1/admin/books/:bookId/copies`: body `{ inventoryCode, conditionNote?, acquiredAt? (YYYY-MM-DD) }`; buku harus aktif/non-arsip (422), `inventoryCode` unik (409), status default `AVAILABLE`, audit `BOOK_COPY_CREATED`, response 201.
- `PATCH /api/v1/admin/copies/:copyId`: hanya `inventoryCode`, `status`, `conditionNote`; `inventoryCode` tetap unik (409); audit `BOOK_COPY_UPDATED`. Matriks transisi (OD-20, keputusan implementasi awal, status sama selalu boleh): `AVAILABLE → REPAIR|LOST|ARCHIVED`, `REPAIR → AVAILABLE|LOST|ARCHIVED`, `LOST → ARCHIVED`, `ARCHIVED → (none)`, `BORROWED → (none)`. Eksemplar dengan loan aktif (`BORROWED`/`OVERDUE`) tidak dapat diubah statusnya di endpoint ini; checkout/return tetap satu-satunya jalur perubahan status terkait loan. `LOST`/`ARCHIVED → AVAILABLE` ditolak 422 (butuh proses koreksi yang disetujui). `ARCHIVED` mengisi `archivedAt`.

## Katalog publik (`/public/books`, `/public/categories`)

Tanpa auth. Semua route publik di bawah rate limit publik global.

- `GET /api/v1/public/books`: query `q` (OR: title, authors, isbn, publisher, description; `%`/`_` di-escape), `categoryId` (satu kategori, AND; kategori nonaktif tidak meloloskan buku), `availability` `AVAILABLE|UNAVAILABLE|ALL` (default `ALL`), `sort` `title|createdAt|borrowCount` (default `createdAt`), `order` `asc|desc` (default `desc`), `page` (default 1), `limit` (default 20, max 100). Hanya buku `isActive=true` dan `archivedAt=null`. Sort stabil: `title` → tiebreak `id asc`; `createdAt` → `id asc`; `borrowCount` → `title asc`, `id asc`.
- Keputusan implementasi (bukan aturan final): OD-14 → buku tanpa eksemplar dihitung `UNAVAILABLE`; OD-13 → `borrowCount` = total `Loan` historis per `bookIdSnapshot` (lifetime).
- Item response: `id, title, authors, isbn, publisher, publishedYear, coverUrl, description, categories[{id,name}] (hanya kategori aktif), totalCopies (semua eksemplar fisik), availableCopies, availability`. Tidak pernah menyertakan `inventoryCode`, `conditionNote`, atau data peminjam.
- `GET /api/v1/public/books/:bookId`: 404 `NOT_FOUND` bila tidak ada/nonaktif/diarsipkan.
- `GET /api/v1/public/categories`: hanya `isActive=true`, urutan `name asc`, lalu `id asc`.
- Performa (T07.4): query memakai indeks yang ada (`Book(isActive,title)`, `ISBN` unique, `BookCategory(categoryId,bookId)`, `BookCopy(bookId,status)`, `Loan(bookIdSnapshot,borrowedAt)`). EXPLAIN menunjukkan `type=ref` pada `Book_isActive_title_idx`. `q` masih `LIKE %..%` (full scan bila dataset besar) — upgrade ke MySQL FULLTEXT title/description/publisher bila EXPLAIN dengan data realistis menunjukkan itu perlu.

## Master data fakultas/prodi

- `GET /api/v1/public/faculties`: hanya `Faculty.isActive=true`, urutan deterministik `name asc`, lalu `code asc`.
- `GET /api/v1/public/study-programs?facultyId=`: `facultyId` wajib (400 `VALIDATION_ERROR` bila kosong/tidak ada); fakultas tidak dikenal/nonaktif → 404 `NOT_FOUND`; hanya prodi `isActive=true` milik fakultas tersebut, urutan `name asc`, lalu `code asc`.
- Tidak ada CRUD admin untuk master data pada MVP.

## Admin anggota (`/admin/members`)

Semua route: `requireAuth` + `requireActiveAccount` + `requireRole('ADMIN')`.

- `GET /api/v1/admin/members`: filter `q` (OR: fullName/email/studentNumber/employeeNumber), `role`, `facultyId`, `studyProgramId`, `cohortYear`, `accountStatus` (AND); pagination `page`/`limit` (max 100, default 20); `sort` allowlist `fullName|email|createdAt|updatedAt|lastLoginAt`, `order` asc/desc. Hanya user `deletedAt=null`; tidak ada passwordHash/token/session.
- `GET /api/v1/admin/members/:userId` (OD-10 decision): profil + `loans: { active, overdue, returned, total }`.
- `PATCH /api/v1/admin/members/:userId/status` (OD-08 decision): body `{ accountStatus, reason? }`; matriks transisi `PENDING→ACTIVE|DISABLED`, `ACTIVE→SUSPENDED|DISABLED`, `SUSPENDED→ACTIVE|DISABLED`, `DISABLED→ACTIVE`; transisi di luar matriks/same-status → 409 `CONFLICT`. `reason` wajib untuk `SUSPENDED`/`DISABLED`. Perubahan status + pencabutan refresh session (OD-33, untuk SUSPENDED/DISABLED) + audit log dalam satu transaksi. Audit action: `MEMBER_ACTIVATE` (→ACTIVE), `MEMBER_SUSPEND` (→SUSPENDED), `MEMBER_STATUS_CHANGED` (→PENDING/DISABLED). Role tidak dapat diubah lewat endpoint ini.
- `POST /api/v1/admin/members/:userId/password-reset`: body `{ delivery: "EMAIL" }`; membuat token reset (hash), kirim email, tulis audit `MEMBER_PASSWORD_RESET_REQUESTED`; respons 202 tanpa token/URL.

Keputusan tambahan (dicatat, bukan aturan final): status `DISABLED→ACTIVE` diizinkan (OD-08 terbuka); detail DTO bentuk ditetapkan di atas (OD-10); daftar anggota menampilkan semua role termasuk ADMIN.



- `GET /api/v1/me` dan `PATCH /api/v1/me` memakai identitas `request.user.id` dari access token aktif; tidak ada target `userId`.
- `PATCH /api/v1/me` hanya menerima `phone` (nullable, dinormalisasi ke `+62...`); field lain (role, accountStatus, email, faculty, prodi, cohortYear, dll.) ditolak 400 `VALIDATION_ERROR`.
- Output: `studentNumber`/`cohortYear` hanya untuk `MAHASISWA`, `employeeNumber` hanya untuk `DOSEN`; `passwordHash`, token, session tidak pernah dikembalikan.

## Dashboard admin (`/admin/dashboard`)

Semua route: `requireAuth` + `requireActiveAccount` + `requireRole('ADMIN')` (non-admin 403, belum login 401).

- `GET /api/v1/admin/dashboard/kpis`: `activeBookTitles` = jumlah `Book` dengan `isActive=true` dan `archivedAt=null` (judul, bukan copy); `totalCopies` = seluruh `BookCopy`; `availableCopies` = `BookCopy` berstatus `AVAILABLE`; `activeMembers` = `User` `accountStatus=ACTIVE`, `deletedAt=null` dengan `students` = `MAHASISWA` dan `lecturers` = `DOSEN` (admin tidak dihitung), `total = students + lecturers`; `activeCategories` = `Category` `isActive=true`. `meta.asOf` = timestamp server saat query, `meta.requestId` dari middleware.
- `GET /api/v1/admin/dashboard/loans-by-faculty?range=1w|1m|6m|1y`: range wajib; selain allowlist atau kosong → 400 `VALIDATION_ERROR`. Bucket `DAY` 7/30 titik (tanggal lokal) atau `MONTH` 6/12 titik (bulan kalender `YYYY-MM`) berakhir hari ini menurut `APP_TIMEZONE`; `timezone` di response = nilai `APP_TIMEZONE`. Dihitung dari `Loan.borrowedLocalDate` (tanggal lokal) dengan `rangeStartDate <= borrowedLocalDate <= today`, `GROUP BY facultyIdSnapshot, bucket`; index `Loan(facultyIdSnapshot, borrowedLocalDate)` dipakai. Setiap series punya tepat N bucket terurut naik, bucket tanpa loan = `count: 0`.
- Grouping memakai `facultyIdSnapshot`/`facultyNameSnapshot` (snapshot borrower saat checkout), bukan fakultas admin. Fakultas nonaktif yang punya loan historis tetap muncul dengan `facultyNameSnapshot`.
- Keputusan implementasi: OD-23 → borrower tanpa faculty snapshot dikeluarkan dari `series[]`; OD-24 → semua fakultas aktif selalu ada dengan count 0, ditambah fakultas historis dari snapshot. Series diurutkan `facultyName asc`, lalu `facultyId asc`.


## Analytics pengunjung (`/analytics/visits`, `/admin/dashboard/visitors`)

- `POST /api/v1/analytics/visits` (public, rate-limited bucket `analyticsVisit`): body strict `{ visitorSessionId, path, referrerHost? }`; field lain (name/email/fingerprint/userId/ip, dll.) ditolak 400. `visitorSessionId` di-hash HMAC-SHA256 (`ANALYTICS_HMAC_SECRET`) menjadi `visitorSessionHash` 64 char; raw ID tidak pernah disimpan. `path` dinormalisasi ke `pathGroup` allowlist (`HOME|CATALOG|DETAIL|AUTH|OTHER`), query string/origin dibuang. `referrerHost` hanya dinormalisasi ke host dan tidak disimpan. `localDate` = tanggal lokal menurut `APP_TIMEZONE`, `createdAt` UTC. Unique `(visitorSessionHash, localDate)` mencegah double count; duplicate tetap dibalas 202 dengan `deduplicated: true`. Response 202.
- `GET /api/v1/admin/dashboard/visitors?range=1w|1m` (admin aktif): `bucket: DAY`, `timezone` = `APP_TIMEZONE`, `points[]` berisi `{ date, uniqueVisitors }` 7/30 hari terakhir berakhir hari ini (lokal), `uniqueVisitors = COUNT(DISTINCT visitorSessionHash)` per `localDate`; hari tanpa event = 0. Range lain/kosong → 400.
- Retention: `pnpm job:visitor-retention` menghapus `VisitEvent` dengan `localDate < cutoff` (bulan kalender `today - VISITOR_RETENTION_MONTHS`, default 13, hari di-clamp). Tidak ada agregat jangka panjang disimpan (MVP).


## Audit & Idempotency

- Audit writer tunggal: `src/common/audit/audit.writer.ts` (`writeAudit(tx, entry)`), action code stabil di `src/common/audit/audit.actions.ts`. Actor `USER` dari `request.user` (`userActor`), `SYSTEM` untuk job (`systemActor`). `beforeJson`/`afterJson` di-redact rekursif (key password/token/secret/cookie/hash/session dihapus). Insert selalu di transaction yang sama dengan mutasi domain.
- Action code: `MEMBER_STATUS_CHANGED`, `MEMBER_PASSWORD_RESET_REQUESTED`, `BOOK_CREATED|UPDATED|ARCHIVED`, `BOOK_COPY_CREATED|UPDATED`, `CATEGORY_CREATED|UPDATED|ARCHIVED`, `LOAN_CHECKOUT`, `LOAN_RETURN`, `LOAN_DISPENSATION_APPROVED|REJECTED`, `LOAN_CORRECTION_LOST_REPLACEMENT_TO_FINE`, `SYSTEM_OVERDUE_RECONCILIATION` (reconcile overdue menulis audit per loan yang berubah status).
- Audit query internal (T14.5): `createPrismaAuditStore(db).query(filter)` — filter action/entityType/entityId/actorUserId/from/to + page/limit; belum ada endpoint read (OD-30).
- Idempotency checkout/return: header `Idempotency-Key` (8–128 char), scope `checkout:<adminId>` / `return:<adminId>:<loanId>`, TTL 24 jam. Algoritma: hash canonical body+scope → cek replay → claim atomic via unique `(scope,key)` (payload null) → proses domain → simpan responsePayload; key sama + payload beda → 409 CONFLICT; request concurrent menunggu payload hasil claim pertama; action gagal menghapus claim. Job cleanup: `pnpm job:idempotency-cleanup` (`src/jobs/idempotency-cleanup.ts`) menghapus record expired.


## Infrastructure & Jobs

- Database: Prisma 7 + `@prisma/adapter-mariadb` + `mariadb`. `getPrismaClient()` singleton / `createPrismaClient()` factory untuk injeksi test; `withTransaction(db, fn, options)` default `ReadCommitted`, `maxWait 5s`, `timeout 15s`; row lock `lockBookCopy`/`lockLoan` (`SELECT ... FOR UPDATE` lewat `queryRaw` parameterized, kompatibel adapter MariaDB). Graceful shutdown di `server.ts` memanggil `disconnectPrismaClient()`.
- Email: `createSmtpMailer` (nodemailer) dengan retry berjenjang (default 3 attempt), log hanya `to`/`subject` (tidak pernah isi/URL bertoken); `createSinkMailer` untuk test/akseptasi. Token plain hanya di URL email, DB menyimpan hash. Kegagalan kirim email verifikasi/reset melempar error; akun tetap `PENDING` sampai verifikasi.
- Jobs: worker terpisah `pnpm worker` (`src/worker.ts`) — hanya berjalan bila `JOB_ENABLED=true`; interval `JOB_INTERVAL_MINUTES` (default 15), retry `JOB_MAX_ATTEMPTS` (default 3), lock in-process anti-overlap, logging terstruktur + correlation ID sistem (`job_<name>_<ts>`). Scheduler tidak di-import `app.ts` (test import aman).
  - `overdue-reconciliation`: MAHASISWA + `BORROWED` + `dueDate < hari lokal APP_TIMEZONE` → `OVERDUE`; AuditLog `SYSTEM_OVERDUE_RECONCILIATION` per loan (lewat `LoansStore.reconcileOverdue`); DOSEN/RETURNED/dueDate null tidak disentuh; idempotent.
  - `auth-token-cleanup`: hapus `PasswordResetToken`/`EmailVerificationToken` yang `usedAt != null` atau `expiresAt < now`; token valid dipertahankan.
  - `idempotency-cleanup`: hapus `IdempotencyKey` `expiresAt < now` per batch 500.
  - `visitor-retention`: hapus `VisitEvent` `localDate < cutoff` (bulan kalender, tanggal lokal).
  - LOST replacement tidak di-auto-convert; konversi tetap lewat `POST /admin/loans/:loanId/correction` (OD-17 field replacement belum ada).

