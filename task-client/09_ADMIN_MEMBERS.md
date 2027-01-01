# 09 — Admin Members

## Endpoints

- `GET /api/v1/admin/members`
- `GET /api/v1/admin/members/:userId`
- `PATCH /api/v1/admin/members/:userId/status`
- `POST /api/v1/admin/members/:userId/password-reset`

## 1. Member list `/admin/anggota`

Search `q` nama/email/nomor anggota. Filters:
- `role`
- `facultyId`
- `studyProgramId`
- `cohortYear`
- `accountStatus`
- `page`, `limit`, `sort`, `order`

Semua filter harus dikombinasikan dengan AND (sesuai API contract); search `q` mencari lintas field menurut backend. Pertahankan filter pada URL.

Tampilan table desktop dan structured list mobile. Informasi ringkas: nama, email, role, fakultas/prodi jika tersedia, cohort untuk mahasiswa, status. Jangan menampilkan informasi sensitif seperti password hash/token.

## 2. Member detail

Tampilkan profil dan ringkasan pinjaman. Response shape detail mengikuti DTO backend. Jangan membangun angka ringkasan sendiri dari halaman paginated daftar anggota.

## 3. Activate/suspend

Body status: `{ accountStatus, reason }`.

- Admin dapat mengaktifkan/menangguhkan akun sesuai PRD.
- Aksi membutuhkan confirmation dialog yang menyebut konsekuensi akses akun.
- Alasan wajib sesuai contract.
- Setelah success, invalidate list/detail query dan tampilkan feedback.
- Tampilkan status baru dari response server.
- Jangan membuat status `PENDING` menjadi aktif dengan PATCH bila backend/flow tidak mendukung; aktivasi registrasi publik dilakukan oleh email verification endpoint.

## 4. Password reset initiation

Body `{ delivery: 'EMAIL' }`.

- Dialog konfirmasi ringan; jangan minta admin memasukkan password baru.
- Server mengirim link/token ke email akun dan tidak mengembalikan token.
- Copy hasil harus netral: permintaan reset diproses, bukan mengumumkan detail token.
- Jangan menampilkan input password atau token di UI admin.

## 5. Permissions and error behavior

- Halaman hanya untuk ADMIN.
- 403: forbidden page/alert.
- 404: anggota tidak ditemukan.
- 409/422: konflik atau pelanggaran aturan bisnis, tampilkan pesan yang aman.
- Simpan filter URL ketika kembali dari detail.

## 6. Acceptance criteria

- Search/filter dapat digabung.
- Pagination/sort server-side.
- Detail memuat profil dan ringkasan pinjaman.
- Status change membutuhkan alasan dan konfirmasi.
- Reset hanya mengirim email dan tidak mengatur password admin.
- Tidak ada data password/token yang tampil.
