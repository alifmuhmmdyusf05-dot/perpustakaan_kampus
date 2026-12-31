# 04 — Auth Module

## Goal

Menyediakan registrasi anggota mahasiswa/dosen, verifikasi email, login, refresh session rotation, logout, forgot/reset password, dan keamanan credential.

## Endpoints

| Method | Path | Auth | Success |
|---|---|---|---|
| POST | `/api/v1/auth/register` | Public | 201 |
| POST | `/api/v1/auth/verify-email` | Public | 200 (response detail mengikuti implementasi envelope) |
| POST | `/api/v1/auth/login` | Public | 200 + refresh cookie |
| POST | `/api/v1/auth/refresh` | Refresh cookie | 200 + rotated cookie |
| POST | `/api/v1/auth/logout` | Refresh cookie | 200/204 sesuai standar response project; hapus cookie |
| POST | `/api/v1/auth/forgot-password` | Public | 200 generik |
| POST | `/api/v1/auth/reset-password` | Public | 200 |
| PATCH | `/api/v1/me/password` | Active member | 200 |

## Tasks

### T04.1 — Password policy

- Minimum baseline 12 karakter.
- Jangan memaksa aturan komposisi karakter yang menyulitkan tanpa alasan.
- Bila layanan pengecekan password umum/terkompromi tersedia, tolak password tersebut; layanan ini bukan dependensi wajib MVP.
- Hash menggunakan Argon2id (`argon2`).
- Jangan pernah menyimpan atau mengembalikan password plain-text.

### T04.2 — Registration

Request schema:
```json
{
  "fullName": "Nama Lengkap",
  "email": "nama@kampus.ac.id",
  "password": "Passphrase-Yang-Kuat-2026!",
  "phone": "+6281234567890",
  "role": "MAHASISWA",
  "facultyId": "fac_01",
  "studyProgramId": "prodi_01",
  "cohortYear": 2024,
  "studentNumber": "20240001"
}
```

Rules:
- Hanya `MAHASISWA` dan `DOSEN`; `ADMIN` harus ditolak pada register publik.
- Akun baru dibuat `PENDING`, tidak diberi access token.
- Validasi faculty dan study program aktif; `studyProgramId` wajib berada di `facultyId` yang dikirim.
- Mahasiswa aktif nantinya wajib punya prodi dan angkatan. Student number dipakai sesuai kebijakan kampus dan keunikan DB bila terisi.
- Untuk DOSEN, `cohortYear` dan `studentNumber` boleh null; `employeeNumber` (NIDN/NIP) opsional di MVP.
- Email dinormalisasi lowercase dan unique.
- Buat verification token random, simpan hanya hash token, kirim link melalui SMTP.
- Respons 201 tidak memuat access token:
```json
{ "data": { "userId": "usr_01", "accountStatus": "PENDING", "verificationRequired": true }, "meta": { "requestId": "req_..." } }
```

Tidak ada approval admin untuk registrasi. Tidak ada endpoint approval. Token verifikasi valid mengubah status akun menjadi ACTIVE otomatis.

### T04.3 — Email verification

- Validasi token dari request body sesuai schema yang ditetapkan service.
- Cari hash token, pastikan belum dipakai dan belum kedaluwarsa.
- Dalam DB transaction: tandai token `usedAt`, set `emailVerifiedAt`, ubah account status `PENDING -> ACTIVE`.
- Token hanya dapat digunakan sekali.
- Kirim response sukses tanpa membocorkan token.
- Masa berlaku token belum ditentukan di spesifikasi; implementasikan konfigurasi yang mudah diubah dan jangan klaim nilai default final sebelum keputusan di `17_OPEN_DECISIONS.md` disahkan.

### T04.4 — Login

Request: `{ "email": "...", "password": "..." }`.

