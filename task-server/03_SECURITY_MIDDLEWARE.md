# 03 — Security & Middleware

## Goal

Semua request melewati middleware keamanan yang konsisten. Endpoint privat/admin tidak boleh bergantung pada proteksi UI.

## Tasks

### T03.1 — Request validation middleware

- Gunakan Zod untuk params, query dan body.
- Validasi dan normalisasi dilakukan sebelum controller.
- Reject unknown enum/sort/order; jangan pernah pass nama kolom/order SQL bebas.
- Return `400 VALIDATION_ERROR` dengan field details yang dapat ditampilkan client.
- Untuk email, trim + lowercase sebelum lookup/create. Untuk nomor telepon, normalisasi bila format memungkinkan.

### T03.2 — Access token authentication

- Access token berupa JWT dengan TTL baseline 15 menit (`expiresIn: 900`).
- Gunakan `jose` untuk sign/verify.
- `Authorization: Bearer` harus diparse ketat.
- Verifikasi signature, issuer/audience bila dikonfigurasi, expiry, dan subject.
- Setelah token valid, muat/resolve user sesuai kebijakan revocation/status yang berlaku dan isi `request.user` minimal: `id`, `role`, `accountStatus`.
- Token invalid/absent/expired -> `401 UNAUTHENTICATED`.

### T03.3 — Account state middleware

- Operasi privat ditolak bila accountStatus bukan `ACTIVE`.
- `PENDING`, `SUSPENDED`, `DISABLED` tidak dapat menggunakan endpoint member atau admin.
- Login untuk akun pending mengembalikan `403 ACCOUNT_NOT_ACTIVE`.
- Suspend/disable harus berdampak ke refresh session (revoke session milik akun) sesuai policy; detail transition dicatat di open decisions.

### T03.4 — Role middleware
 
Sediakan `requireRole('ADMIN')` dan helper role lainnya bila dibutuhkan.

Semua route `/admin/**` harus memasang urutan minimal:
1. `requireAuth`
2. `requireActiveAccount`
3. `requireRole('ADMIN')`

Lindungi juga endpoint internal yang mengubah stok/transaksi. Member hanya boleh membaca resource sendiri; pemeriksaan ownership ada di service/repository, bukan query parameter yang bisa dimanipulasi.

### T03.5 — Rate limiting

Pakai `express-rate-limit` minimal untuk:
- register
- login
- forgot password
- reset password
- verify email bila sesuai risiko
- endpoint publik analytics visit

Pisahkan limiter per jenis endpoint. Batas angka/rate window harus configurable dan disepakati operationally; jangan hardcode angka yang tidak ada di sumber. Respons limiter stabil `429 RATE_LIMITED`. Opsi Redis production lintas instance boleh ditambahkan kemudian sesuai infra.

### T03.6 — HTTP security config

- Gunakan Helmet.
- CORS allowlist dari environment; credentials hanya untuk origin eksplisit.
- Refresh cookie: `HttpOnly`, `Secure` pada production, `SameSite=Lax`; jangan menyimpan refresh token di localStorage.
- Jangan log password, access/refresh token, reset/verification token, cookie, dan secret.
- Batasi payload size dan validasi URL cover hanya scheme/host yang diizinkan berdasarkan kebijakan konfigurasi.
- Jangan menerima fingerprinting atau PII di visitor endpoint.

### T03.7 — Authorization tests

Buat test matriks minimal:
- public dapat akses katalog aktif.
- public tidak bisa akses `/me` atau `/admin`.
- mahasiswa/dosen bisa akses `/me` milik sendiri tetapi tidak data anggota lain.
- member tidak bisa route admin.
- akun PENDING/SUSPENDED/DISABLED tidak bisa operasi privat.
- ADMIN aktif bisa route admin.
- request dengan role yang diubah di client/token tidak valid tanpa sumber auth sah.

## Acceptance criteria

- Semua route privat/admin mempunyai guard eksplisit.
- Request invalid berhenti sebelum controller/service.
- Rate limit diuji dan response sesuai envelope.
- Refresh cookie memenuhi atribut keamanan.
- Tidak ada token/password pada log atau output error.
- Akses lintas user tertolak.
