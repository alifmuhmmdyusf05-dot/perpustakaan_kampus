# TASK — Admin Books, Categories & Inventory

- **Modul:** `12-admin-books-categories-inventory`
- **Dependensi:** 01–04, 09.
- **Route/area:** `/admin/buku`, `/admin/buku/tambah`, `/admin/buku/:bookId`, `/admin/kategori`.
- **Status awal:** `TODO`
- **Acuan wajib:** `client-tasks/DESIGN.md`, `docs/PRD.md`, `docs/SRS.md`, `docs/API_SPEC.md`, `docs/openapi.yaml`

## 1. Tujuan

Membuat kelola metadata buku, kategori, relasi kategori, dan eksemplar fisik. UI membedakan judul buku dari copy/barcode karena satu judul dapat memiliki banyak eksemplar.

## 2. Batas pekerjaan

**Termasuk:** seluruh file, komponen, hook, schema, state, dan test yang tercantum di dokumen ini.

**Tidak termasuk:** mengubah aturan bisnis server, menganggap route guard sebagai authorization, atau membuat endpoint baru tanpa memperbarui API specification.

## 3. File yang dibuat atau diubah

- **`client/src/features/admin-books/api/admin-books.api.ts`** — CRUD book/list/detail/archive.
- **`client/src/features/admin-categories/api/admin-categories.api.ts`** — CRUD category.
- **`client/src/features/admin-inventory/api/inventory.api.ts`** — CRUD/status copy inventory.
- **`client/src/features/admin-books/schemas/book.schema.ts`** — Zod schema metadata.
- **`client/src/features/admin-books/components/BookForm.tsx`** — Metadata book form.
- **`client/src/features/admin-books/components/BookTable.tsx`** — List books.
- **`client/src/features/admin-categories/components/CategoryManager.tsx`** — List/create/rename/archive categories.
- **`client/src/features/admin-inventory/components/CopyList.tsx`** — Barcode, condition/status.
- **`client/src/features/admin-books/pages/AdminBooksPage.tsx`** — Book list.
- **`client/src/features/admin-books/pages/BookEditorPage.tsx`** — Create/edit.
- **`client/src/features/admin-inventory/pages/BookInventoryPage.tsx`** — Copies of a title.

File tambahan boleh dibuat bila memang diperlukan, tetapi pertahankan pemisahan feature, UI bersama, dan API client. Jangan membuat satu file halaman raksasa.

## 4. Variabel, tipe, komponen, dan function yang harus tersedia

Implementasikan nama sesuai kebutuhan modul dan pertahankan kontrak publik berikut (nama internal boleh disesuaikan dengan pola codebase bila konsisten):

Endpoint admin books, categories, dan book copies sesuai API_SPEC/OpenAPI.

**Standar implementasi:**
- Komponen React hanya mengurus tampilan dan interaksi; aturan bisnis kompleks berada pada server.
- Hook mengurus query/mutation dan state server yang relevan; hindari state duplikat untuk data yang sudah dikelola React Query.
- Form schema memakai Zod dan tipe inferred; jangan menggunakan `any`.
- Query key harus stabil dan memasukkan filter/ID yang berpengaruh pada hasil.
- Props komponen diberi tipe eksplisit; callback tidak mengirim `any` event.

## 5. Task detail — atomik dan berurutan

### 1. Buat list buku admin

Search/filter dan pagination sesuai endpoint; tampilkan jumlah eksemplar sebagai summary bila tersedia.

- [ ] Selesai dan diverifikasi.
### 2. Buat form metadata

Judul wajib, penulis, ISBN, publisher, year, cover URL (tanpa upload file di MVP), description, categories.

- [ ] Selesai dan diverifikasi.
### 3. Validasi form client

Jaga batas panjang dan format; server tetap otoritatif untuk unique ISBN.

- [ ] Selesai dan diverifikasi.
### 4. Buat relasi kategori

Multi-select kategori dengan label jelas dan remove action.

- [ ] Selesai dan diverifikasi.
### 5. Buat kategori manager

Tambah, ubah nama, arsip/nonaktif sesuai endpoint; konfirmasi bila kategori dipakai.

- [ ] Selesai dan diverifikasi.
### 6. Pisahkan halaman eksemplar

Daftar kode inventaris/barcode per judul dengan status AVAILABLE/BORROWED/LOST/MAINTENANCE sesuai enum kontrak.

- [ ] Selesai dan diverifikasi.
### 7. Buat form tambah copy

Kode inventaris dan metadata yang diminta API; jangan membuat barcode palsu di client.

- [ ] Selesai dan diverifikasi.
### 8. Buat aksi arsip buku

Jangan tawarkan permanent delete jika buku pernah dipinjam; tampilkan konsekuensi arsip.

- [ ] Selesai dan diverifikasi.
### 9. Tampilkan conflict API

ISBN/barcode duplikat menjadi error field/notice yang membantu.

- [ ] Selesai dan diverifikasi.
### 10. Invalidasi cache

Update book/category/copy harus memperbarui daftar/detail terkait.

- [ ] Selesai dan diverifikasi.
### 11. Uji mode edit

Nilai form awal berasal dari data detail; perubahan cancel tidak mengirim request.

- [ ] Selesai dan diverifikasi.

## 6. Bagian rawan bug dan contoh implementasi

Satu Book bukan satu stok. Jangan menampilkan satu angka stok yang memungkinkan admin mengubah total tanpa membuat/mengubah eksemplar fisik individual.

```tsx
type BookFormValues = {
  title: string; authors: string[]; isbn?: string;
  publisher?: string; publishedYear?: number; categoryIds: string[];
};
// Inventory dikelola terpisah melalui BookCopy, bukan `stock: number`.
```

Contoh di atas adalah pola minimum. Sesuaikan dengan tipe API aktual dan jangan menyalin tanpa test untuk edge case terkait.

## 7. Security & data handling

Sanitasi dan validasi URL cover; jangan inject HTML description. UI tidak boleh mengizinkan edit status copy BORROWED menjadi AVAILABLE secara langsung; gunakan alur transaksi server.

Tambahan wajib untuk semua modul:
- Jangan masukkan data pribadi, password, token, cookie, atau credential ke console/log/analytics.
- Jangan memakai `dangerouslySetInnerHTML` untuk data API.
- Jangan menyimpulkan bahwa tombol/menu tersembunyi berarti endpoint aman; server tetap sumber authorization.
- Jangan menyimpan state sensitif di localStorage, sessionStorage, atau persistent query cache.

## 8. Skenario pengujian minimum

Create/edit book, missing title, ISBN conflict, category attach/detach, category in-use conflict, add copy, duplicate barcode, archive with history, status restrictions.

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
