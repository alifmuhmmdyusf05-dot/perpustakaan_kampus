# TASK — App Shell & Routing

- **Modul:** `02-app-shell-routing`
- **Dependensi:** 00, 01.
- **Route/area:** `/`, `/katalog`, `/buku/:bookId`, `/login`, `/registrasi`, `/akun/*`, `/admin/*`, `/403`, `*`.
- **Status awal:** `TODO`
- **Acuan wajib:** `client-tasks/DESIGN.md`, `docs/PRD.md`, `docs/SRS.md`, `docs/API_SPEC.md`, `docs/openapi.yaml`

## 1. Tujuan

Membangun navigasi aplikasi dan shell terpisah untuk publik, anggota, dan admin. Route guard hanya untuk pengalaman UI; authorization sesungguhnya tetap dilakukan server.

## 2. Batas pekerjaan

**Termasuk:** seluruh file, komponen, hook, schema, state, dan test yang tercantum di dokumen ini.

**Tidak termasuk:** mengubah aturan bisnis server, menganggap route guard sebagai authorization, atau membuat endpoint baru tanpa memperbarui API specification.

## 3. File yang dibuat atau diubah

- **`client/src/app/router.tsx`** — Daftar route dan lazy page imports.
- **`client/src/app/App.tsx`** — Root router dan global providers.
- **`client/src/components/layout/PublicLayout.tsx`** — Header/footer untuk halaman publik.
- **`client/src/components/layout/MemberLayout.tsx`** — Navigasi area anggota.
- **`client/src/components/layout/AdminLayout.tsx`** — Sidebar, header konteks, area konten admin.
- **`client/src/components/layout/MobileAdminDrawer.tsx`** — Navigasi admin pada viewport kecil.
- **`client/src/components/navigation/ProtectedRoute.tsx`** — Menunggu auth hydration lalu memutus akses UI.
- **`client/src/components/navigation/RoleRoute.tsx`** — Mengarahkan role yang tidak cocok ke halaman aman.
- **`client/src/pages/NotFoundPage.tsx`** — 404.
- **`client/src/pages/ForbiddenPage.tsx`** — 403.

File tambahan boleh dibuat bila memang diperlukan, tetapi pertahankan pemisahan feature, UI bersama, dan API client. Jangan membuat satu file halaman raksasa.

## 4. Variabel, tipe, komponen, dan function yang harus tersedia

Implementasikan nama sesuai kebutuhan modul dan pertahankan kontrak publik berikut (nama internal boleh disesuaikan dengan pola codebase bila konsisten):

`GET /api/v1/me` dipakai nanti oleh auth bootstrap; modul ini dapat menggunakan mock auth context sementara, jangan menganggap role dari localStorage dapat dipercaya.

**Standar implementasi:**
- Komponen React hanya mengurus tampilan dan interaksi; aturan bisnis kompleks berada pada server.
- Hook mengurus query/mutation dan state server yang relevan; hindari state duplikat untuk data yang sudah dikelola React Query.
- Form schema memakai Zod dan tipe inferred; jangan menggunakan `any`.
- Query key harus stabil dan memasukkan filter/ID yang berpengaruh pada hasil.
- Props komponen diberi tipe eksplisit; callback tidak mengirim `any` event.

## 5. Task detail — atomik dan berurutan

### 1. Buat definisi route terpusat

Daftarkan seluruh path secara eksplisit dan gunakan nama route yang konsisten.

- [ ] Selesai dan diverifikasi.
### 2. Buat PublicLayout

Navigasi katalog dan login; header tidak menutupi konten pada mobile.

- [ ] Selesai dan diverifikasi.
### 3. Buat MemberLayout

Navigasi profil dan pinjaman; tampilkan identitas ringkas tanpa membocorkan data pada cache publik.

- [ ] Selesai dan diverifikasi.
### 4. Buat AdminLayout

Sidebar desktop, header halaman, breadcrumb seperlunya, dan menu drawer mobile.

- [ ] Selesai dan diverifikasi.
### 5. Buat route guard UI

Saat auth masih loading tampilkan skeleton; jangan flicker menampilkan login lalu halaman privat.

- [ ] Selesai dan diverifikasi.
### 6. Buat role guard UI

Jika role bukan ADMIN, arahkan ke 403 atau area sesuai role; jangan render halaman admin sekejap.

- [ ] Selesai dan diverifikasi.
### 7. Buat 404 dan 403

Berikan jalan kembali ke katalog atau halaman yang diizinkan.

- [ ] Selesai dan diverifikasi.
### 8. Buat lazy route

Pisahkan bundle halaman admin dari halaman publik bila memungkinkan.

- [ ] Selesai dan diverifikasi.
### 9. Uji deep link

Refresh pada `/admin/anggota` harus memuat route yang sama, bukan 404 dari client router.

- [ ] Selesai dan diverifikasi.
### 10. Uji nav aktif

Menu aktif mengikuti route dan tidak hanya bergantung pada klik terakhir.

- [ ] Selesai dan diverifikasi.

## 6. Bagian rawan bug dan contoh implementasi

Jangan menggunakan state role yang belum selesai dimuat untuk memutuskan redirect. Guard harus memiliki tiga state: loading, authenticated/authorized, dan denied.

```tsx
if (auth.status === "loading") return <RouteSkeleton />;
if (auth.status === "anonymous") {
  return <Navigate to="/login" replace state={{ from: location.pathname }} />;
}
if (!allowedRoles.includes(auth.user.role)) {
  return <Navigate to="/403" replace />;
}
return <Outlet />;
```

Contoh di atas adalah pola minimum. Sesuaikan dengan tipe API aktual dan jangan menyalin tanpa test untuk edge case terkait.

## 7. Security & data handling

Route guard bukan security boundary. Jangan memasukkan access token/refresh token ke URL. Setelah redirect login, validasi tujuan redirect agar hanya path internal yang diterima.

Tambahan wajib untuk semua modul:
- Jangan masukkan data pribadi, password, token, cookie, atau credential ke console/log/analytics.
- Jangan memakai `dangerouslySetInnerHTML` untuk data API.
- Jangan menyimpulkan bahwa tombol/menu tersembunyi berarti endpoint aman; server tetap sumber authorization.
- Jangan menyimpan state sensitif di localStorage, sessionStorage, atau persistent query cache.

## 8. Skenario pengujian minimum

E2E akses route publik, anggota tanpa login, admin oleh mahasiswa, deep-link refresh, back/forward browser, dan mobile drawer.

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
