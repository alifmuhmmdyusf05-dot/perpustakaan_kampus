# Dokumentasi Server — Acuan Pembuatan Client

Dokumen ini adalah **kontrak nyata** dari `apps/server` (bukan draft spec). Semua bentuk
payload, status code, aturan bisnis dan batasan di bawah ini sudah diverifikasi lewat
unit test, integration test (MySQL) dan concurrency test.

- Base path: `/api/v1`
- Format: JSON (`Content-Type: application/json`, `Accept: application/json`)
- Auth: `Authorization: Bearer <accessToken>` + refresh token via cookie HttpOnly
- Server: Express 5 + TypeScript + Prisma 7 + MySQL 8
- Default dev: `http://localhost:3000/api/v1`

## 1. Cara menjalankan server (untuk client dev)

```bash
pnpm install --frozen-lockfile
# isi .env di root repo (lihat .env.example)
pnpm --filter @perpustakaan/server prisma:generate
pnpm --filter @perpustakaan/server prisma:migrate:deploy
pnpm --filter @perpustakaan/server prisma:seed
pnpm --filter @perpustakaan/server dev      # http://localhost:3000
```

Env yang relevan untuk client (`apps/server/src/config/env.ts`):

| Env | Default | Catatan |
|---|---|---|
| `PORT` | `3000` | |
| `APP_TIMEZONE` | wajib (mis. `Asia/Jakarta`) | semua tanggal operasional (dueDate, localDate) memakai ini |
| `CORS_ORIGINS` | wajib, dipisah koma, tanpa `*` | origin client harus persis sama (mis. `http://localhost:5173`) |
| `ACCESS_TOKEN_TTL_SECONDS` | `900` (15 menit) | |
| `REFRESH_TOKEN_TTL_DAYS` | `14` | umur cookie refresh |
| `COOKIE_NAME` | `perpus_refresh` | cookie HttpOnly, `Path=/`, `SameSite` dari `COOKIE_SAME_SITE` (default `lax`), `Secure` wajib true di production |
| `PASSWORD_RESET_TOKEN_TTL_MINUTES` | `30` | |
| `EMAIL_VERIFICATION_TOKEN_TTL_HOURS` | `24` | |
| `RATE_LIMIT_WINDOW_SECONDS` | `60` | |
| `RATE_LIMIT_PUBLIC_MAX` | `120` | bucket publik (termasuk `/analytics/visits`) |
| `RATE_LIMIT_AUTH_MAX` | `10` | bucket auth (register/login/verify/forgot/reset) |
| `COVER_URL_ALLOWED_HOSTS` | kosong = host https apa pun | allowlist host `coverUrl` |
| `APP_BASE_URL` | `http://localhost:5173` | dipakai untuk link verifikasi/reset di email |

## 2. Autentikasi

### 2.1 Access token

- JWT HS256 (`typ: "access"`), masa berlaku 900 detik (15 menit).
- Klaim: `sub` (user id), `role` (`MAHASISWA|DOSEN|ADMIN`), `accountStatus`, `iat`, `exp`.
- Server **selalu memuat ulang user dari DB** setiap request. Role/status di token tidak dipercaya:
  - user tidak ada / token invalid / expired → **401 `UNAUTHENTICATED`**
  - `accountStatus !== 'ACTIVE'` → **403 `ACCOUNT_NOT_ACTIVE`**
  - role salah → **403 `FORBIDDEN`**
- Client **tidak boleh** menyimpan refresh token di localStorage. Refresh token hanya ada di cookie HttpOnly.

### 2.2 Alur login / refresh / logout

1. `POST /auth/login` → body berisi `accessToken`, `expiresIn: 900`, `tokenType: "Bearer"`, `user`.
   Server men-set cookie `perpus_refresh` (HttpOnly). Body **tidak** pernah berisi refresh token.
2. Saat access token expired, client memanggil `POST /auth/refresh` (cookie otomatis terkirim bila
   request memakai `credentials: 'include'`). Response sama bentuknya dengan login.
3. **Rotasi**: refresh lama dicabut dan token baru diterbitkan. Bila refresh lama dipakai lagi
   (reuse), **seluruh sesi akun dicabut** dan respons **401 `UNAUTHENTICATED`**. Client harus
   mengarahkan user ke halaman login.
4. `POST /auth/logout` → **204**, cookie dihapus, idempotent (aman dipanggil tanpa cookie).
5. `POST /auth/refresh` tanpa cookie → **401 `UNAUTHENTICATED`** (cookie ikut dibersihkan).

Implikasi untuk client: lakukan refresh secara single-flight (mutex) — dua refresh paralel
dengan token sama akan memicu reuse detection dan logout paksa.

## 3. Konvensi response

### 3.1 Sukses — resource tunggal

