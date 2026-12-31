# 08 — Books & Copies Admin Module

## Goal

Admin dapat mengelola metadata judul buku dan eksemplar fisik. Historis tidak boleh rusak karena edit/arsip katalog.

## Endpoints

| Method | Path | Auth |
|---|---|---|
| GET | `/api/v1/admin/books` | ADMIN |
| POST | `/api/v1/admin/books` | ADMIN |
| GET | `/api/v1/admin/books/:bookId` | ADMIN |
| PATCH | `/api/v1/admin/books/:bookId` | ADMIN |
| POST | `/api/v1/admin/books/:bookId/archive` | ADMIN |
| GET | `/api/v1/admin/books/:bookId/copies` | ADMIN |
| POST | `/api/v1/admin/books/:bookId/copies` | ADMIN |
| PATCH | `/api/v1/admin/copies/:copyId` | ADMIN |

## Tasks

### T08.1 — Admin book list/detail

- Daftar admin mencakup buku aktif dan arsip.
- Query pagination/sort/search perlu dibuat dengan allowlist; detail parameter GET admin books tidak dijabarkan penuh pada API spec, jadi tetapkan minimum `q`, `page`, `limit`, `sort`, `order` secara konsisten dan catat tambahan keputusan.
- Detail admin dapat menampilkan metadata lengkap dan ringkasan copies.
- Jangan expose data pinjaman pribadi pada detail buku kecuali melalui riwayat loans.

### T08.2 — Create book

Request contoh:
```json
{
  "title": "Dasar-Dasar Basis Data",
  "authors": ["A. Penulis", "B. Penulis"],
  "isbn": "9780000000123",
  "publisher": "Penerbit Akademik",
  "publishedYear": 2025,
  "description": "Pengantar basis data relasional.",
  "price": "125000.00",
  "coverUrl": null,
  "categoryIds": ["cat_01", "cat_02"]
}
```

Validasi:
- `title` required.
- `authors` array nama penulis; validasi string nonblank.
- ISBN nullable; bila ada, normalisasi dan unique.
- `price` DECIMAL(12,2), non-negative; jangan parse menjadi floating point untuk penyimpanan/perhitungan.
- `coverUrl` nullable; jika diisi, validasi URL scheme/host berdasarkan config.
- `categoryIds` harus mengacu pada kategori yang valid dan aktif sesuai policy.
- Buat relasi BookCategory dalam transaction yang sama.
- Response 201 dengan resource dan requestId.

### T08.3 — Update book

`PATCH /admin/books/:bookId` hanya update metadata yang diizinkan. Category relation update harus atomic dan menjaga composite unique. Perubahan harga hanya mempengaruhi checkout berikutnya; jangan mengubah `Loan.bookPriceAtCheckout` transaksi lama.

### T08.4 — Archive book

- `POST /admin/books/:bookId/archive` menonaktifkan/arsipkan book (`isActive=false`, `archivedAt=now`).
- Tidak boleh hard-delete buku yang pernah dipinjam.
- Tentukan policy untuk archive bila ada copy masih BORROWED; setidaknya jangan mengubah Loan/BookCopy aktif secara diam-diam. Tolak atau sediakan status archive yang tidak mengganggu loan aktif; catat decision bila belum ada.
- Audit wajib mencatat actor, target, before/after dan requestId.

### T08.5 — List copies

`GET /admin/books/:bookId/copies` menampilkan semua eksemplar buku dan statusnya: AVAILABLE, BORROWED, REPAIR, LOST, ARCHIVED.
- Sertakan inventoryCode dan acquiredAt/conditionNote yang diperlukan petugas.
- Jangan menampilkan PII borrower di endpoint ini; data borrower dapat diperoleh dari loan detail.

### T08.6 — Create copy

Request:
```json
{ "inventoryCode": "LIB-TI-000123", "conditionNote": "Kondisi awal baik." }
```

- Book harus valid dan aktif.
- inventoryCode wajib unique dan nonblank.
- Status default `AVAILABLE`.
- conditionNote nullable.
- Insert dalam transaction; duplikasi -> 409 `CONFLICT`.
- Catat AuditLog `BOOK_COPY_CREATED`.

### T08.7 — Update copy

`PATCH /admin/copies/:copyId` hanya dapat mengubah kode inventaris/status/catatan yang memang diizinkan.
- Jangan mengubah status BORROWED lewat endpoint umum jika eksemplar memiliki loan aktif; transisi stok akibat checkout/return hanya dilakukan Loans service.
- Jangan mengubah copy dari LOST/ARCHIVED menjadi AVAILABLE tanpa proses koreksi yang disetujui; aturan transisi status perlu dipastikan.
- Inventory code tetap unique.
- Audit seluruh perubahan status/kode.

## Acceptance criteria

- Admin CRUD metadata buku berfungsi.
- Duplicate ISBN dan inventory code menghasilkan 409.
- Relasi kategori terjaga.
- Arsip tidak menghapus histori.
- Perubahan harga katalog tidak mengubah fine base transaksi terdahulu.
- Copy AVAILABLE/BORROWED/REPAIR/LOST/ARCHIVED dikelola sesuai transisi yang ditentukan.
- Checkout/return tetap satu-satunya operasi yang mengubah status copy terkait loan aktif.
