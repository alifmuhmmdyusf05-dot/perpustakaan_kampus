# 09 — Categories Admin Module

## Goal

Admin dapat mengelola kategori dan relasi buku-kategori. Kategori yang pernah dipakai tidak dihapus permanen.

## Endpoints

| Method | Path | Auth |
|---|---|---|
| GET | `/api/v1/admin/categories` | ADMIN aktif |
| POST | `/api/v1/admin/categories` | ADMIN aktif |
| PATCH | `/api/v1/admin/categories/:categoryId` | ADMIN aktif |
| POST | `/api/v1/admin/categories/:categoryId/archive` | ADMIN aktif |

## Tasks

### T09.1 — List categories

- Daftar admin mencakup kategori aktif/nonaktif agar bisa dikelola.
- Pagination/search boleh ditambahkan mengikuti pola API global; kontrak query spesifik tidak ditulis eksplisit, jadi catat pilihan final di API documentation.
- Sertakan jumlah buku terkait bila query dapat dibuat efisien.

### T09.2 — Create category

- Field data: `name VARCHAR(100)` wajib, `slug VARCHAR(120)` unique, `description VARCHAR(500)` nullable, `isActive` default true.
- Slug dinormalisasi dari nama atau diterima dari input yang tervalidasi; pastikan collision dicegah.
- Duplicate slug -> 409.
- Create AuditLog.

### T09.3 — Update category

- Update field kategori yang diizinkan (`name`, `slug`, `description`, `isActive` jika kebijakan menyetujui).
- Jika slug berubah, unique tetap dijaga.
- Relasi BookCategory tidak boleh terhapus hanya karena rename kategori.
- Audit before/after.

### T09.4 — Archive category

- `POST /admin/categories/:categoryId/archive` mengubah `isActive=false`; tidak hard-delete.
- Kategori nonaktif tidak disajikan oleh `GET /public/categories` dan tidak dapat dipakai pada relasi baru buku bila policy kategori aktif diterapkan.
- Histori Loan category snapshot tidak berubah.
- Relasi BookCategory lama dipertahankan untuk histori/admin. Dampak kategori nonaktif pada buku publik harus konsisten (jangan menghapus seluruh buku dari katalog hanya karena satu kategori diarsipkan tanpa keputusan bisnis).
- Audit action dan requestId.

## Acceptance criteria

- CRUD/admin archive category berfungsi.
- Slug unique enforced.
- Kategori nonaktif tidak muncul di endpoint publik.
- Relasi historis tetap ada dan loan snapshots tidak berubah.
- Semua aksi admin diaudit.
