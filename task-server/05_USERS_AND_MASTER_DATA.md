# 05 — Users & Master Data Module

## Goal

Menyediakan endpoint profil pengguna yang sedang login dan read-only master data fakultas/program studi untuk form registrasi dan filter aplikasi.

## Endpoints

| Method | Path | Auth | Tujuan |
|---|---|---|---|
| GET | `/api/v1/me` | Active member | Baca profil sendiri |
| PATCH | `/api/v1/me` | Active member | Update field profil yang diizinkan |
| GET | `/api/v1/public/faculties` | Public | Daftar fakultas aktif |
| GET | `/api/v1/public/study-programs?facultyId=` | Public | Daftar prodi aktif dari fakultas tertentu |

Catatan: master endpoint dicantumkan API sebagai `/public/faculties` dan `/public/study-programs` di bawah base path `/api/v1`.

## Tasks

### T05.1 — Profile read

`GET /me` hanya mengembalikan profil user dari token aktif. Field profil berdasarkan User schema:
- id, fullName, email, phone, role, accountStatus
- faculty + study program summary bila terhubung
- cohortYear untuk mahasiswa
- studentNumber / employeeNumber sesuai role dan kebijakan output
- `emailVerifiedAt`, `lastLoginAt` hanya bila diperlukan dan diizinkan.

API spec tidak memberikan contoh response profil secara lengkap; jangan expose `passwordHash`, token, session, atau data internal.

### T05.2 — Profile update

`PATCH /me` body field yang boleh diubah pemilik akun:
- `phone`
- `avatarUrl` hanya bila upload avatar benar-benar disediakan di fase implementasi kelak
- preferensi tampilan bila disepakati dan dimodelkan

Role, accountStatus, password, email verification data, faculty, study program dan cohort year tidak boleh diubah melalui endpoint ini berdasarkan API spec. Jika stakeholder ingin perubahan akademik, itu harus menjadi flow admin/terintegrasi terpisah.

Contoh request: `{ "phone": "+6281234567890" }`.

### T05.3 — Faculty master data

- `GET /public/faculties` hanya mengembalikan data `Faculty.isActive=true`.
- Urutan response harus deterministik (misalnya name asc) dan didokumentasikan.
- Tidak ada CRUD admin faculty pada MVP.
- Seed harus berasal dari data resmi kampus yang diberikan stakeholder.

### T05.4 — Study program master data

- `GET /public/study-programs` wajib query `facultyId`.
- Hanya mengembalikan program aktif yang `facultyId`-nya sama dengan query.
- Jika faculty tidak ditemukan/nonaktif atau tidak ada, tangani sesuai standar NOT_FOUND/validasi yang konsisten.
- Tidak ada CRUD admin study program pada MVP.

### T05.5 — Profile ownership and privacy

- User hanya membaca/memperbarui dirinya dari `request.user.id`.
- Jangan menerima target `userId` untuk endpoint `/me`.
- Tidak menampilkan password hash, refresh session, token, audit internal, atau PII tidak relevan.

## Acceptance criteria

- GET `/me` hanya mengembalikan profil pemilik token.
- PATCH `/me` menerima hanya allowlist field dan menolak perubahan role/status/faculty/prodi/angkatan.
- Fakultas/prodi yang nonaktif tidak muncul di endpoint publik.
- Study programs wajib difilter dengan `facultyId`.
- Tidak ada CRUD admin untuk master data fakultas/prodi di MVP.
