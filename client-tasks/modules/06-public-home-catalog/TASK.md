# TASK — Public Homepage & Catalog

- **Modul:** `06-public-home-catalog`
- **Dependensi:** 01–03.
- **Route/area:** `/`, `/katalog`.
- **Status awal:** `TODO`
- **Acuan wajib:** `client-tasks/DESIGN.md`, `docs/PRD.md`, `docs/SRS.md`, `docs/API_SPEC.md`, `docs/openapi.yaml`

## 1. Tujuan

Membuat homepage dan katalog publik sebagai pintu utama menemukan buku. Search, filter, sorting, dan pagination harus tercermin di URL agar dapat dibagikan dan tetap bertahan setelah refresh.

## 2. Batas pekerjaan

**Termasuk:** seluruh file, komponen, hook, schema, state, dan test yang tercantum di dokumen ini.

**Tidak termasuk:** mengubah aturan bisnis server, menganggap route guard sebagai authorization, atau membuat endpoint baru tanpa memperbarui API specification.

## 3. File yang dibuat atau diubah

- **`client/src/features/catalog/api/catalog.api.ts`** — GET books/categories.
- **`client/src/features/catalog/catalog.types.ts`** — BookSummary, Category, Availability, PageMeta.
- **`client/src/features/catalog/hooks/useCatalog.ts`** — Query daftar buku.
- **`client/src/features/catalog/hooks/useCatalogSearchParams.ts`** — Parse/serialize URL search params.
- **`client/src/features/catalog/components/CatalogHero.tsx`** — Hero editorial dan search.
- **`client/src/features/catalog/components/CatalogFilters.tsx`** — Kategori, ketersediaan, sort.
- **`client/src/features/catalog/components/BookCard.tsx`** — Cover dan metadata ringkas.
- **`client/src/features/catalog/components/BookGrid.tsx`** — Grid adaptif.
- **`client/src/features/catalog/components/CatalogPagination.tsx`** — Pagination.
- **`client/src/features/catalog/pages/HomePage.tsx`** — Homepage.
- **`client/src/features/catalog/pages/CatalogPage.tsx`** — Hasil katalog.

File tambahan boleh dibuat bila memang diperlukan, tetapi pertahankan pemisahan feature, UI bersama, dan API client. Jangan membuat satu file halaman raksasa.

## 4. Variabel, tipe, komponen, dan function yang harus tersedia

Implementasikan nama sesuai kebutuhan modul dan pertahankan kontrak publik berikut (nama internal boleh disesuaikan dengan pola codebase bila konsisten):

`GET /public/books`, `GET /public/categories`, `POST /analytics/visits` (kunjungan publik sesuai kebijakan).

**Standar implementasi:**
- Komponen React hanya mengurus tampilan dan interaksi; aturan bisnis kompleks berada pada server.
- Hook mengurus query/mutation dan state server yang relevan; hindari state duplikat untuk data yang sudah dikelola React Query.
- Form schema memakai Zod dan tipe inferred; jangan menggunakan `any`.
- Query key harus stabil dan memasukkan filter/ID yang berpengaruh pada hasil.
- Props komponen diberi tipe eksplisit; callback tidak mengirim `any` event.

## 5. Task detail — atomik dan berurutan

### 1. Buat catalog API function

Menerima typed params q/categoryId/availability/sort/order/page/limit. `categoryId` tunggal (single-select) di MVP.

- [ ] Selesai dan diverifikasi.
### 2. Buat URL state hook

Parse parameter dengan default yang valid; serialisasi hanya nilai non-default.

- [ ] Selesai dan diverifikasi.
### 3. Buat search input

Search tidak harus mengirim request setiap karakter; gunakan debounce ringan atau submit Enter dengan tombol cari.

- [ ] Selesai dan diverifikasi.
### 4. Reset page saat filter berubah

Jika q/category/availability/sort berubah, set `page=1`.

- [ ] Selesai dan diverifikasi.
### 5. Jaga URL saat back/forward

Gunakan router search params; back browser mengembalikan filter sebelumnya.

- [ ] Selesai dan diverifikasi.
### 6. Buat homepage editorial

Headline dan search dominan; komposisi asimetris yang seimbang mengikuti DESIGN.md.

- [ ] Selesai dan diverifikasi.
### 7. Buat filter kategori

Kategori dari API; state selected ditampilkan jelas; sediakan reset filter. MVP hanya satu kategori aktif (single-select).

- [ ] Selesai dan diverifikasi.
### 8. Buat status ketersediaan

Tampilkan jumlah tersedia secara eksplisit jika response menyediakannya.

- [ ] Selesai dan diverifikasi.
### 9. Buat BookCard

Cover dengan aspect ratio konsisten, fallback, title, author, category, available copies.

- [ ] Selesai dan diverifikasi.
### 10. Buat pagination

Gunakan meta API totalItems/totalPages; pertahankan q dan filters.

- [ ] Selesai dan diverifikasi.
### 11. Tambahkan loading/empty/error

Skeleton grid; empty hasil filter dengan clear filters; error dengan retry.

- [ ] Selesai dan diverifikasi.
### 12. Responsive layout

Desktop grid lebih lebar; mobile 2 kolom bila cover masih terbaca, atau 1 kolom pada breakpoint sempit.

- [ ] Selesai dan diverifikasi.
### 13. Catat kunjungan

Gunakan visitor session ID pihak pertama (UUID, disimpan di client sebagai first-party ID) sesuai kontrak; server menyimpan HMAC + tanggal lokal, retensi 13 bulan. Jangan mengirim nama/email/fingerprint.

- [ ] Selesai dan diverifikasi.

## 6. Bagian rawan bug dan contoh implementasi

Filter yang berubah harus mengembalikan page ke 1. Kalau tidak, pengguna bisa berada di page 8 sementara hasil filter hanya mempunyai 1 halaman sehingga layar tampak kosong.

```tsx
function updateFilter(next: Partial<CatalogParams>) {
  setSearchParams(current => {
    const params = new URLSearchParams(current);
    for (const [key, value] of Object.entries(next)) {
      if (value == null || value === "") params.delete(key);
      else params.set(key, String(value));
    }
    if (Object.keys(next).some(k => ["q", "categoryId", "availability", "sort", "order"].includes(k))) {
      params.set("page", "1");
    }
    return params;
  });
}
```

Contoh di atas adalah pola minimum. Sesuaikan dengan tipe API aktual dan jangan menyalin tanpa test untuk edge case terkait.

## 7. Security & data handling

Katalog adalah publik; jangan menampilkan field internal, catatan admin, atau data anggota. Validasi visitor session ID dan jangan memakai fingerprint invasif.

Tambahan wajib untuk semua modul:
- Jangan masukkan data pribadi, password, token, cookie, atau credential ke console/log/analytics.
- Jangan memakai `dangerouslySetInnerHTML` untuk data API.
- Jangan menyimpulkan bahwa tombol/menu tersembunyi berarti endpoint aman; server tetap sumber authorization.
- Jangan menyimpan state sensitif di localStorage, sessionStorage, atau persistent query cache.

## 8. Skenario pengujian minimum

Search by URL, filter combinations, category selection, availability, sorting, pagination, browser back/forward, empty vs error, cover fallback, visit event no PII.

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
