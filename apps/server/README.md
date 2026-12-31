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
