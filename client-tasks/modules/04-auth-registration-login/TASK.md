# TASK — Authentication & Registration UI

- **Modul:** `04-auth-registration-login`
- **Dependensi:** 01, 02, 03. Server auth module siap untuk integrasi.
- **Route/area:** `/login`, `/registrasi`, `/lupa-password`, `/reset-password`, `/verifikasi-email`.
- **Status awal:** `TODO`
- **Acuan wajib:** `client-tasks/DESIGN.md`, `docs/PRD.md`, `docs/SRS.md`, `docs/API_SPEC.md`, `docs/openapi.yaml`

## 1. Tujuan

Membuat alur registrasi mahasiswa/dosen, verifikasi email, login, forgot/reset password, logout, dan hydration sesi. UI harus menjelaskan status akun pending dengan bahasa sederhana.

## 2. Batas pekerjaan

**Termasuk:** seluruh file, komponen, hook, schema, state, dan test yang tercantum di dokumen ini.

**Tidak termasuk:** mengubah aturan bisnis server, menganggap route guard sebagai authorization, atau membuat endpoint baru tanpa memperbarui API specification.

## 3. File yang dibuat atau diubah

- **`client/src/features/auth/api/auth.api.ts`** — register/login/verify/forgot/reset/refresh/logout calls.
- **`client/src/features/auth/schemas/auth.schema.ts`** — Zod schemas request dan form.
- **`client/src/features/auth/hooks/useAuth.ts`** — Mutation dan state auth.
- **`client/src/features/auth/components/LoginForm.tsx`** — Form login.
- **`client/src/features/auth/components/RegisterForm.tsx`** — Form registrasi dengan role conditional.
- **`client/src/features/auth/components/PasswordField.tsx`** — Show/hide password.
- **`client/src/features/auth/components/AuthStatusNotice.tsx`** — Pending, verification, success, error notice.
- **`client/src/features/auth/pages/LoginPage.tsx`** — Halaman login.
- **`client/src/features/auth/pages/RegisterPage.tsx`** — Halaman registrasi.
- **`client/src/features/auth/pages/PasswordRecoveryPages.tsx`** — Forgot/reset/verification state.
- **`client/src/features/auth/auth.types.ts`** — User DTO dan auth state.

File tambahan boleh dibuat bila memang diperlukan, tetapi pertahankan pemisahan feature, UI bersama, dan API client. Jangan membuat satu file halaman raksasa.

## 4. Variabel, tipe, komponen, dan function yang harus tersedia

Implementasikan nama sesuai kebutuhan modul dan pertahankan kontrak publik berikut (nama internal boleh disesuaikan dengan pola codebase bila konsisten):

