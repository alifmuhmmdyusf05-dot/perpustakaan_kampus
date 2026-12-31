# 00 — Server Overview & Global Contract

## 1. Objective

Bangun backend REST API v1 untuk Sistem Informasi Perpustakaan Kampus. Seluruh module server harus mengikuti kontrak ini. API base path adalah `/api/v1`, payload dan response JSON, database MySQL 8.0/8.4 InnoDB `utf8mb4`, ORM Prisma 7.x.

## 2. Target repository

Gunakan monorepo `pnpm workspaces`; pemisahan client/server bersifat fisik, dependency dan build terpisah. Fokus task ini berada di `server/` dan `packages/contracts/`.

```text
server/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── src/
│   ├── app.ts                         # Express app; tidak memanggil listen()
│   ├── server.ts                      # Bootstrap process + listen()
│   ├── config/                        # env schema, CORS, logger, app config
│   ├── common/
│   │   ├── errors/                    # application errors + error mapping
│   │   ├── http/                      # response, pagination, request context
│   │   ├── security/                  # token/hash/password helpers
│   │   └── utils/                     # date, money, normalization
│   ├── middleware/                    # request-id, auth, role, validation, rate limit
│   ├── infrastructure/
│   │   ├── database/                  # Prisma client + transaction helpers
│   │   ├── email/                     # SMTP adapter + templates
│   │   └── jobs/                      # overdue, retention, cleanup scheduler
│   ├── modules/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── members/
│   │   ├── catalog/
│   │   ├── categories/
│   │   ├── books/
│   │   ├── loans/
│   │   ├── dashboard/
│   │   ├── analytics/
│   │   └── audit/
│   └── tests/
├── prisma.config.ts
├── tsconfig.json
└── package.json

packages/contracts/src/
├── enums/
├── auth/
├── books/
├── loans/
└── index.ts
```

## 3. Pola file per module

Setiap module mengikuti bentuk berikut. Buat repository hanya ketika query kompleks atau perlu isolasi query; jangan membuat repository kosong untuk setiap operasi CRUD.

```text
module-name/
├── module-name.routes.ts       # deklarasi route + middleware
├── module-name.controller.ts   # HTTP request -> service -> HTTP response
├── module-name.service.ts      # business logic, validasi domain, transaksi
├── module-name.repository.ts   # query Prisma kompleks (jika diperlukan)
├── module-name.schema.ts       # Zod request/query/params schema
└── module-name.types.ts        # tipe internal (jika diperlukan)
```

**Aturan wajib:**
- Controller tidak menghitung jatuh tempo, denda, atau mengubah stok sendiri.
- Service adalah satu-satunya tempat aturan domain dan transaksi multi-tabel.
- Repository tidak menjadi lapisan abstraksi untuk query sederhana yang tidak membutuhkannya.
- Auth middleware menambahkan `request.user`; role guard harus benar-benar menolak request di server, bukan sekadar menyembunyikan menu di frontend.
- Error dilempar sebagai application error dan dipetakan oleh satu error handler global.
- `app.ts` harus bisa di-import oleh Supertest tanpa membuka port. `server.ts` hanya bootstrap dan listen.

## 4. Global API contract

### 4.1 Request

- Header umum: `Content-Type: application/json`, `Accept: application/json`.
- `Authorization: Bearer <accessToken>` untuk endpoint privat.
- `X-Request-Id` opsional dari client; server membuat request ID bila tidak ada dan memvalidasi format/panjang secara aman.
- Refresh session dikirim melalui cookie `HttpOnly`; bukan melalui JSON body atau localStorage.
- Auth tidak diperlukan untuk katalog publik, registrasi/login/verifikasi/reset, dan event visit publik.

### 4.2 Success response

Response resource tunggal:

```json
{
  "data": {},
  "meta": { "requestId": "req_..." }
}
```

Response paginated:

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "totalItems": 125,
    "totalPages": 7,
    "requestId": "req_..."
  }
}
```

Endpoint dashboard boleh menambah metadata seperti `asOf`, `range`, `bucket`, dan `timezone` sesuai kontrak endpoint.

### 4.3 Error response

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Periksa kembali data yang dikirim.",
    "details": [{ "field": "phone", "message": "Nomor HP tidak valid." }],
    "requestId": "req_..."
  }
}
```

