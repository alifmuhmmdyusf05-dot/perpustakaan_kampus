# TASK — Admin Workspace Shell

- **Modul:** `09-admin-shell`
- **Dependensi:** 01–04.
- **Route/area:** `/admin/*` layout parent.
- **Status awal:** `TODO`
- **Acuan wajib:** `client-tasks/DESIGN.md`, `docs/PRD.md`, `docs/SRS.md`, `docs/API_SPEC.md`, `docs/openapi.yaml`

## 1. Tujuan

Membangun kerangka kerja admin yang efisien: sidebar desktop, drawer mobile, header halaman, breadcrumb yang tidak berlebihan, dan tempat untuk konten operasional.

## 2. Batas pekerjaan

**Termasuk:** seluruh file, komponen, hook, schema, state, dan test yang tercantum di dokumen ini.

**Tidak termasuk:** mengubah aturan bisnis server, menganggap route guard sebagai authorization, atau membuat endpoint baru tanpa memperbarui API specification.

## 3. File yang dibuat atau diubah

- **`client/src/features/admin/layout/AdminSidebar.tsx`** — Navigasi utama admin.
- **`client/src/features/admin/layout/AdminHeader.tsx`** — Judul/aksi kontekstual dan menu akun.
- **`client/src/features/admin/layout/AdminLayout.tsx`** — Shell admin.
- **`client/src/features/admin/layout/AdminMobileNav.tsx`** — Drawer mobile.
- **`client/src/features/admin/navigation/admin-navigation.ts`** — Konfigurasi label/path/icon.
- **`client/src/components/layout/PageHeader.tsx`** — Header halaman reusable.
- **`client/src/components/ui/FilterBar.tsx`** — Toolbar filter reusable.

File tambahan boleh dibuat bila memang diperlukan, tetapi pertahankan pemisahan feature, UI bersama, dan API client. Jangan membuat satu file halaman raksasa.

## 4. Variabel, tipe, komponen, dan function yang harus tersedia

Implementasikan nama sesuai kebutuhan modul dan pertahankan kontrak publik berikut (nama internal boleh disesuaikan dengan pola codebase bila konsisten):

Menggunakan auth user dari auth context; tidak mengelola RBAC server.

**Standar implementasi:**
- Komponen React hanya mengurus tampilan dan interaksi; aturan bisnis kompleks berada pada server.
- Hook mengurus query/mutation dan state server yang relevan; hindari state duplikat untuk data yang sudah dikelola React Query.
- Form schema memakai Zod dan tipe inferred; jangan menggunakan `any`.
- Query key harus stabil dan memasukkan filter/ID yang berpengaruh pada hasil.
- Props komponen diberi tipe eksplisit; callback tidak mengirim `any` event.

## 5. Task detail — atomik dan berurutan

### 1. Rancang daftar navigasi

Kelompokkan Dashboard, Anggota, Koleksi, Transaksi, dan Riwayat dengan label sederhana.

- [ ] Selesai dan diverifikasi.
### 2. Gunakan satu active route logic

Menu aktif berdasarkan route match, bukan index array.

- [ ] Selesai dan diverifikasi.
### 3. Buat sidebar desktop

Lebar konsisten, teks terbaca, menu tidak terlalu padat.

- [ ] Selesai dan diverifikasi.
### 4. Buat drawer mobile

Buka/tutup dengan tombol, Escape, outside click yang aman, dan restore focus.

- [ ] Selesai dan diverifikasi.
### 5. Buat header kontekstual

Tampilkan title sesuai halaman dan user menu; jangan duplikasi title di sidebar.

- [ ] Selesai dan diverifikasi.
### 6. Buat PageHeader

Title, description, optional breadcrumb/action slot.

- [ ] Selesai dan diverifikasi.
### 7. Buat FilterBar

Mendukung filter ringkas, reset, dan active filter summary.

- [ ] Selesai dan diverifikasi.
### 8. Buat nav keyboard

Tab, Enter, Space, focus visible; gunakan nav landmark.

- [ ] Selesai dan diverifikasi.
### 9. Tampilkan role/user ringkas

Nama/role dari session API, tanpa data pribadi yang tidak perlu.

- [ ] Selesai dan diverifikasi.

## 6. Bagian rawan bug dan contoh implementasi

Drawer mobile yang tidak mengunci fokus dapat membuat keyboard pengguna berpindah ke konten di belakang overlay. Gunakan primitive dialog/drawer accessible.

```tsx
const isActive = (pathname: string, itemPath: string) =>
  itemPath === "/admin"
    ? pathname === itemPath
    : pathname === itemPath || pathname.startsWith(`${itemPath}/`);
```

Contoh di atas adalah pola minimum. Sesuaikan dengan tipe API aktual dan jangan menyalin tanpa test untuk edge case terkait.

## 7. Security & data handling

Jangan menyembunyikan menu admin sebagai satu-satunya kontrol akses. Semua endpoint admin harus tetap ditolak server jika role bukan ADMIN.

Tambahan wajib untuk semua modul:
- Jangan masukkan data pribadi, password, token, cookie, atau credential ke console/log/analytics.
- Jangan memakai `dangerouslySetInnerHTML` untuk data API.
- Jangan menyimpulkan bahwa tombol/menu tersembunyi berarti endpoint aman; server tetap sumber authorization.
- Jangan menyimpan state sensitif di localStorage, sessionStorage, atau persistent query cache.

## 8. Skenario pengujian minimum

Admin route shell, active state nested route, mobile drawer keyboard, Escape close, focus restore, responsive sidebar collapse.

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
