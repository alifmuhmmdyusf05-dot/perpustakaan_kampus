# 05 — Authentication & Account Entry

## Endpoints

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/verify-email`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `POST /api/v1/auth/forgot-password`
- `POST /api/v1/auth/reset-password`
- `GET /api/v1/public/faculties`
- `GET /api/v1/public/study-programs?facultyId=...`

## 1. Registration `/daftar`

Form untuk mahasiswa dan dosen saja.

### Shared fields
- `fullName`
- `email` (email kampus)
- `password` (minimum 12 karakter menurut baseline API)
- `phone`
- `role`: hanya `MAHASISWA` atau `DOSEN`
- `facultyId`
- `studyProgramId` sesuai aturan registrasi dan data master

### Mahasiswa
- `cohortYear` wajib untuk mahasiswa aktif.
- `studentNumber` sesuai payload API.

### Dosen
- `cohortYear` dan `studentNumber` boleh null.
- `employeeNumber` opsional sebagai identitas dosen (NIDN/NIP).

Jangan menambahkan field API yang belum disepakati. Validasi bahwa pilihan prodi berasal dari fakultas terpilih dengan fetch `GET /public/study-programs?facultyId=`. Saat fakultas berubah, reset pilihan prodi dan fetch prodi yang sesuai.

### Submit behavior
- Gunakan React Hook Form + Zod.
- Error field muncul dekat input.
- Disable submit selama request; gunakan progress label.
- Duplicate email/student number, invalid study program, atau validasi server dipetakan ke field yang sesuai jika `details[].field` tersedia.
- Success `201` tidak memberikan access token. Tampilkan confirmation bahwa akun berstatus `PENDING` dan email verifikasi perlu diselesaikan.
- Jangan otomatis mengarahkan ke dashboard/member.

## 2. Email verification `/verifikasi-email`

- Consume token dari URL/query sesuai kontrak implementasi backend.
- Panggil `POST /auth/verify-email`.
- Success: tampilkan akun telah aktif dan CTA ke login.
- Invalid/expired/already-used token: tampilkan pesan yang jujur dan langkah berikutnya. Aturan resend belum ada di endpoint yang terlihat; jangan menampilkan tombol kirim ulang sampai endpoint tersedia.
- Jangan memperlihatkan token mentah setelah selesai atau menyimpannya ke analytics.

## 3. Login `/masuk`

Request: `{ email, password }`.

Success response berisi `accessToken`, `tokenType`, `expiresIn: 900`, user (`id`, `fullName`, `email`, `role`, `accountStatus`) dan refresh cookie via Set-Cookie.

- Simpan access token hanya di memory aplikasi.
- Jangan simpan refresh token di localStorage/sessionStorage.
- Untuk request cookie, pastikan API client menggunakan `credentials: 'include'`.
- Akun status bukan ACTIVE menghasilkan `403 ACCOUNT_NOT_ACTIVE`; tampilkan pesan dan instruksi aman, bukan error teknis.
- Setelah sukses, arahkan berdasarkan intended route atau role.
- Jangan pernah mencatat password/token ke console/log/analytics.

## 4. Forgot password `/lupa-password`

Request `{ email }` ke `POST /auth/forgot-password`.

- Respons generik: “Jika email terdaftar, instruksi reset akan dikirim.”
- Jangan mengungkap apakah email terdaftar atau tidak.
- Success screen tidak boleh menyatakan email pasti terkirim ke inbox tertentu karena server sengaja membuat respons generik.

## 5. Reset password `/reset-password`

Request `{ token, newPassword }` ke `POST /auth/reset-password`.

- Token dibaca dari URL.
- Tampilkan field password baru + confirmation client-side bila digunakan; hanya kirim `newPassword` sesuai payload.
- Minimum 12 karakter mengikuti baseline API.
- Setelah sukses, arahkan ke login dengan konfirmasi session lama telah dicabut (sesuai kontrak backend).
- Token expired/used/invalid harus mendapat pesan jelas dan opsi kembali ke flow lupa password.

## 6. Logout

- Panggil `POST /auth/logout` dengan cookie refresh.
- Clear access token di memory dan seluruh query cache user-specific.
- Bila network error, bersihkan client state secara fail-safe; jangan mempertahankan data privat pada UI setelah user memilih logout.
- Redirect ke homepage/login.

## 7. Error code mapping

Tangani paling tidak `VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `ACCOUNT_NOT_ACTIVE`, `CONFLICT`, `RATE_LIMITED`, `INTERNAL_ERROR`.

## 8. Acceptance criteria

- Role Admin tidak tersedia di registrasi.
- Flow mahasiswa dan dosen menampilkan field yang benar.
- Fakultas/prodi dependent selection tervalidasi.
- Akun pending tidak dapat masuk route privat.
- Login menggunakan access token memory dan refresh HttpOnly cookie.
- Forgot password memakai copy generik.
- Token reset/verifikasi tidak dicatat ke telemetry.
- Error feedback jelas, tidak menghapus nilai form secara tidak perlu.
