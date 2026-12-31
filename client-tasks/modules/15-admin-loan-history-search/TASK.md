# TASK — Admin Loan History & Advanced Filters

- **Modul:** `15-admin-loan-history-search`
- **Dependensi:** 01–04, 09, 12–14.
- **Route/area:** `/admin/riwayat-peminjaman`.
- **Status awal:** `TODO`
- **Acuan wajib:** `client-tasks/DESIGN.md`, `docs/PRD.md`, `docs/SRS.md`, `docs/API_SPEC.md`, `docs/openapi.yaml`

## 1. Tujuan

Membuat pencarian dan filter riwayat transaksi admin berdasarkan kategori, nama/judul buku, nama peminjam, nama admin, angkatan, prodi, fakultas, role, dan status. Kombinasi filter harus bisa dipertahankan di URL.

## 2. Batas pekerjaan

**Termasuk:** seluruh file, komponen, hook, schema, state, dan test yang tercantum di dokumen ini.

**Tidak termasuk:** mengubah aturan bisnis server, menganggap route guard sebagai authorization, atau membuat endpoint baru tanpa memperbarui API specification.

## 3. File yang dibuat atau diubah

- **`client/src/features/admin-history/api/admin-history.api.ts`** — GET admin loans history.
- **`client/src/features/admin-history/hooks/useLoanHistory.ts`** — Query filters/page/sort.
- **`client/src/features/admin-history/hooks/useHistorySearchParams.ts`** — URL filters parser/serializer.
- **`client/src/features/admin-history/components/HistorySearch.tsx`** — Search fields.
- **`client/src/features/admin-history/components/HistoryFilters.tsx`** — Program/faculty/role/status/cohort.
- **`client/src/features/admin-history/components/HistoryTable.tsx`** — History table.
- **`client/src/features/admin-history/pages/AdminLoanHistoryPage.tsx`** — History workspace.

File tambahan boleh dibuat bila memang diperlukan, tetapi pertahankan pemisahan feature, UI bersama, dan API client. Jangan membuat satu file halaman raksasa.

## 4. Variabel, tipe, komponen, dan function yang harus tersedia

Implementasikan nama sesuai kebutuhan modul dan pertahankan kontrak publik berikut (nama internal boleh disesuaikan dengan pola codebase bila konsisten):

`GET /admin/loans` dengan q/search dan filter yang ditentukan API_SPEC; periksa OpenAPI untuk nama parameter final.

**Standar implementasi:**
- Komponen React hanya mengurus tampilan dan interaksi; aturan bisnis kompleks berada pada server.
- Hook mengurus query/mutation dan state server yang relevan; hindari state duplikat untuk data yang sudah dikelola React Query.
- Form schema memakai Zod dan tipe inferred; jangan menggunakan `any`.
- Query key harus stabil dan memasukkan filter/ID yang berpengaruh pada hasil.
- Props komponen diberi tipe eksplisit; callback tidak mengirim `any` event.

## 5. Task detail — atomik dan berurutan

### 1. Susun search UI

Input pencarian utama dengan petunjuk contoh: judul, peminjam, petugas, kategori.

- [ ] Selesai dan diverifikasi.
### 2. Buat filter fakultas/prodi

Prodi mengikuti fakultas bila API/reference data menyediakannya.

- [ ] Selesai dan diverifikasi.
### 3. Buat role/status filter

Role mahasiswa/dosen dan status BORROWED/OVERDUE/RETURNED.

- [ ] Selesai dan diverifikasi.
### 4. Buat cohort filter

Angkatan hanya relevan untuk mahasiswa; tetap tampilkan filter dengan disabled state atau pilihan jelas saat role DOSEN.

- [ ] Selesai dan diverifikasi.
### 5. Gabungkan filter

Search dan seluruh filter harus dikirim bersamaan; jangan membuat satu filter menimpa yang lain.

- [ ] Selesai dan diverifikasi.
### 6. Sinkronkan URL

Back/forward dan refresh mempertahankan parameter.

- [ ] Selesai dan diverifikasi.
### 7. Reset filter

Reset ke default dan page 1.

- [ ] Selesai dan diverifikasi.
### 8. Buat table kolom historis

Nama peminjam, role, snapshot fakultas/prodi/angkatan, buku/kategori, admin, tanggal, status.

- [ ] Selesai dan diverifikasi.
### 9. Tampilkan status efektif

Tampilkan status server; jangan menghitung overdue dari client.

- [ ] Selesai dan diverifikasi.
### 10. Handle long text

Nama, judul, dan kategori panjang wrap/truncate dengan detail accessible.

- [ ] Selesai dan diverifikasi.
### 11. Pagination/sort

Gunakan meta API dan allowlisted sort options.

- [ ] Selesai dan diverifikasi.

## 6. Bagian rawan bug dan contoh implementasi

Saat role/status/fakultas berubah, jangan menghapus search q dan filter lain secara tidak sengaja. Update query params secara patch dan set page=1.

```tsx
function patchHistoryParams(patch: Record<string, string | null>) {
  setSearchParams(current => {
    const next = new URLSearchParams(current);
    for (const [key, value] of Object.entries(patch)) {
      if (!value) next.delete(key); else next.set(key, value);
    }
    next.set("page", "1");
    return next;
  });
}
```

Contoh di atas adalah pola minimum. Sesuaikan dengan tipe API aktual dan jangan menyalin tanpa test untuk edge case terkait.

## 7. Security & data handling

History hanya untuk admin. Jangan menaruh email/nomor HP penuh jika tidak dibutuhkan pada list. Detail transaksi dan snapshot hanya tampil sesuai izin server.

Tambahan wajib untuk semua modul:
- Jangan masukkan data pribadi, password, token, cookie, atau credential ke console/log/analytics.
- Jangan memakai `dangerouslySetInnerHTML` untuk data API.
- Jangan menyimpulkan bahwa tombol/menu tersembunyi berarti endpoint aman; server tetap sumber authorization.
- Jangan menyimpan state sensitif di localStorage, sessionStorage, atau persistent query cache.

## 8. Skenario pengujian minimum

All search dimensions, every filter, all filters simultaneously, URL refresh/back, reset, cohort role behavior, page reset, no stale results.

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
