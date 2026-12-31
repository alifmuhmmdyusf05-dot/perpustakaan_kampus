# TASK — Admin Member Management

- **Modul:** `11-admin-member-management`
- **Dependensi:** 01–04, 09.
- **Route/area:** `/admin/anggota`, `/admin/anggota/:memberId`.
- **Status awal:** `TODO`
- **Acuan wajib:** `client-tasks/DESIGN.md`, `docs/PRD.md`, `docs/SRS.md`, `docs/API_SPEC.md`, `docs/openapi.yaml`

## 1. Tujuan

Membuat daftar anggota, filter/search, detail anggota, perubahan status akun, dan aksi memulai reset password. UI tidak boleh menampilkan password pengguna.

## 2. Batas pekerjaan

**Termasuk:** seluruh file, komponen, hook, schema, state, dan test yang tercantum di dokumen ini.

**Tidak termasuk:** mengubah aturan bisnis server, menganggap route guard sebagai authorization, atau membuat endpoint baru tanpa memperbarui API specification.

## 3. File yang dibuat atau diubah

- **`client/src/features/admin-members/api/admin-members.api.ts`** — List/detail/status/reset requests.
- **`client/src/features/admin-members/hooks/useAdminMembers.ts`** — Query filters and pagination.
- **`client/src/features/admin-members/components/MemberTable.tsx`** — Daftar anggota.
- **`client/src/features/admin-members/components/MemberFilters.tsx`** — Search, role, fakultas, prodi, angkatan, status.
- **`client/src/features/admin-members/components/MemberStatusDialog.tsx`** — Konfirmasi aktif/suspend.
- **`client/src/features/admin-members/components/ResetPasswordDialog.tsx`** — Konfirmasi kirim reset link.
- **`client/src/features/admin-members/pages/MembersPage.tsx`** — Daftar anggota.
- **`client/src/features/admin-members/pages/MemberDetailPage.tsx`** — Detail anggota.

File tambahan boleh dibuat bila memang diperlukan, tetapi pertahankan pemisahan feature, UI bersama, dan API client. Jangan membuat satu file halaman raksasa.

## 4. Variabel, tipe, komponen, dan function yang harus tersedia

Implementasikan nama sesuai kebutuhan modul dan pertahankan kontrak publik berikut (nama internal boleh disesuaikan dengan pola codebase bila konsisten):

Gunakan endpoint admin anggota yang tercantum di `docs/API_SPEC.md` dan `docs/openapi.yaml` untuk list/detail/status/reset.

**Standar implementasi:**
- Komponen React hanya mengurus tampilan dan interaksi; aturan bisnis kompleks berada pada server.
- Hook mengurus query/mutation dan state server yang relevan; hindari state duplikat untuk data yang sudah dikelola React Query.
- Form schema memakai Zod dan tipe inferred; jangan menggunakan `any`.
- Query key harus stabil dan memasukkan filter/ID yang berpengaruh pada hasil.
- Props komponen diberi tipe eksplisit; callback tidak mengirim `any` event.

## 5. Task detail — atomik dan berurutan

### 1. Buat table view

Kolom nama, email, role, fakultas/prodi, angkatan bila mahasiswa, status.

- [ ] Selesai dan diverifikasi.
### 2. Buat search

Search nama/email/nomor anggota dengan debounce ringan atau submit.

- [ ] Selesai dan diverifikasi.
### 3. Buat filter gabungan

Role, fakultas, prodi, cohortYear, accountStatus dapat digunakan bersamaan.

- [ ] Selesai dan diverifikasi.
### 4. Buat pagination

Meta API menjadi sumber total halaman.

- [ ] Selesai dan diverifikasi.
### 5. Buat detail anggota

Tampilkan profil dan ringkasan pinjaman sesuai data API.

- [ ] Selesai dan diverifikasi.
### 6. Buat status dialog

Perlihatkan aksi yang akan dilakukan, alasan jika endpoint mensyaratkan, dan state pending.

- [ ] Selesai dan diverifikasi.
### 7. Buat reset password dialog

Copy menyatakan sistem mengirim tautan reset, bukan menampilkan password baru.

- [ ] Selesai dan diverifikasi.
### 8. Cegah double action

Disable tombol selama mutation berlangsung.

- [ ] Selesai dan diverifikasi.
### 9. Invalidasi query

Setelah status berubah/reset dimulai, refresh data anggota yang relevan.

- [ ] Selesai dan diverifikasi.
### 10. Responsive table

Di mobile, ubah ke list/card summary atau scroll table dengan petunjuk.

- [ ] Selesai dan diverifikasi.

## 6. Bagian rawan bug dan contoh implementasi

Jangan menganggap request reset password berarti password telah diganti. Response biasanya hanya menyatakan proses reset dimulai; tampilkan pesan yang tepat.

```tsx
const result = await startPasswordReset(memberId);
showToast({
  title: "Instruksi reset dikirim",
  description: result.message ?? "Jika alamat terdaftar, instruksi reset akan dikirim."
});
```

Contoh di atas adalah pola minimum. Sesuaikan dengan tipe API aktual dan jangan menyalin tanpa test untuk edge case terkait.

## 7. Security & data handling

Jangan render password/hash/token reset. Hanya admin yang mendapat akses endpoint ini; route guard hanya UX. Jangan membiarkan user mengirim role/status melalui edit profil anggota yang tidak diizinkan.

Tambahan wajib untuk semua modul:
- Jangan masukkan data pribadi, password, token, cookie, atau credential ke console/log/analytics.
- Jangan memakai `dangerouslySetInnerHTML` untuk data API.
- Jangan menyimpulkan bahwa tombol/menu tersembunyi berarti endpoint aman; server tetap sumber authorization.
- Jangan menyimpan state sensitif di localStorage, sessionStorage, atau persistent query cache.

## 8. Skenario pengujian minimum

Search/filter combination, pagination, status suspend/activate, confirmation cancel/confirm, reset password message, no password field, mobile list.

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
