# 06 — Members Admin Module

## Goal

Memungkinkan admin melihat, menelusuri dan mengelola status akun anggota, melihat ringkasan pinjaman, serta menginisiasi reset password via email tanpa pernah mengetahui atau menentukan password baru anggota.

## Endpoints

| Method | Path | Auth |
|---|---|---|
| GET | `/api/v1/admin/members` | ADMIN aktif |
| GET | `/api/v1/admin/members/:userId` | ADMIN aktif |
| PATCH | `/api/v1/admin/members/:userId/status` | ADMIN aktif |
| POST | `/api/v1/admin/members/:userId/password-reset` | ADMIN aktif |

## Tasks

### T06.1 — Member list and search

Query:
- `q`: search nama, email, nomor anggota (studentNumber/employeeNumber sesuai identitas).
- `role`: role member.
- `facultyId`
- `studyProgramId`
- `cohortYear`
- `accountStatus`
- `page`, `limit`, `sort`, `order`

Behavior:
- Search antar-field menggunakan OR; filter berbeda digabung AND.
- Pagination server-side default page 1, limit 20, max 100.
- Sort field allowlist; jangan expose SQL sort input bebas.
- Daftar anggota tidak boleh memasukkan passwordHash/token/session.
- Default include anggota yang tidak di-soft-delete; status dapat mencakup PENDING/ACTIVE/SUSPENDED/DISABLED sesuai filter.

### T06.2 — Member detail

`GET /admin/members/:userId` menampilkan data profil dan ringkasan pinjaman sebagaimana PRD.

Ringkasan minimum yang relevan:
- identitas dan status akun
- fakultas/prodi/angkatan
- hitungan pinjaman aktif/overdue/returned atau data ringkasan yang disepakati
- jangan mengeluarkan token/hash/session

Detail struktur response belum didefinisikan lengkap pada API spec. Bentuk DTO harus ditetapkan konsisten dan keputusan tambahan dicatat.

### T06.3 — Account status update

Request contoh:
```json
{ "accountStatus": "SUSPENDED", "reason": "Keanggotaan perlu diverifikasi ulang." }
```

- Hanya admin aktif.
- `reason` wajib untuk status update yang berdampak (minimal suspend); alasan dicatat di audit log.
- Endpoint patch hanya boleh mengubah accountStatus melalui allowlist yang disepakati. PRD menyebut aktivasi/penangguhan; enum database juga memiliki PENDING dan DISABLED. Tetapkan transisi yang diperbolehkan sebelum menerima semua enum (lihat open decisions).
- Perubahan status harus transaction + audit.
- Ketika user menjadi SUSPENDED/DISABLED, cegah login/refresh dan tentukan pencabutan refresh session secara eksplisit.
- Jangan mengizinkan admin mengubah role anggota melalui endpoint status.

### T06.4 — Admin initiated password reset

Request:
```json
{ "delivery": "EMAIL" }
```

- Endpoint mengirim email reset password kepada email yang terdaftar.
- Response hanya menyatakan proses dimulai; jangan mengirim token atau URL reset pada response.
- Admin tidak boleh membaca password, menetapkan password, atau memperoleh token.
- Setiap pemicu reset admin harus tercatat di AuditLog.
- Jangan mengungkap token pada logs.

### T06.5 — Audit events

Minimal catat:
- `MEMBER_STATUS_CHANGED` / `MEMBER_SUSPEND` / `MEMBER_ACTIVATE` sesuai action naming konsisten.
- `MEMBER_PASSWORD_RESET_REQUESTED`.
Simpan actor admin, role, target User, before/after yang sudah disaring, reason, requestId, timestamp.

## Authorization

- Semua route requireAuth + requireActiveAccount + requireRole ADMIN.
- Member tidak boleh mengakses `/admin/members`.
- Admin tidak boleh melihat passwordHash/token. Detail resource yang tidak ditemukan boleh tetap 404 tanpa mengungkap keberadaan target yang dilarang.

## Acceptance criteria

- Search nama/email/member number bekerja.
- Semua filter dapat digunakan bersamaan.
- Pagination dan sorting server-side.
- Detail menampilkan profil serta ringkasan pinjaman tanpa credential.
- Status akun hanya berubah melalui transisi yang diizinkan.
- Password reset admin hanya mengirim link melalui email, tidak mengembalikan token.
- Perubahan status dan reset request masuk audit log.