```json
{
  "data": { },
  "meta": { "requestId": "req_8f9184b0-7b7e-49f0-bb56-c8bbc3fcd741" }
}
```

### 3.2 Sukses — daftar berhalaman

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "totalItems": 125,
    "totalPages": 7,
    "sort": "title",
    "order": "asc",
    "requestId": "req_..."
  }
}
```

`sort` dan `order` hanya muncul pada endpoint daftar yang menerimanya (members, catalog, books,
categories, loans). Metadata khusus:
- `GET /admin/dashboard/kpis` → `meta.asOf` (ISO string)
- `GET /admin/loans/today` → `meta.date` (YYYY-MM-DD lokal), `meta.totalItems`; `data` = array loan

### 3.3 Error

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

`details` hanya ada untuk `VALIDATION_ERROR`.

| Code | HTTP | Kapan |
|---|---:|---|
| `VALIDATION_ERROR` | 400 | bentuk query/body/param salah, key tak dikenal, token verifikasi/reset salah |
| `UNAUTHENTICATED` | 401 | token tidak ada/invalid/expired, sesi tidak valid |
| `FORBIDDEN` | 403 | role salah, bukan admin koreksi |
| `ACCOUNT_NOT_ACTIVE` | 403 | `PENDING`/`SUSPENDED`/`DISABLED` |
| `NOT_FOUND` | 404 | resource tidak ada, atau tidak boleh diungkap (loan milik user lain) |
| `CONFLICT` | 409 | duplikat (email, slug, ISBN, inventoryCode), transisi status ilegal, idempotency key konflik |
| `BOOK_COPY_UNAVAILABLE` | 409 | checkout: copy bukan `AVAILABLE` atau sudah ada loan aktif |
| `LOAN_ALREADY_RETURNED` | 409 | return kedua untuk loan yang sama |
| `INVALID_STATE` | 422 | bentuk valid tapi melanggar aturan bisnis (dispensasi/arsip/transisi copy) |
| `RATE_LIMITED` | 429 | rate limit |
| `INTERNAL_ERROR` | 500 | error tak terduga (detail internal tidak pernah dikirim) |

Header `X-Request-Id` selalu dikembalikan dan sama dengan `meta.requestId` / `error.requestId`.
Client boleh mengirim `X-Request-Id` sendiri; format tidak aman (`bad id!`) diganti server.

### 3.4 Aturan umum

- **Decimal selalu string** (`"125000.00"`, `"0.0500"`). Jangan `parseFloat` untuk uang.
- Tanggal `YYYY-MM-DD` = tanggal kalender lokal `APP_TIMEZONE`; `...At` = ISO 8601 UTC.
- Nominal denda selalu dihitung server; client hanya menampilkan.
- Field di luar allowlist **ditolak 400** (`strictObject`), bukan diabaikan.
- `Idempotency-Key` (header, 8–128 char) didukung pada checkout dan return; key sama + payload beda → 409 `CONFLICT`.

### 3.5 Pagination & query

- `page` integer ≥ 1 (default 1), `limit` integer 1–100 (default 20).
- `sort`/`order` harus dari allowlist per endpoint; nilai lain → 400 `VALIDATION_ERROR`.
- Beberapa filter digabung **AND**; `q` mencari lintas field dengan **OR**.

## 4. Endpoint publik (tanpa auth)

### 4.1 `GET /health`

```json
{ "data": { "status": "ok", "buildVersion": "0.1.0", "migrationLevel": "unknown", "timezone": "Asia/Jakarta" } }
```

### 4.2 Master data

| Endpoint | Query | Response |
|---|---|---|
| `GET /public/faculties` | — | `data: [{ id, code, name }]` hanya aktif, urut `name asc` |
| `GET /public/study-programs` | `facultyId` **wajib** | `data: [{ id, facultyId, code, name, degreeLevel }]`; `facultyId` kosong → 400; fakultas tidak dikenal/nonaktif → 404 |

### 4.3 Katalog

**`GET /public/books`** — query: `q`, `categoryId`, `availability` (`AVAILABLE|UNAVAILABLE|ALL`, default `ALL`),
`sort` (`title|createdAt|borrowCount`, default `createdAt`), `order` (`asc|desc`, default `desc`), `page`, `limit`.
Hanya buku `isActive=true` dan `archivedAt=null`.

Item:

```json
{
  "id": "book_...",
  "title": "Struktur Data",
  "authors": ["A. Penulis"],
  "isbn": "978...",
  "publisher": "Penerbit",
  "publishedYear": 2025,
  "coverUrl": null,
  "description": "…",
  "categories": [{ "id": "cat_...", "name": "Informatika" }],
  "totalCopies": 2,
  "availableCopies": 1,
  "availability": "AVAILABLE"
}
```

- `categories` hanya berisi kategori aktif.
- `availability` diturunkan dari `availableCopies > 0`.
- Tidak pernah ada `inventoryCode`, `conditionNote`, atau data peminjam.
- `q` di-escape (`%`/`_` tidak jadi wildcard).

**`GET /public/books/:bookId`** — bentuk sama; 404 `NOT_FOUND` bila tidak ada/nonaktif/diarsipkan.

**`GET /public/categories`** — `data: [{ id, name, slug, description }]` hanya aktif, urut `name asc`.

### 4.4 Analytics kunjungan

**`POST /analytics/visits`** — body **strict**:

```json
{ "visitorSessionId": "sess-...", "path": "/katalog", "referrerHost": "kampus.ac.id" }
```

- `visitorSessionId` 8–128 char, hanya `[A-Za-z0-9._:-]`.
- `path` 1–500 char → dinormalisasi ke `pathGroup` (`HOME|CATALOG|DETAIL|AUTH|OTHER`); query string dibuang.
- `referrerHost` opsional; hanya host yang dinormalisasi; tidak disimpan.
- Field lain (`name`, `email`, `fingerprint`, `userId`, `ip`, …) **ditolak 400**.
- Response **202**:

```json
{ "data": { "accepted": true, "deduplicated": false, "pathGroup": "CATALOG", "referrerHost": "kampus.ac.id" } }
```

- Sesi sama pada tanggal lokal sama → `deduplicated: true` (tetap 202, tidak dobel hitung).

## 5. Endpoint auth

### 5.1 `POST /auth/register` — 201

```json
{
  "fullName": "Nama Mahasiswa",
  "email": "nama@kampus.ac.id",
  "password": "Passphrase-Yang-Kuat-2026!",
  "phone": "0812-3456-7890",
  "role": "MAHASISWA",
  "facultyId": "fac_01",
  "studyProgramId": "prodi_01",
  "cohortYear": 2024,
  "studentNumber": "20240001"
}
```

- `role` hanya `MAHASISWA` atau `DOSEN`; `ADMIN` → 400. Tidak ada route register admin.
- `password` 12–200 char (tanpa aturan komposisi).
- `phone` dinormalisasi ke `+62…`; format tak dikenal → 400.
- `MAHASISWA` wajib `cohortYear` dan `studentNumber`; `DOSEN` memakai `employeeNumber`.
- `facultyId`/`studyProgramId` harus aktif dan cocok → 400.
- Email duplikat → 409.
- Response: `{ accountStatus: "PENDING", verificationRequired: true }` — **tidak ada access token**.
- Email verifikasi dikirim; token mentah hanya ada di email, DB menyimpan hash.

### 5.2 `POST /auth/verify-email` — 200

Body `{ "token": "<token dari email>" }` (16–200 char). Response `{ accountStatus: "ACTIVE" }`.
Token sekali pakai; dipakai ulang / expired → 400 `VALIDATION_ERROR`.

### 5.3 `POST /auth/login` — 200

Body `{ "email": "...", "password": "..." }`.

```json
{
  "data": {
    "accessToken": "eyJ...",
    "expiresIn": 900,
    "tokenType": "Bearer",
    "user": { "id": "usr_...", "fullName": "…", "email": "…", "role": "MAHASISWA", "accountStatus": "ACTIVE" }
  }
}
```

- Credential salah dan email tak dikenal → **pesan sama** (anti-enumeration), 401.
- Akun belum `ACTIVE` (pending/suspended/disabled) → **403 `ACCOUNT_NOT_ACTIVE`**.
- Cookie refresh HttpOnly ikut di-set.

### 5.4 `POST /auth/refresh` — 200

Tanpa body; hanya cookie. Response sama bentuknya dengan login. Cookie baru di-set.
401 bila cookie tidak ada/invalid/expired/dipakai ulang.

### 5.5 `POST /auth/logout` — 204

Tanpa body. Cookie dihapus. Aman dipanggil berulang.

### 5.6 `POST /auth/forgot-password` — 200

Body `{ "email": "..." }`. Response **selalu**:

```json
{ "data": { "message": "Jika email terdaftar, instruksi reset akan dikirim." } }
```

Email hanya dikirim bila akun ada dan `ACTIVE`. Respons dan status identik untuk email
terdaftar/tidak (anti-enumeration) — client tidak boleh menampilkan "email tidak ditemukan".

### 5.7 `POST /auth/reset-password` — 200

Body `{ "token": "...", "newPassword": "..." }` (`newPassword` 12–200 char).
Token sekali pakai; dipakai ulang/expired → 400. Semua sesi refresh akun dicabut;
password lama langsung tidak berlaku.

### 5.8 `PATCH /me/password` — 200 (auth)

Body `{ "currentPassword": "...", "newPassword": "..." }`. `currentPassword` salah → 400
dengan detail `currentPassword`. Sesi lain dicabut, sesi saat ini dipertahankan.

## 6. Endpoint member (auth + `ACTIVE`)

### 6.1 `GET /me` — 200

```json
{
  "id": "usr_...",
  "fullName": "Nama",
  "email": "nama@kampus.ac.id",
  "phone": "+6281234567890",
  "role": "MAHASISWA",
  "accountStatus": "ACTIVE",
  "faculty": { "id": "fac_01", "name": "Fakultas Teknik" },
  "studyProgram": { "id": "prodi_01", "name": "Teknik Informatika" },
  "cohortYear": 2024,
  "studentNumber": "20240001",
  "employeeNumber": null,
  "emailVerifiedAt": "2026-01-01T00:00:00.000Z",
  "lastLoginAt": "2026-01-02T03:00:00.000Z"
}
```

- `studentNumber`/`cohortYear` hanya untuk `MAHASISWA`; `employeeNumber` hanya untuk `DOSEN`.
- Tidak pernah ada `passwordHash`, token, atau data sesi.

### 6.2 `PATCH /me` — 200

Body **strict**: hanya `{ "phone": "..." | null }`. Field lain (`role`, `accountStatus`, `email`,
`faculty`, `cohortYear`, …) → 400. Identitas selalu dari token, tidak ada `userId` di URL.

### 6.3 Pinjaman sendiri

**`GET /me/loans`** — query: `status` (`BORROWED|OVERDUE|RETURNED`), `from`, `to` (filter
`borrowedLocalDate`, inklusif), `page`, `limit`, `sort` (`borrowedAt|returnedAt|dueDate`,
default `borrowedAt`), `order` (default `desc`). Scope selalu user dari token.

**`GET /me/loans/:loanId`** — 200 bila milik sendiri; loan milik user lain / tidak ada →
**404 `NOT_FOUND`** (anti-enumeration, bukan 403).

Bentuk item pinjaman (`LoanResponse`):

```json
{
  "id": "loan_...",
  "transactionCode": "TRX-20260101-AB12CD34EF56GH78",
  "status": "BORROWED",
  "book": { "id": "book_...", "title": "Struktur Data", "categoryId": "cat_...", "categoryName": "Informatika" },
  "copy": { "id": "copy_...", "inventoryCode": "LIB-TI-000001" },
  "borrower": { "id": "usr_...", "name": "Nama", "role": "MAHASISWA", "facultyId": "fac_01", "facultyName": "Fakultas Teknik", "studyProgramId": "prodi_01", "studyProgramName": "Teknik Informatika", "cohortYear": 2024 },
  "borrowedByAdmin": { "id": "usr_admin", "name": "Admin" },
  "returnedByAdmin": null,
  "bookPriceAtCheckout": "125000.00",
  "borrowedAt": "2026-01-01T03:00:00.000Z",
  "borrowedLocalDate": "2026-01-01",
  "dueDate": "2026-01-15",
  "returnedAt": null,
  "returnedLocalDate": null,
  "condition": null,
  "conditionNotes": null,
  "lostResolution": null,
  "lateDays": 0,
  "lateFineAmount": "0.00",
  "damageRate": "0.0000",
  "damageFineBeforeDispensation": "0.00",
  "damageFineAmount": "0.00",
  "totalFineAmount": "0.00",
  "dispensationStatus": null
}
```

`status` adalah **status efektif**: `BORROWED` berubah menjadi `OVERDUE` otomatis untuk
`MAHASISWA` bila tanggal lokal hari ini > `dueDate`. `RETURNED` tidak pernah berubah lagi.
`dueDate` selalu `null` untuk `DOSEN`.

## 7. Endpoint admin (`requireAuth` + `requireActiveAccount` + `requireRole('ADMIN')`)

Semua route admin memakai guard yang sama di server. Guard client hanya membantu UX; server
tetap menolak `MAHASISWA`/`DOSEN` dengan 403 `FORBIDDEN` dan akun non-aktif dengan
403 `ACCOUNT_NOT_ACTIVE`.

### 7.1 Anggota (`/admin/members`)

**`GET /admin/members`** — query: `q` (OR: `fullName`/`email`/`studentNumber`/`employeeNumber`),
`role`, `facultyId`, `studyProgramId`, `cohortYear`, `accountStatus`, `page`, `limit`,
`sort` (`fullName|email|createdAt|updatedAt|lastLoginAt`, default `fullName`), `order` (default `asc`).
Hanya user `deletedAt=null`. Item: `id, fullName, email, phone, role, accountStatus,
facultyId, facultyName, studyProgramId, studyProgramName, cohortYear, studentNumber,
employeeNumber, createdAt, updatedAt, lastLoginAt`.

**`GET /admin/members/:userId`** — profil + `loans: { active, overdue, returned, total }`. 404 bila tidak ada.

**`PATCH /admin/members/:userId/status`** — body strict `{ accountStatus, reason? }`:

| Dari | Boleh ke |
|---|---|
| `PENDING` | `ACTIVE`, `DISABLED` |
| `ACTIVE` | `SUSPENDED`, `DISABLED` |
| `SUSPENDED` | `ACTIVE`, `DISABLED` |
| `DISABLED` | `ACTIVE` |

- `reason` **wajib** untuk target `SUSPENDED`/`DISABLED` (min 5 char).
- Transisi di luar matriks / status sama → 409 `CONFLICT`.
- `SUSPENDED`/`DISABLED` mencabut semua refresh session akun.
- Response: `{ userId, accountStatus, previousStatus }`. Role tidak dapat diubah di sini.

**`POST /admin/members/:userId/password-reset`** — body `{ "delivery": "EMAIL" }` (default `EMAIL`).
Response **202** `{ message }` tanpa token/URL. Token reset (hash) dibuat + email dikirim + audit dicatat.

### 7.2 Buku & eksemplar (`/admin/books`, `/admin/copies`)

**`GET /admin/books`** — termasuk aktif & arsip. Query: `q` (OR: `title`/`isbn`/`publisher`),
`categoryId`, `isActive` (`true|false`), `sort` (`title|createdAt|updatedAt|publishedYear`,
default `updatedAt`), `order` (default `desc`), `page`, `limit`.
Item: `id, title, authors, isbn, publisher, publishedYear, description, coverUrl, price (string),
isActive, archivedAt, createdAt, updatedAt, categories[{id,name,isActive}],
copyCounts{total,AVAILABLE,BORROWED,REPAIR,LOST,ARCHIVED}, borrowCount`.

**`POST /admin/books`** — 201. Body strict:

```json
{
  "title": "Dasar-Dasar Basis Data",
  "authors": ["A. Penulis"],
  "isbn": "9786020000001",
  "publisher": "Penerbit Akademik",
  "publishedYear": 2025,
  "description": "…",
  "price": "125000.00",
  "coverUrl": null,
  "categoryIds": ["cat_..."]
}
```

- `title` wajib, `authors` 1–20 item, `price` string non-negatif maks 2 desimal (default `"0"`).
- `isbn` dinormalisasi (10/13 digit, unik → 409). `coverUrl` harus https + host allowlist.
- `categoryIds` harus kategori aktif (400 bila tidak).
- Buku + relasi kategori + audit `BOOK_CREATED` dalam satu transaksi.

**`GET /admin/books/:bookId`** — metadata + ringkasan copies, 404 bila tidak ada.

**`PATCH /admin/books/:bookId`** — body strict, hanya field yang diizinkan (key asing → 400).
Relasi kategori diganti atomik. Perubahan harga **tidak** mengubah `bookPriceAtCheckout` loan lama.

**`POST /admin/books/:bookId/archive`** — 200. `isActive=false`, `archivedAt=now`, audit `BOOK_ARCHIVED`.
Ditolak **422 `INVALID_STATE`** bila masih ada eksemplar `BORROWED`; sudah arsip → 409. Tidak hard-delete.

**`GET /admin/books/:bookId/copies`** — semua eksemplar urut `inventoryCode asc, id asc`.
Item: `id, bookId, inventoryCode, status, conditionNote, acquiredAt, archivedAt, createdAt,
updatedAt, hasActiveLoan`.

**`POST /admin/books/:bookId/copies`** — 201. Body strict `{ inventoryCode, conditionNote?, acquiredAt? }`
(`acquiredAt` `YYYY-MM-DD`). Buku arsip/nonaktif → 422; `inventoryCode` unik (409); status default `AVAILABLE`.

**`PATCH /admin/copies/:copyId`** — body strict `{ inventoryCode?, status?, conditionNote? }`.
Matriks transisi manual:

| Dari | Boleh ke |
|---|---|
| `AVAILABLE` | `REPAIR`, `LOST`, `ARCHIVED` |
| `REPAIR` | `AVAILABLE`, `LOST`, `ARCHIVED` |
| `LOST` | `ARCHIVED` |
| `ARCHIVED` | (tidak ada) |
| `BORROWED` | (tidak ada) |

Eksemplar dengan loan aktif (`BORROWED`/`OVERDUE`) tidak bisa diubah statusnya di endpoint ini.
`LOST`/`ARCHIVED → AVAILABLE` ditolak 422. Status sama selalu boleh.

### 7.3 Kategori (`/admin/categories`)

**`GET /admin/categories`** — termasuk nonaktif. Query: `q` (OR: name/slug/description),
`isActive`, `sort` (`name|slug|createdAt|updatedAt`, default `name`), `order` (default `asc`), `page`, `limit`.
Item: `id, name, slug, description, isActive, createdAt, updatedAt, bookCount`.

**`POST /admin/categories`** — 201. Body strict `{ name, slug?, description?, isActive? }`.
Slug kosong dibentuk dari `name` (huruf kecil + tanda hubung tunggal, max 120). Slug unik → 409.

**`PATCH /admin/categories/:categoryId`** — body strict allowlist `name/slug/description/isActive`.
Rename tidak mengubah slug otomatis. Relasi BookCategory tidak dihapus.

**`POST /admin/categories/:categoryId/archive`** — `isActive=false`. Sudah nonaktif → 409.
Kategori nonaktif hilang dari endpoint publik, tetapi buku tetap tampil di katalog.

### 7.4 Pinjaman (`/admin/loans`)

**`GET /admin/loans/today`** — loan dengan `borrowedLocalDate` hari ini (menurut `APP_TIMEZONE`).
`data` = array loan, `meta: { date, totalItems, requestId }`.

**`GET /admin/loans`** — query: `q` (OR: borrowerName/bookTitle/categoryName/adminName),
`category`, `bookName`, `borrowerName`, `adminName`, `cohortYear`, `facultyId`,
`studyProgramId`, `borrowerRole`, `status`, `from`, `to`, `page`, `limit`,
`sort` (`borrowedAt|returnedAt|dueDate|borrowedLocalDate`, default `borrowedAt`), `order`.
Semua filter dari snapshot checkout.

**`POST /admin/loans`** — **201**. Body strict:

```json
{ "userId": "usr_...", "copyId": "copy_...", "notes": "opsional" }
```

- Server menghitung `borrowedLocalDate`, `dueDate`, harga snapshot, kode transaksi.
- Lock `BookCopy` + cek `AVAILABLE` + cek tidak ada loan aktif; gagal → 409 `BOOK_COPY_UNAVAILABLE`.
- Audit `LOAN_CHECKOUT`; semua dalam satu transaksi.
- `Idempotency-Key` didukung (scope `checkout:<adminId>`, TTL 24 jam; key sama + payload beda → 409).
- Loan untuk `DOSEN`: `dueDate = null`.

**`GET /admin/loans/:loanId`** — detail transaksi (bentuk `LoanResponse`).

**`POST /admin/loans/:loanId/return`** — 200. Body strict:

```json
{ "condition": "MODERATE_2", "conditionNotes": "Sobek", "copyNextStatus": "REPAIR", "lostResolution": null }
```

- `condition`: `GOOD|LIGHT_1|LIGHT_2|LIGHT_3|MODERATE_1|MODERATE_2|SEVERE|LOST`.
- `copyNextStatus` hanya untuk non-LOST, nilai `AVAILABLE|REPAIR` (default dari tabel kondisi).
- `lostResolution` **wajib** untuk `LOST`, hanya `FINE` atau `REPLACEMENT`.
- Loan `RETURNED` → 409 `LOAN_ALREADY_RETURNED`.
- Response: `id, status, returnedAt, returnedLocalDate, condition, copyNextStatus,
  lostResolution, lateDays, lateFineAmount, damageRate, damageFineBeforeDispensation,
  damageFineAmount, totalFineAmount, dispensationStatus`.
- `Idempotency-Key` didukung (scope `return:<adminId>:<loanId>`).

**`POST /admin/loans/:loanId/dispensation`** — 200. Body strict `{ approved, reason, waivedAmount? }`.

- Hanya loan `RETURNED` dengan kondisi `LIGHT_3|MODERATE_1|MODERATE_2|SEVERE|LOST(FINE)` dan
  `damageFineBeforeDispensation > 0`; selain itu **422 `INVALID_STATE`**.
- `waivedAmount` default = denda kerusakan efektif yang tersisa; melebihi sisa → **422**.
- `approved=true` → `APPROVED` (`approvedAmount = waivedAmount`); `approved=false` → `REJECTED` (0).
- Hanya mengubah **denda kerusakan**; `lateFineAmount` tidak berubah.
- Approver = admin dari token (client tidak boleh mengirim `approverId`).
- Response: `{ loanId, dispensationStatus, dispensation{...}, lateFineAmount,
  damageFineBeforeDispensation, damageFineAmount, totalFineAmount }`.

**`POST /admin/loans/:loanId/correction`** — body strict
`{ "type": "LOST_REPLACEMENT_TO_FINE", "reason": "..." }`.

- Hanya admin dalam allowlist `CORRECTION_ADMIN_IDS` (selain itu **403 `FORBIDDEN`**).
- Hanya loan `RETURNED` + `LOST` + `REPLACEMENT` yang sudah lewat 30 hari kalender sejak
  `returnedLocalDate` (belum → 422).
- Server menghitung ulang denda dari snapshot + dispensasi approved; audit
  `LOAN_CORRECTION_LOST_REPLACEMENT_TO_FINE`. Tidak ada auto-conversion.

### 7.5 Dashboard (`/admin/dashboard`)

**`GET /admin/dashboard/kpis`** — 200.

```json
{
  "data": {
    "activeBookTitles": 1250,
    "totalCopies": 4200,
    "availableCopies": 3100,
    "activeMembers": { "total": 1800, "students": 1650, "lecturers": 150 },
    "activeCategories": 28
  },
  "meta": { "asOf": "2026-12-30T09:00:00.000Z", "requestId": "req_..." }
}
```

`activeBookTitles` = jumlah judul aktif (bukan copy). `activeMembers` tidak menghitung ADMIN.

**`GET /admin/dashboard/loans-by-faculty?range=1w|1m|6m|1y`** — `range` wajib; kosong/invalid → 400.

```json
{
  "data": {
    "range": "1w",
    "bucket": "DAY",
    "timezone": "Asia/Jakarta",
    "series": [
      { "facultyId": "fac_01", "facultyName": "Fakultas Teknik", "data": [{ "period": "2026-12-24", "count": 2 }] }
    ]
  }
}
```

- `1w` = 7 bucket harian, `1m` = 30 harian, `6m` = 6 bulanan, `1y` = 12 bulanan (`bucket` = `DAY|MONTH`).
- Setiap series selalu punya tepat N bucket terurut naik; bucket kosong `count: 0`.
- `period` harian `YYYY-MM-DD`, bulanan `YYYY-MM`.
- Grouping dari snapshot fakultas borrower saat checkout; fakultas nonaktif yang punya loan historis tetap muncul.

**`GET /admin/dashboard/visitors?range=1w|1m`** — `range` wajib.

```json
{
  "data": {
    "range": "1w",
    "bucket": "DAY",
    "timezone": "Asia/Jakarta",
    "points": [{ "date": "2026-12-24", "uniqueVisitors": 0 }]
  }
}
```

7/30 titik harian berakhir hari ini (lokal); `uniqueVisitors` = sesi unik per tanggal.

## 8. Aturan bisnis yang wajib dipahami client

### 8.1 Pinjaman

- Masa pinjam `MAHASISWA` = **14 hari kalender** (`dueDate = borrowedLocalDate + 14`).
- `DOSEN`: **tanpa dueDate**, tidak pernah `OVERDUE`, denda keterlambatan 0, denda kerusakan tetap berlaku.
- `lateDays = max(0, returnLocalDate − dueDate)`; denda keterlambatan **Rp2.000/hari**.
- Status efektif `OVERDUE` bila hari lokal > `dueDate` (mahasiswa); `RETURNED` tidak pernah berubah.
- Tanggal dihitung dengan `APP_TIMEZONE` (default `Asia/Jakarta`), bukan UTC.

### 8.2 Denda kerusakan (dari snapshot harga saat checkout, ROUND_HALF_UP ke rupiah)

| Kondisi | Rate | Status copy default |
|---|---:|---|
| `GOOD`, `LIGHT_1`, `LIGHT_2` | 0% | `AVAILABLE` |
| `LIGHT_3` | 5% | `REPAIR` |
| `MODERATE_1` | 10% | `REPAIR` |
| `MODERATE_2` | 20% | `REPAIR` |
| `SEVERE` | 50% | `REPAIR` |
| `LOST` + `FINE` | 60% | `LOST` |
| `LOST` + `REPLACEMENT` | **0%** (tidak kena 60%) | `LOST` |

- `damageFineBeforeDispensation` = denda penuh sebelum dispensasi.
- `damageFineAmount` = denda efektif setelah dispensasi approved.
- `totalFineAmount = lateFineAmount + damageFineAmount`.
- Dispensasi **hanya** mengurangi denda kerusakan, bukan denda keterlambatan.

### 8.3 Eksemplar & arsip

- Kategori/buku nonaktif tidak hard-delete; data historis (loan/snapshot) tetap utuh.
- Buku diarsipkan (`isActive=false`, `archivedAt`) hilang dari katalog publik.
- Eksemplar `BORROWED`/`OVERDUE` tidak dapat diubah statusnya manual.

### 8.4 Keamanan (yang client harus hormati)

- Registrasi publik hanya `MAHASISWA`/`DOSEN`; **tidak ada** route register admin.
- Access token 15 menit; refresh token hanya di cookie HttpOnly, dirotasi setiap refresh.
- Token verifikasi/reset email sekali pakai, disimpan sebagai hash, tidak pernah ada di body/response.
- Forgot password selalu balas pesan generik — jangan tampilkan "email tidak ditemukan".
- Endpoint admin dijaga server-side; client hanya bisa menyembunyikan menu.
- Loan milik user lain → 404 (bukan 403), jangan menampilkan pesan "tidak berhak".
- Analytics menolak field PII/fingerprint; kirim hanya `visitorSessionId`, `path`, `referrerHost`.
- Jangan pernah menaruh token/password di log, URL, atau localStorage.

### 8.5 CORS & cookie (dev)

- Origin client harus ada di `CORS_ORIGINS` (mis. `http://localhost:5173`); origin lain tidak
  mendapat header `Access-Control-Allow-Origin`.
