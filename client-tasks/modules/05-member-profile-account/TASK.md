# TASK — Member Profile & Account

- **Modul:** `05-member-profile-account`
- **Dependensi:** 01–04.
- **Route/area:** `/akun/profil`, `/akun/keamanan`.
- **Status awal:** `TODO`
- **Acuan wajib:** `client-tasks/DESIGN.md`, `docs/PRD.md`, `docs/SRS.md`, `docs/API_SPEC.md`, `docs/openapi.yaml`

## 1. Tujuan

Membuat halaman profil anggota untuk membaca dan mengubah nomor HP, serta mengganti password. Data identitas kampus yang tidak diizinkan server untuk diubah harus tampil read-only.

## 2. Batas pekerjaan

**Termasuk:** seluruh file, komponen, hook, schema, state, dan test yang tercantum di dokumen ini.

**Tidak termasuk:** mengubah aturan bisnis server, menganggap route guard sebagai authorization, atau membuat endpoint baru tanpa memperbarui API specification.

## 3. File yang dibuat atau diubah

- **`client/src/features/profile/api/profile.api.ts`** — GET/PATCH `/me` dan PATCH `/me/password`.
- **`client/src/features/profile/schemas/profile.schema.ts`** — Zod untuk phone/current/new password.
- **`client/src/features/profile/hooks/useProfile.ts`** — Query profile dan mutation update.
- **`client/src/features/profile/components/ProfileForm.tsx`** — Nama/email/role/fakultas/prodi/angkatan read-only; nomor HP editable.
- **`client/src/features/profile/components/ChangePasswordForm.tsx`** — Ganti password dengan current password.
- **`client/src/features/profile/pages/ProfilePage.tsx`** — Informasi akun.
- **`client/src/features/profile/pages/SecurityPage.tsx`** — Kontrol keamanan.

File tambahan boleh dibuat bila memang diperlukan, tetapi pertahankan pemisahan feature, UI bersama, dan API client. Jangan membuat satu file halaman raksasa.

## 4. Variabel, tipe, komponen, dan function yang harus tersedia

Implementasikan nama sesuai kebutuhan modul dan pertahankan kontrak publik berikut (nama internal boleh disesuaikan dengan pola codebase bila konsisten):

`GET /me`, `PATCH /me`, `PATCH /me/password`.

**Standar implementasi:**
- Komponen React hanya mengurus tampilan dan interaksi; aturan bisnis kompleks berada pada server.
- Hook mengurus query/mutation dan state server yang relevan; hindari state duplikat untuk data yang sudah dikelola React Query.
- Form schema memakai Zod dan tipe inferred; jangan menggunakan `any`.
- Query key harus stabil dan memasukkan filter/ID yang berpengaruh pada hasil.
- Props komponen diberi tipe eksplisit; callback tidak mengirim `any` event.

## 5. Task detail — atomik dan berurutan

### 1. Ambil profil

Tampilkan skeleton saat loading dan error/retry terpisah.

- [ ] Selesai dan diverifikasi.
### 2. Tandai field read-only

Email, role, fakultas, prodi, NIM, dan angkatan tidak dapat diedit jika tidak tercantum pada kontrak PATCH.

- [ ] Selesai dan diverifikasi.
### 3. Buat form nomor HP

Normalisasi spasi/tanda yang diperbolehkan dan validasi format secara konsisten.

- [ ] Selesai dan diverifikasi.
### 4. Simpan perubahan profil

Gunakan mutation; tombol loading; tampilkan nilai server hasil response, bukan hanya optimistic update.

- [ ] Selesai dan diverifikasi.
### 5. Buat form ganti password

Current password, new password, confirm new password; pastikan konfirmasi cocok.

- [ ] Selesai dan diverifikasi.
### 6. Tampilkan aturan password

Gunakan helper text singkat sebelum submit.

- [ ] Selesai dan diverifikasi.
### 7. Tangani password salah

Tampilkan error pada current password tanpa menghapus nilai aman lain.

- [ ] Selesai dan diverifikasi.
### 8. Setelah ganti password

Perbarui auth/session state sesuai response server; jangan mengasumsikan refresh token lama masih valid.

- [ ] Selesai dan diverifikasi.
### 9. Uji navigasi mobile

Form tetap terbaca tanpa kolom terlalu sempit.

- [ ] Selesai dan diverifikasi.

## 6. Bagian rawan bug dan contoh implementasi

Jangan kirim seluruh object profile hasil GET ke PATCH. Kirim allowlist field yang boleh diubah agar role/status/fakultas tidak terkirim akibat spread object.

```tsx
const payload = { phone: values.phone.trim() };
await updateProfile.mutateAsync(payload);
// Hindari: patchMe({ ...profile, ...values })
```

Contoh di atas adalah pola minimum. Sesuaikan dengan tipe API aktual dan jangan menyalin tanpa test untuk edge case terkait.

## 7. Security & data handling

Jangan menampilkan password lama/baru setelah submit. Jangan menyimpan nilai password di query cache. Data profil hanya berasal dari `/me`, bukan ID dari URL.

Tambahan wajib untuk semua modul:
- Jangan masukkan data pribadi, password, token, cookie, atau credential ke console/log/analytics.
- Jangan memakai `dangerouslySetInnerHTML` untuk data API.
- Jangan menyimpulkan bahwa tombol/menu tersembunyi berarti endpoint aman; server tetap sumber authorization.
- Jangan menyimpan state sensitif di localStorage, sessionStorage, atau persistent query cache.

## 8. Skenario pengujian minimum

Profile load, phone validation, successful update, server validation errors, read-only fields cannot be edited, wrong current password, successful password change, session handling.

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