- Normalisasi email.
- Verifikasi password terhadap Argon2id hash.
- Untuk akun tidak aktif (`PENDING`, `SUSPENDED`, `DISABLED`), kembalikan `403 ACCOUNT_NOT_ACTIVE` dengan pesan aman/instruksi menghubungi admin atau verifikasi.
- Untuk password/email salah, gunakan pesan kredensial generik agar tidak membocorkan akun.
- Untuk akun ACTIVE: buat random refresh token, simpan hash ke `RefreshSession`, set HttpOnly cookie, berikan access JWT 15 menit.
- Response:
```json
{
  "data": {
    "accessToken": "<jwt>", "tokenType": "Bearer", "expiresIn": 900,
    "user": { "id": "usr_01", "fullName": "Nama Lengkap", "email": "...", "role": "MAHASISWA", "accountStatus": "ACTIVE" }
  },
  "meta": { "requestId": "req_..." }
}
```
- Perbarui `lastLoginAt`.

### T04.5 — Refresh rotation

- Baca refresh cookie; validasi token random berdasarkan hash pada DB.
- Pastikan belum expired/revoked dan user masih ACTIVE.
- Setiap refresh memutar refresh token: revoke/tandai session lama, buat token baru, simpan hash baru dengan relasi `rotatedFromId`, set cookie baru, issue access token baru.
- Refresh token plain tidak boleh disimpan di database.
- Deteksi reuse/replay token yang sudah diputar dan revoke family/session sesuai policy security; perilaku detail perlu diuji/didokumentasikan.
- Cookie `HttpOnly`, `SameSite=Lax`, `Secure` di production. Nama/path/domain/expiry cookie harus centralized pada config.

### T04.6 — Logout

- Revokasi session berdasarkan refresh cookie yang valid.
- Hapus cookie dengan atribut path/domain yang sama seperti saat set.
- Logout harus idempotent secara perilaku; tidak membocorkan apakah token pernah valid.

### T04.7 — Forgot password

Request: `{ "email": "..." }`.

- Selalu return pesan generik: `Jika email terdaftar, instruksi reset akan dikirim.`
- Jangan ungkap apakah email terdaftar.
- Bila user ditemukan dan sesuai policy, buat random one-time token, simpan hash, expiry, kirim email link reset.
- Token plain hanya muncul pada link email; jangan log atau simpan.
- Rate-limit endpoint.

### T04.8 — Reset password

Request: `{ "token": "<one-time-token>", "newPassword": "..." }`.

- Verifikasi hash token, expiry dan status belum digunakan.
- Validasi password policy.
- Transaction: update Argon2id passwordHash, tandai token used, revoke semua refresh session user.
- Token hanya dapat dipakai sekali.
- Beri response generik sukses.

### T04.9 — Change password for authenticated member

Endpoint `PATCH /api/v1/me/password`, request:
```json
{ "currentPassword": "Password-Lama-2026!", "newPassword": "Password-Baru-2026!" }
```

- Memerlukan active account dan auth.
- Verifikasi current password.
- Hash new password Argon2id.
- Revoke semua refresh session lain setelah sukses; session saat ini boleh dipertahankan melalui rotasi baru.
- Tidak mengubah role/accountStatus/profile.

### T04.10 — Admin bootstrap integration

Auth module harus mendukung admin bootstrap yang dibuat seed/undangan admin yang sudah terautentikasi, tetapi **tidak** membuat route register publik untuk admin. Akun admin hasil seed memiliki `mustChangePassword=true` sampai mengganti password. Alur enforce `mustChangePassword` belum ditentukan penuh dalam API contract; tandai sebagai decision sebelum memblokir route lain.

## Acceptance criteria

- Register hanya menerima mahasiswa/dosen dan membuat PENDING.
- Verify email valid mengaktifkan akun satu kali.
- Login mengembalikan access JWT 900 detik dan refresh cookie secure attributes.
- Refresh selalu memutar token; token lama tidak dapat digunakan lagi.
- Forgot password tidak memungkinkan enumerasi email.
- Reset token one-time dan seluruh refresh session lama dicabut.
- Change password memerlukan password lama.
- Semua auth routes rate-limited dan tidak membocorkan credential/token di log.