`POST /auth/register`, `/auth/verify-email`, `/auth/login`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/refresh`, `/auth/logout`, `GET /me`.

**Standar implementasi:**
- Komponen React hanya mengurus tampilan dan interaksi; aturan bisnis kompleks berada pada server.
- Hook mengurus query/mutation dan state server yang relevan; hindari state duplikat untuk data yang sudah dikelola React Query.
- Form schema memakai Zod dan tipe inferred; jangan menggunakan `any`.
- Query key harus stabil dan memasukkan filter/ID yang berpengaruh pada hasil.
- Props komponen diberi tipe eksplisit; callback tidak mengirim `any` event.

## 5. Task detail — atomik dan berurutan

### 1. Buat schema form

Validasi email, password minimum 12 karakter, nomor HP, role MAHASISWA/DOSEN, fakultas/prodi, dan angkatan mahasiswa.

- [ ] Selesai dan diverifikasi.
### 2. Tampilkan field sesuai role

Mahasiswa meminta NIM dan angkatan; dosen meminta `employeeNumber` (NIDN/NIP, opsional) dan tidak melihat field angkatan/NIM.

- [ ] Selesai dan diverifikasi.
### 3. Jangan tampilkan role admin

Pilihan registrasi publik hanya MAHASISWA dan DOSEN.

- [ ] Selesai dan diverifikasi.
### 4. Buat PasswordField

Toggle visibility tidak menghapus/mengubah nilai dan memiliki accessible label.

- [ ] Selesai dan diverifikasi.
### 5. Implementasikan register mutation

Tombol loading, cegah double submit, dan tampilkan status PENDING/verification required dari API. Setelah verifikasi email, akun otomatis ACTIVE; tidak ada approval admin.

- [ ] Selesai dan diverifikasi.
### 6. Implementasikan login mutation

Simpan access token hanya ke memory; user dan role berasal dari response server.

- [ ] Selesai dan diverifikasi.
### 7. Buat forgot password

Tampilkan pesan generik dari server; jangan menyatakan email tidak terdaftar.

- [ ] Selesai dan diverifikasi.
### 8. Buat reset password

Ambil token dari query string hanya untuk submit sekali; jangan menyimpan token di analytics/log; hapus token dari URL setelah selesai.

- [ ] Selesai dan diverifikasi.
### 9. Buat verification screen

Tangani token valid, invalid, expired, dan sukses tanpa menampilkan detail rahasia.

- [ ] Selesai dan diverifikasi.
### 10. Hydrate session

Saat aplikasi mulai, coba endpoint refresh dengan cookie; jika gagal, state anonymous.

- [ ] Selesai dan diverifikasi.
### 11. Logout

Panggil server logout, clear access token, reset query cache sensitif, lalu arahkan ke katalog.

- [ ] Selesai dan diverifikasi.
### 12. Tangani akun nonaktif

Untuk ACCOUNT_NOT_ACTIVE tampilkan instruksi yang sesuai, bukan retry login tanpa batas.

- [ ] Selesai dan diverifikasi.

## 6. Bagian rawan bug dan contoh implementasi

Form role mahasiswa/dosen memakai field conditional. Jangan menyisakan field angkatan/NIM yang tersembunyi tetapi masih terkirim saat role berubah.

```tsx
const payload = values.role === "MAHASISWA"
  ? { ...common, role: values.role, studentNumber: values.studentNumber, cohortYear: values.cohortYear }
  : { ...common, role: values.role, studentNumber: undefined, cohortYear: undefined };
// Server tetap memvalidasi role dan relasi fakultas/prodi.
```

Contoh di atas adalah pola minimum. Sesuaikan dengan tipe API aktual dan jangan menyalin tanpa test untuk edge case terkait.

## 7. Security & data handling

Jangan simpan password di state global/persisted cache. Jangan log payload form. Jangan mengandalkan validasi client untuk role admin atau status akun. Token reset tidak boleh dikirim ke analytics.

Tambahan wajib untuk semua modul:
- Jangan masukkan data pribadi, password, token, cookie, atau credential ke console/log/analytics.
- Jangan memakai `dangerouslySetInnerHTML` untuk data API.
- Jangan menyimpulkan bahwa tombol/menu tersembunyi berarti endpoint aman; server tetap sumber authorization.
- Jangan menyimpan state sensitif di localStorage, sessionStorage, atau persistent query cache.

## 8. Skenario pengujian minimum

Register dua role, tidak ada opsi admin, conditional fields, password toggle, login sukses/gagal, forgot message generik, reset token expired, refresh hydration, logout cache cleanup.

## 9. Syarat task selesai (Definition of Done)

- [ ] Semua task atomik pada Bagian 5 sudah selesai dan dicentang.
- [ ] Semua file/komponen/hook/schema utama tersedia dan tidak menumpuk banyak tanggung jawab dalam satu file.
- [ ] TypeScript strict lolos tanpa `any` yang tidak beralasan.
- [ ] Loading, empty, error, disabled, dan success state yang relevan sudah ditangani.
- [ ] Security/data handling pada Bagian 7 dipenuhi.
- [ ] Skenario pengujian minimum lulus.
- [ ] Tidak ada error console, React key warning, atau request berulang akibat render yang tidak terkendali.
- [ ] Layout diuji minimal pada mobile 390 px dan desktop 1440 px; halaman admin juga diuji tablet.
- [ ] Hasil visual ditinjau terhadap `client-tasks/DESIGN.md`.
- [ ] `pnpm lint`, `pnpm typecheck`, test terkait, dan `pnpm build` lulus.

**Kriteria modul dapat di-review:** developer dapat mendemokan alur end-to-end modul ini, menjelaskan state loading/error/success, dan menunjukkan test yang membuktikan perilaku utamanya.
