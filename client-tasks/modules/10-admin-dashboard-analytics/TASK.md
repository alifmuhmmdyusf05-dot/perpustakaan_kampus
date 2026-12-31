# TASK — Admin Dashboard & Analytics

- **Modul:** `10-admin-dashboard-analytics`
- **Dependensi:** 01–04, 09.
- **Route/area:** `/admin` atau `/admin/dashboard`.
- **Status awal:** `TODO`
- **Acuan wajib:** `client-tasks/DESIGN.md`, `docs/PRD.md`, `docs/SRS.md`, `docs/API_SPEC.md`, `docs/openapi.yaml`

## 1. Tujuan

Menyajikan KPI, multi-series line chart peminjaman per fakultas, dan bar chart pengunjung sesuai rentang periode pada PRD. Dashboard harus informatif tanpa semua metrik menjadi kartu seragam.

## 2. Batas pekerjaan

**Termasuk:** seluruh file, komponen, hook, schema, state, dan test yang tercantum di dokumen ini.

**Tidak termasuk:** mengubah aturan bisnis server, menganggap route guard sebagai authorization, atau membuat endpoint baru tanpa memperbarui API specification.

## 3. File yang dibuat atau diubah

- **`client/src/features/admin-dashboard/api/dashboard.api.ts`** — KPI, loans-by-faculty, visitors endpoints.
- **`client/src/features/admin-dashboard/hooks/useDashboardKpis.ts`** — KPI query.
- **`client/src/features/admin-dashboard/hooks/useLoansByFaculty.ts`** — Range query.
- **`client/src/features/admin-dashboard/hooks/useVisitors.ts`** — Range query.
- **`client/src/features/admin-dashboard/components/KpiOverview.tsx`** — KPI group dengan hierarchy.
- **`client/src/features/admin-dashboard/components/LoansByFacultyChart.tsx`** — Multi-series line chart.
- **`client/src/features/admin-dashboard/components/VisitorBarChart.tsx`** — Visitor chart.
- **`client/src/features/admin-dashboard/components/ChartPeriodSelect.tsx`** — Period control.
- **`client/src/features/admin-dashboard/pages/AdminDashboardPage.tsx`** — Layout dashboard.

File tambahan boleh dibuat bila memang diperlukan, tetapi pertahankan pemisahan feature, UI bersama, dan API client. Jangan membuat satu file halaman raksasa.

## 4. Variabel, tipe, komponen, dan function yang harus tersedia

Implementasikan nama sesuai kebutuhan modul dan pertahankan kontrak publik berikut (nama internal boleh disesuaikan dengan pola codebase bila konsisten):

`GET /admin/dashboard/kpis`, `/admin/dashboard/loans-by-faculty?range=1w|1m|6m|1y`, `/admin/dashboard/visitors?range=1w|1m`.

**Standar implementasi:**
- Komponen React hanya mengurus tampilan dan interaksi; aturan bisnis kompleks berada pada server.
- Hook mengurus query/mutation dan state server yang relevan; hindari state duplikat untuk data yang sudah dikelola React Query.
- Form schema memakai Zod dan tipe inferred; jangan menggunakan `any`.
- Query key harus stabil dan memasukkan filter/ID yang berpengaruh pada hasil.
- Props komponen diberi tipe eksplisit; callback tidak mengirim `any` event.

## 5. Task detail — atomik dan berurutan

### 1. Buat KPI query

Tampilkan judul aktif, total/available copies, anggota aktif total/mahasiswa/dosen, dan kategori aktif.

- [ ] Selesai dan diverifikasi.
### 2. Atur hirarki KPI

Metrik utama: `activeBookTitles` (keputusan final); total/available copies dan metrik lain lebih kecil.

- [ ] Selesai dan diverifikasi.
### 3. Buat filter range line chart

Hanya menerima 1w, 1m, 6m, 1y; default 1m.

- [ ] Selesai dan diverifikasi.
### 4. Buat multi-series chart

Setiap fakultas satu series; label fakultas jelas; jangan hardcode jumlah fakultas.

- [ ] Selesai dan diverifikasi.
### 5. Tangani fakultas banyak

Legend dapat dibungkus/scroll; tooltip menyebut periode, nama fakultas, jumlah.

- [ ] Selesai dan diverifikasi.
### 6. Buat filter visitor chart

Hanya 1w atau 1m; jangan memakai filter line chart yang sama jika state harus terpisah.

- [ ] Selesai dan diverifikasi.
### 7. Buat responsive chart

Tinggi chart stabil; label axis tidak saling tabrak; mobile dapat scroll jika perlu.

- [ ] Selesai dan diverifikasi.
### 8. Tampilkan update time

Gunakan meta.asOf atau timestamp response bila tersedia.

- [ ] Selesai dan diverifikasi.
### 9. Tangani bucket nol

Render nilai nol sebagai nol, bukan menghilangkan tanggal dari grafik.

- [ ] Selesai dan diverifikasi.
### 10. Buat empty/error/loading

Skeleton untuk chart, retry lokal, empty ketika belum ada aktivitas.

- [ ] Selesai dan diverifikasi.
### 11. Sediakan ringkasan teks

Charts memiliki ringkasan atau tabel alternatif yang dapat diakses.

- [ ] Selesai dan diverifikasi.

## 6. Bagian rawan bug dan contoh implementasi

Line chart harus menerima semua bucket dari API termasuk count 0. Jangan membuat `periods` dari data fakultas pertama saja karena fakultas lain bisa mempunyai data yang berbeda atau kosong.

```tsx
const chartRows = periods.map(period => {
  const row: Record<string, string | number> = { period };
  for (const series of api.series) {
    row[series.facultyId] = series.data.find(d => d.period === period)?.count ?? 0;
  }
  return row;
});
```

Contoh di atas adalah pola minimum. Sesuaikan dengan tipe API aktual dan jangan menyalin tanpa test untuk edge case terkait.

## 7. Security & data handling

Dashboard hanya tampil untuk admin; jangan menaruh data personal peminjam di tooltip/chart. Jangan menebak fakultas dari nama atau ID client.

Tambahan wajib untuk semua modul:
- Jangan masukkan data pribadi, password, token, cookie, atau credential ke console/log/analytics.
- Jangan memakai `dangerouslySetInnerHTML` untuk data API.
- Jangan menyimpulkan bahwa tombol/menu tersembunyi berarti endpoint aman; server tetap sumber authorization.
- Jangan menyimpan state sensitif di localStorage, sessionStorage, atau persistent query cache.

## 8. Skenario pengujian minimum

KPI breakdown, all ranges, series with empty bucket, faculty count changes, visitor ranges, loading/error, chart tooltip, mobile accessibility.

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
