# 01 — Foundation, Express Bootstrap & Common HTTP

## Goal

Siapkan aplikasi server yang aman, dapat diuji, konsisten, dan menjadi fondasi semua module.

## Scope

- `src/app.ts`, `src/server.ts`
- `src/config/` untuk env schema, CORS, logger dan runtime config
- `src/common/errors/`, `src/common/http/`, `src/common/utils/`
- Registrasi global middleware dan route prefix `/api/v1`

## Tasks

### T01.1 — Project and scripts

- Buat package server terpisah dari client.
- Pin Express 5 dan Prisma 7 (Prisma client runtime dipasang di task database).
- Sediakan scripts konsisten: `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:integration`.
- TypeScript strict mode. Hindari `any` tanpa alasan dan isolasi adapter pihak ketiga pada infrastructure.
- Tambahkan format/lint configuration dan `.env.example` tanpa secret nyata.

### T01.2 — Environment validation

Buat schema Zod yang divalidasi sekali saat bootstrap. Startup wajib gagal dengan pesan aman bila konfigurasi wajib tidak ada atau tidak valid.

Konfigurasi minimum yang perlu ditangani:
- `NODE_ENV` (development/test/production)
- port HTTP
- `APP_TIMEZONE` (wajib, IANA timezone valid, merepresentasikan timezone operasional kampus)
- database connection/adapter config untuk MySQL
- allowlist origin CORS
- JWT access token signing/verification secret atau key material
- access token TTL baseline 900 detik
- konfigurasi refresh cookie dan refresh session expiry (durasi refresh harus diputuskan; lihat open decisions)
- SMTP host/port/user/password/from untuk email
- rate limit settings untuk public/auth endpoints
- secret seed bootstrap admin (bila admin dibuat melalui seed)

Nama environment final boleh distandardisasi oleh engineer, tetapi harus konsisten di schema, `.env.example`, dokumentasi dan deployment. Jangan pernah expose env server ke client.

### T01.3 — Express app composition

`app.ts`:
1. Inisialisasi Express 5 app.
2. Pasang `helmet`.
3. Pasang CORS allowlist hanya untuk origin frontend yang diset pada env; jangan wildcard dengan credentials.
4. Pasang parser JSON dengan ukuran body dibatasi secara wajar dan `cookie-parser`.
5. Pasang request ID/correlation middleware sebelum handler API.
6. Pasang structured request logger (`pino-http`) dengan redaction.
7. Daftarkan route `/api/v1` per module.
8. Daftarkan not-found handler.
9. Daftarkan satu global error handler paling akhir.

`app.ts` tidak boleh memanggil `listen()`, membuka koneksi side effect yang membuat test sulit, atau menjalankan scheduler.

`server.ts` bertanggung jawab memvalidasi config, menyiapkan dependency infrastructure, bootstrap job jika memang dipisah secara benar, dan memanggil listen.

### T01.4 — Request ID and logging

- Terima `X-Request-Id` yang sudah disediakan client jika nilainya aman/panjang wajar; selain itu buat ID baru.
- Request ID tersedia pada request context, response header bila sesuai, success envelope `meta.requestId`, error envelope `error.requestId`, dan structured logs.
- Log minimal method, path tanpa query sensitif, status, duration, requestId, actor ID/role bila autentikasi tersedia.
- Redact `Authorization`, cookie, password, access token, refresh token, verification token, reset token, email link token dan secret.
- Jangan menyimpan payload penuh yang mengandung PII tanpa kebutuhan.

### T01.5 — Common response helpers

Buat helper untuk:
- Response satu resource: `{ data, meta: { requestId, ...optionalMeta } }`.
- Response paginated: `{ data, meta: { page, limit, totalItems, totalPages, requestId } }`.
- Response 202 untuk analytics visit.
- Response tanpa body hanya pada endpoint yang memang memilih 204.

Hindari controller yang membuat envelope dengan struktur berbeda-beda.

### T01.6 — Application error system

Buat kelas/tipe application error yang minimal menyimpan:
- HTTP status
- kode error stabil
- pesan publik yang aman
- detail field validation opsional
- internal cause hanya untuk logging

Mapping minimal:
- Zod input error -> 400 `VALIDATION_ERROR` dan detail per field.
- missing/invalid/expired access token -> 401 `UNAUTHENTICATED`.
- role/status/account policy -> 403 `FORBIDDEN` atau `ACCOUNT_NOT_ACTIVE`.
- resource tidak ada -> 404 `NOT_FOUND`.
- unique constraint / concurrency / idempotency conflict -> 409 `CONFLICT` atau kode domain spesifik.
- business rule valid-form-invalid-domain -> 422 `INVALID_STATE` atau kode business spesifik.
- rate limit -> 429 `RATE_LIMITED`.
- error tak dikenal -> 500 `INTERNAL_ERROR`, pesan generik.

Prisma error harus dipetakan dengan kode aman; jangan pernah mengirim SQL, stack trace, schema, atau database URL ke client.

### T01.7 — Date and money utilities

Buat util terpusat untuk:
- Menghasilkan tanggal lokal kampus dari UTC `now` memakai `APP_TIMEZONE`.
- Menambah hari kalender terhadap `DATE` tanpa menggeser hari karena timezone.
- Menghitung selisih hari kalender.
- Memformat/menghitung IDR.
- Membulatkan `price × rate` ke rupiah dengan `ROUND_HALF_UP`.
- Mengubah Prisma Decimal menjadi string untuk API.

Jangan gunakan arithmetic `Date` lokal server yang bergantung pada timezone mesin. Uji tanggal yang melintasi tengah malam lokal dan pergantian bulan/tahun.

## Acceptance criteria

- `app.ts` dapat di-import Supertest tanpa port listener.
- Request yang valid memperoleh envelope yang benar; request error memperoleh format error konsisten.
- Setiap response memiliki requestId.
- Startup gagal jelas saat env wajib tidak valid.
- CORS hanya mengizinkan origin konfigurasi.
- Log tidak memuat header Authorization/cookie/password/token.
- Unit test date helper dan money helper tersedia.