Kode stabil minimum: `VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `ACCOUNT_NOT_ACTIVE`, `BOOK_COPY_UNAVAILABLE`, `LOAN_ALREADY_RETURNED`, `INVALID_STATE`, `RATE_LIMITED`, `INTERNAL_ERROR`.

### 4.4 HTTP status mapping

| Status | Gunakan untuk |
|---:|---|
| 200 | Read/update sukses |
| 201 | Resource baru dibuat |
| 202 | Event visit diterima / proses asynchronous dimulai bila endpoint menyatakan demikian |
| 204 | Aksi tanpa response body bila endpoint menetapkan pola tersebut |
| 400 | Query atau payload tidak valid secara bentuk |
| 401 | Token tidak ada, invalid, expired, atau session tidak valid |
| 403 | Role/status akun tidak berhak atau akun tidak aktif |
| 404 | Resource tidak ada atau tidak boleh diungkap |
| 409 | Duplicate key, konflik state, stok sudah berubah, idempotency key conflict |
| 422 | Payload valid bentuknya tetapi melanggar business rule |
| 429 | Rate limit |
| 500 | Error tak terduga; detail internal tidak pernah dikirim |

### 4.5 Pagination and query parsing

- `page`: integer >= 1, default `1`.
- `limit`: integer default `20`, maksimum `100`.
- `sort`: allowlist spesifik endpoint; default juga ditentukan oleh endpoint.
- `order`: `asc` atau `desc`.
- `q` dipakai sebagai pencarian umum pada endpoint yang mendukungnya.
- Beberapa filter digabung dengan `AND`; pencarian lintas field dalam `q` menggunakan `OR`.
- Jangan menerima nama kolom, SQL fragment, atau order bebas dari client.
- Semua filter harus aktif bersamaan; jangan saling menimpa.

## 5. Roles and access

| Role | Akses utama |
|---|---|
| Public | Homepage/katalog/detail/kategori aktif, fakultas/prodi aktif, tulis event visit minimal |
| `MAHASISWA` | Katalog + akun sendiri + pinjaman/riwayat sendiri |
| `DOSEN` | Sama dengan mahasiswa; tidak punya due date/late fine, tetap dikenai damage fine |
| `ADMIN` | Dashboard, kelola anggota/buku/kategori/eksemplar, checkout/return, dispensasi/koreksi, audit |

`PENDING`, `SUSPENDED`, `DISABLED` tidak dapat melakukan operasi privat. Admin tidak dibuat lewat register publik.

## 6. Runtime dependencies

Kunci versi exact lewat lockfile. Baseline server runtime:
- `express@5`, `cors`, `helmet`, `express-rate-limit`, `cookie-parser`, `zod`
- `argon2`, `jose`, `pino`, `pino-http`
- `@prisma/client@7`, `@prisma/adapter-mariadb`, `mariadb`
- `date-fns`, `date-fns-tz`, `nodemailer`

Server dev/test:
- `prisma@7`, `typescript`, `tsx`, `@types/node`, `@types/express`, `@types/cors`, `@types/cookie-parser`
- `vitest`, `supertest`, `@types/supertest`, `eslint`, `prettier`

Gunakan Prisma 7.x secara eksplisit. Jangan tanpa sengaja memasang Prisma major terbaru. Prisma 8/MySQL dicatat sebagai early access dalam engineering reference per 30-12-2026; upgrade bukan bagian task ini.

## 7. Module responsibility map

| Module | Endpoint / tanggung jawab |
|---|---|
| `auth` | `/auth/*`, `/me/password` (jika ditangani sebagai operasi credential) |
| `users` | `/me`, master data fakultas & prodi |
| `members` | `/admin/members*` |
| `catalog` | `/public/books*`, `/public/categories` |
| `books` | `/admin/books*`, `/admin/copies/:copyId` |
| `categories` | `/admin/categories*` |
| `loans` | `/me/loans*`, `/admin/loans*` |
| `dashboard` | `/admin/dashboard/kpis`, `/admin/dashboard/loans-by-faculty` |
| `analytics` | `/analytics/visits`, `/admin/dashboard/visitors` (query boleh dipanggil dashboard service) |
| `audit` | Audit writer/query internal; semua aksi admin terkait |

## 8. Dependency order

1. Foundation/bootstrap + common utilities.
2. Database schema, migration, Prisma client, seed master data.
3. Security middleware + email adapter.
4. Auth + users/master data.
5. Categories + books/copies + public catalog.
6. Loans core + dispensation/correction + audit/idempotency.
7. Members admin.
8. Visit analytics + dashboard.
9. Jobs, test hardening, CI and release.

Boleh mengembangkan module independen paralel setelah fondasi/kontrak database stabil. Checkout/return tidak boleh dimulai sebelum database transaction, lock, money/date helpers, audit writer, dan idempotency siap.

## 9. Global Definition of Done

- Route terdaftar di `/api/v1` dan memakai schema Zod untuk params/query/body yang relevan.
- Authorization diuji pada server; tidak ada akses lintas user untuk data privat.
- Response success/error mengikuti envelope global dan mencantumkan requestId.
- Nominal `Decimal` diserialisasi sebagai string, tidak diubah menjadi floating point JSON.
- Timestamp UTC, tanggal operasional sesuai `APP_TIMEZONE`.
- Tidak ada secret/refresh token/password/token reset di log atau response yang tidak berhak.
- Unit test untuk aturan domain, integration test untuk route dan MySQL, concurrency test untuk operasi stok.
- Lint, typecheck, migration validation, test dan build lulus.
- Dokumentasikan unresolved decision; jangan mengubah scope MVP.
