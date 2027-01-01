# 06 — Member Profile & Security

## Endpoints

- `GET /api/v1/me`
- `PATCH /api/v1/me`
- `PATCH /api/v1/me/password`

Member `MAHASISWA` dan `DOSEN` aktif.

## 1. Profile page `/akun/profil`

### Read
Tampilkan field profil yang tersedia: nama, email kampus, nomor HP, role, fakultas, prodi, angkatan (mahasiswa). Jangan menganggap field yang tidak ada selalu tersedia; ikuti response typed dari `/me`.

### Update
API Spec mengizinkan perubahan terbatas: `phone`, `avatarUrl` (bila upload avatar kelak tersedia), dan preferensi tampilan. Baseline MVP yang jelas: nomor HP. Jangan sediakan edit role, account status, email verification, password, fakultas, prodi, angkatan, atau identitas mahasiswa/dosen melalui profile patch.

- Tampilkan email dan data identitas yang tidak dapat diedit sebagai read-only.
- Gunakan form edit nomor HP dan PATCH `/me`.
- Setelah sukses, update cache query `/me` dan tampilkan feedback singkat.
- Error validation ditampilkan dekat field.

## 2. Security page `/akun/keamanan`

Form:
- `currentPassword`
- `newPassword`

Request `PATCH /me/password`.

- Password saat ini wajib.
- Minimum password mengikuti baseline 12 karakter.
- Jangan menampilkan password dalam log atau analytics.
- Tampilkan toggle visibility accessible.
- Submit button loading state dan disable double submit.
- Setelah sukses, beri tahu bahwa session lain dicabut; session saat ini dapat bertahan melalui rotasi baru sesuai backend.
- Jika current password salah, field-level/form alert yang relevan; jangan menghapus seluruh form bila aman.

## 3. Account status

Jika sesi gagal karena status akun `PENDING`, `SUSPENDED`, atau `DISABLED`, tampilkan pesan yang sesuai tanpa membuka data privat. Jangan membuat mekanisme aktivasi/appeal yang belum disediakan API.

## 4. Acceptance criteria

- Profil anggota hanya menampilkan data milik token aktif.
- Hanya field yang diizinkan dapat diedit.
- Password change meminta current password.
- Tidak ada password/token dalam client storage yang persisten.
- Update sukses memperbarui UI tanpa reload seluruh app.
