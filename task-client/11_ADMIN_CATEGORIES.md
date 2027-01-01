# 11 — Admin Categories

## Endpoints

- `GET /api/v1/admin/categories`
- `POST /api/v1/admin/categories`
- `PATCH /api/v1/admin/categories/:categoryId`
- `POST /api/v1/admin/categories/:categoryId/archive`
- Public catalog also reads `GET /api/v1/public/categories`.

## Scope

Admin dapat membuat, mengubah, dan menonaktifkan kategori. Kategori yang pernah digunakan jangan dihapus permanen.

## Fields

Dari database model:
- `name` required.
- `slug` unique.
- `description` optional.
- `isActive` status.
- `createdAt`, `updatedAt` hanya ditampilkan jika bermanfaat.

Ikuti exact body schema backend jika berbeda/lebih ketat; jangan menambah field.

## UI

- List/table ringkas: nama, slug, deskripsi ringkas, status.
- Create/edit dapat berupa form inline yang jelas atau dedicated dialog/page sesuai panjang konten.
- Archive confirmation menjelaskan kategori akan dinonaktifkan.
- Tampilkan conflict duplicate slug/name yang dikembalikan backend.
- Public category filter hanya menggunakan kategori aktif dari public endpoint.

## Acceptance criteria

- CRUD kategori bekerja dengan schema API aktual.
- Archive bukan hard delete.
- Duplicate slug ditangani dengan inline feedback.
- Kategori yang nonaktif tidak muncul sebagai opsi publik.
- Table/form responsive dan accessible.