- `fetch` harus `credentials: 'include'` agar cookie refresh terkirim/tersimpan.
- `allowedHeaders` server: `Content-Type`, `Authorization`, `X-Request-Id`, `Idempotency-Key`.
- `exposedHeaders`: `X-Request-Id`.

## 9. Ringkasan route

| Method | Path | Auth |
|---|---|---|
| GET | `/health` | public |
| GET | `/public/faculties` | public |
| GET | `/public/study-programs?facultyId=` | public |
| GET | `/public/books` | public |
| GET | `/public/books/:bookId` | public |
| GET | `/public/categories` | public |
| POST | `/analytics/visits` | public |
| POST | `/auth/register` | public |
| POST | `/auth/verify-email` | public |
| POST | `/auth/login` | public |
| POST | `/auth/refresh` | cookie |
| POST | `/auth/logout` | cookie |
| POST | `/auth/forgot-password` | public |
| POST | `/auth/reset-password` | public |
| PATCH | `/me/password` | member |
| GET | `/me` | member |
| PATCH | `/me` | member |
| GET | `/me/loans` | member |
| GET | `/me/loans/:loanId` | member |
| GET | `/admin/members` | admin |
| GET | `/admin/members/:userId` | admin |
| PATCH | `/admin/members/:userId/status` | admin |
| POST | `/admin/members/:userId/password-reset` | admin |
| GET | `/admin/books` | admin |
| POST | `/admin/books` | admin |
| GET | `/admin/books/:bookId` | admin |
| PATCH | `/admin/books/:bookId` | admin |
| POST | `/admin/books/:bookId/archive` | admin |
| GET | `/admin/books/:bookId/copies` | admin |
| POST | `/admin/books/:bookId/copies` | admin |
| PATCH | `/admin/copies/:copyId` | admin |
| GET | `/admin/categories` | admin |
| POST | `/admin/categories` | admin |
| PATCH | `/admin/categories/:categoryId` | admin |
| POST | `/admin/categories/:categoryId/archive` | admin |
| GET | `/admin/loans/today` | admin |
| GET | `/admin/loans` | admin |
| POST | `/admin/loans` | admin |
| GET | `/admin/loans/:loanId` | admin |
| POST | `/admin/loans/:loanId/return` | admin |
| POST | `/admin/loans/:loanId/dispensation` | admin |
| POST | `/admin/loans/:loanId/correction` | admin (allowlist) |
| GET | `/admin/dashboard/kpis` | admin |
| GET | `/admin/dashboard/loans-by-faculty` | admin |
| GET | `/admin/dashboard/visitors` | admin |

