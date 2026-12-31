# TASK — Book Detail

- **Modul:** `07-book-detail`
- **Dependensi:** 01–03, 06.
- **Route/area:** `/buku/:bookId`.
- **Status awal:** `TODO`
- **Acuan wajib:** `client-tasks/DESIGN.md`, `docs/PRD.md`, `docs/SRS.md`, `docs/API_SPEC.md`, `docs/openapi.yaml`

## 1. Tujuan

Menyajikan metadata buku lengkap, kategori, deskripsi, dan ketersediaan dari detail buku. Halaman harus menjawab secara cepat buku apa ini dan apakah ada eksemplar tersedia.

## 2. Batas pekerjaan

**Termasuk:** seluruh file, komponen, hook, schema, state, dan test yang tercantum di dokumen ini.

**Tidak termasuk:** mengubah aturan bisnis server, menganggap route guard sebagai authorization, atau membuat endpoint baru tanpa memperbarui API specification.

## 3. File yang dibuat atau diubah

- **`client/src/features/books/api/books.api.ts`** — GET detail buku publik.
- **`client/src/features/books/hooks/useBookDetail.ts`** — Query detail by bookId.
- **`client/src/features/books/components/BookCoverDetail.tsx`** — Cover besar/fallback.
- **`client/src/features/books/components/BookMetadata.tsx`** — Penulis, ISBN, penerbit, tahun, kategori.
- **`client/src/features/books/components/AvailabilityPanel.tsx`** — Total dan available copies.
- **`client/src/features/books/pages/BookDetailPage.tsx`** — Layout detail.

File tambahan boleh dibuat bila memang diperlukan, tetapi pertahankan pemisahan feature, UI bersama, dan API client. Jangan membuat satu file halaman raksasa.

## 4. Variabel, tipe, komponen, dan function yang harus tersedia

Implementasikan nama sesuai kebutuhan modul dan pertahankan kontrak publik berikut (nama internal boleh disesuaikan dengan pola codebase bila konsisten):

`GET /public/books/:bookId`.

**Standar implementasi:**
- Komponen React hanya mengurus tampilan dan interaksi; aturan bisnis kompleks berada pada server.
- Hook mengurus query/mutation dan state server yang relevan; hindari state duplikat untuk data yang sudah dikelola React Query.
- Form schema memakai Zod dan tipe inferred; jangan menggunakan `any`.
- Query key harus stabil dan memasukkan filter/ID yang berpengaruh pada hasil.
- Props komponen diberi tipe eksplisit; callback tidak mengirim `any` event.

## 5. Task detail — atomik dan berurutan

### 1. Baca bookId dari route

Jika param kosong/tidak valid, tampilkan not-found yang aman.

- [ ] Selesai dan diverifikasi.
### 2. Ambil detail API

Gunakan query key berdasarkan `bookId`; jangan reuse data detail buku sebelumnya.

- [ ] Selesai dan diverifikasi.
### 3. Tampilkan metadata

Jangan menampilkan baris kosong atau label “undefined”.

- [ ] Selesai dan diverifikasi.
### 4. Tampilkan cover

Jaga rasio dan gunakan fallback jika URL null atau gagal load.

- [ ] Selesai dan diverifikasi.
### 5. Tampilkan availability

Gunakan kalimat eksplisit “X eksemplar tersedia dari Y” bila data tersedia.

- [ ] Selesai dan diverifikasi.
### 6. Buat kategori link

Klik kategori membawa ke katalog dengan filter kategori jika ID tersedia.

- [ ] Selesai dan diverifikasi.
### 7. Buat breadcrumb/back

Navigasi kembali ke katalog tanpa membuang state filter jika pengguna datang dari sana.

- [ ] Selesai dan diverifikasi.
### 8. Loading/error/not found

Skeleton, retry, dan not found dibedakan.

- [ ] Selesai dan diverifikasi.
### 9. Aksesibilitas

Alt cover deskriptif berdasarkan judul; heading hierarki benar.

- [ ] Selesai dan diverifikasi.

## 6. Bagian rawan bug dan contoh implementasi

Saat route berpindah dari `/buku/A` ke `/buku/B`, jangan menampilkan data A dengan URL B saat request B masih berjalan. Pastikan query cache key dan placeholder policy tidak menyesatkan.

```tsx
const query = useQuery({
  queryKey: ["books", "detail", bookId],
  queryFn: () => getBookDetail(bookId),
  enabled: Boolean(bookId),
});
```

Contoh di atas adalah pola minimum. Sesuaikan dengan tipe API aktual dan jangan menyalin tanpa test untuk edge case terkait.

## 7. Security & data handling

Jangan menganggap bookId yang sulit ditebak sebagai kontrol akses. Detail yang dipanggil di sini memang publik; jangan menyisipkan barcode internal, data peminjam, atau informasi admin.

Tambahan wajib untuk semua modul:
- Jangan masukkan data pribadi, password, token, cookie, atau credential ke console/log/analytics.
- Jangan memakai `dangerouslySetInnerHTML` untuk data API.
- Jangan menyimpulkan bahwa tombol/menu tersembunyi berarti endpoint aman; server tetap sumber authorization.
- Jangan menyimpan state sensitif di localStorage, sessionStorage, atau persistent query cache.

## 8. Skenario pengujian minimum

Detail valid, ID tidak ada, API 404, image fallback, route change A→B, category navigation, metadata null, responsive detail.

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
