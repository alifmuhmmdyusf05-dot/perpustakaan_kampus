# 10 — Admin Books & Physical Copies

## Endpoints

- `GET /api/v1/admin/books`
- `POST /api/v1/admin/books`
- `GET /api/v1/admin/books/:bookId`
- `PATCH /api/v1/admin/books/:bookId`
- `POST /api/v1/admin/books/:bookId/archive`
- `GET /api/v1/admin/books/:bookId/copies`
- `POST /api/v1/admin/books/:bookId/copies`
- `PATCH /api/v1/admin/copies/:copyId`

## 1. Books list

- Search/filter/sort/pagination mengikuti query contract backend bila tersedia.
- Daftar admin termasuk arsip.
- Tampilkan judul, penulis, ISBN, publisher/tahun, status aktif/arsip, jumlah eksemplar/availability hanya jika response menyediakan field tersebut.
- Aksi utama: tambah buku; aksi baris: buka detail/edit, kelola eksemplar, arsipkan.

## 2. Create/edit book form

Contoh payload create dari API:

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

Field form:
- `title` required.
- `authors` list of names.
- `isbn` optional, unique bila diisi.
- `publisher`, `publishedYear`, `description`, `coverUrl` optional.
- `price` decimal currency string; UI dapat menampilkan IDR, tetapi kirim bentuk payload yang sesuai schema.
- `categoryIds` multi-select sesuai hubungan book-category.

Validation UX:
- Validasi client membantu, server tetap final.
- ISBN duplicate → inline error/alert conflict.
- URL cover harus valid; preview bersifat opsional dan punya fallback.
- Jangan membuang data form pada error request.
- Harga disimpan `DECIMAL(12,2)`, jangan mengandalkan floating point JS untuk nominal. Gunakan string/decimal-safe handling.

## 3. Archive book

Buku yang sudah pernah dipinjam tidak boleh dihapus permanen. Gunakan `POST /admin/books/:bookId/archive`.

- Confirmation dialog menyebut bahwa buku akan diarsipkan/nonaktif, bukan dihapus.
- Jika action tidak dapat dilakukan karena active copies/loans atau aturan backend, tampilkan pesan server.
- Jangan menawarkan hard delete.

## 4. Copies management

List copies per book. Add copy payload contoh:

`{ inventoryCode: 'LIB-TI-000123', conditionNote: 'Kondisi awal baik.' }`

Fields:
- `inventoryCode` unik.
- `conditionNote` optional.
- `acquiredAt` bila didukung response/form schema backend.
- status sesuai enum: `AVAILABLE`, `BORROWED`, `REPAIR`, `LOST`, `ARCHIVED`.

`PATCH /admin/copies/:copyId` hanya boleh mengubah kode/status inventaris yang diizinkan server. UI tidak boleh mengizinkan status arbitrary atau mengabaikan transition rules.

Status display:
- AVAILABLE: tersedia.
- BORROWED: dipinjam.
- REPAIR: perbaikan.
- LOST: hilang.
- ARCHIVED: diarsipkan.

## 5. UX details

- Form panjang gunakan dedicated page/drawer lebar, bukan modal sempit.
- Tab/section: Informasi buku dan Eksemplar.
- Tabel copy menampilkan inventory code dengan font tabular/mono secukupnya.
- Empty state untuk buku tanpa eksemplar harus memberi CTA tambah eksemplar.
- Loading/error state list copies terpisah dari detail metadata.

## 6. Acceptance criteria

- CRUD metadata berjalan dengan field contract.
- ISBN duplicate ditangani.
- Buku diarsipkan, bukan hard-deleted.
- Eksemplar dapat ditambah dan diperbarui sesuai allowlist.
- Kode inventaris unik ditangani via response conflict.
- Status copy tidak ditentukan oleh asumsi client.