## 10. Contoh pemanggilan client (fetch)

```ts
const API = 'http://localhost:3000/api/v1';

// Login: simpan accessToken di memori, refresh cookie HttpOnly otomatis.
async function login(email: string, password: string) {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw await res.json();
  return (await res.json()).data as { accessToken: string; expiresIn: number };
}

// Request terautentikasi.
async function api(path: string, token: string, init: RequestInit = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    credentials: 'include',
    headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
  });
  const body = await res.json();
  if (!res.ok) throw body; // { error: { code, message, details?, requestId } }
  return body; // { data, meta }
}

// Refresh single-flight (jangan paralel, reuse detection mencabut semua sesi).
let refreshPromise: Promise<string> | null = null;
async function refresh(): Promise<string> {
  refreshPromise ??= fetch(`${API}/auth/refresh`, { method: 'POST', credentials: 'include' })
    .then(async (res) => {
      if (!res.ok) throw await res.json();
      return ((await res.json()).data as { accessToken: string }).accessToken;
    })
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
}
```

## 11. Catatan integrasi

- **Dokumen pendukung**: `docs/API_SPEC.md` dan `docs/openapi.yaml` adalah draft awal; dokumen
  ini (sesuai implementasi `apps/server`) dipakai sebagai acuan final. Bila berbeda, ikuti
  `DOKUMENTASI_SERVER.md` dan test di `apps/server/src/tests/`.
- **Rate limit**: in-memory per instance (OD-26). Deploy multi-instance butuh Redis store.
- **Worker**: scheduler lock in-process (OD-27); production wajib satu replika worker.
- **`migrationLevel`** di `/health` hanya terisi bila env `MIGRATION_LEVEL` di-set saat deploy.
- **Belum tersedia (jangan dibuat sebagai fitur)**: payment gateway/status lunas, SSO/SIAKAD,
  reservasi/perpanjangan, e-book, notifikasi WA/SMS, CRUD master fakultas/prodi admin.











