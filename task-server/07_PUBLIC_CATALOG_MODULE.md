# 07 — Public Catalog Module

## Goal

Memberikan API katalog yang dapat diakses tanpa login, dengan pencarian, filter, sorting, pagination server-side dan detail buku yang menampilkan availability.

## Endpoints

| Method | Path | Auth |
|---|---|---|
| GET | `/api/v1/public/books` | Public |
| GET | `/api/v1/public/books/:bookId` | Public |
| GET | `/api/v1/public/categories` | Public |

## Tasks

### T07.1 — List/search books

Query contract:

| Parameter | Type | Behavior |
|---|---|---|
| `q` | string | Search title, authors, ISBN, publisher, description |
| `categoryId` | string | Filter satu kategori; multi-category tidak termasuk MVP |
| `availability` | `AVAILABLE\|UNAVAILABLE\|ALL` | Default `ALL` |
| `sort` | `title\|createdAt\|borrowCount` | Default `createdAt` |
| `order` | `asc\|desc` | Default `desc` |
| `page` | integer | Default 1 |
| `limit` | integer | Default 20, max 100; UI dapat meminta 12 |

Rules:
- Hanya buku aktif/non-arsip yang ditampilkan ke publik.
- `availability=AVAILABLE`: minimal satu copy status AVAILABLE.
- `UNAVAILABLE`: tidak ada copy yang AVAILABLE (tentukan apakah zero copies masuk unavailable; implementasi harus konsisten dan didokumentasikan).
- `ALL`: tanpa filter availability.
- `q` lintas field menggunakan OR; `categoryId` dan availability digabung AND.
- `sort=borrowCount` berdasarkan jumlah loan checkout historis yang dihitung dari data yang relevan; definisi window tidak ditentukan sumber, sehingga gunakan total count MVP kecuali stakeholder memutuskan lain.
- Sorting stabil dengan secondary sort agar pagination tidak melompat.
- URL query client dikelola frontend; server harus menerima query params di atas.

Example:
`GET /api/v1/public/books?q=algoritma&categoryId=cat_123&availability=AVAILABLE&page=1&limit=12`

Item response minimum:
```json
{
  "id": "book_01",
  "title": "Struktur Data dan Algoritma",
  "authors": ["Nama Penulis"],
  "isbn": "9780000000000",
  "publisher": "Penerbit Kampus",
  "publishedYear": 2024,
  "coverUrl": null,
  "description": "Deskripsi buku...",
  "categories": [{ "id": "cat_01", "name": "Informatika" }],
  "totalCopies": 5,
  "availableCopies": 2,
  "availability": "AVAILABLE"
}
```

`totalCopies` dan `availableCopies` adalah hitungan eksemplar fisik; `availability` berdasarkan status copy AVAILABLE.

### T07.2 — Book detail

`GET /public/books/:bookId` mengembalikan metadata buku, kategori, deskripsi, jumlah eksemplar total dan available, serta availability.
- Hanya buku aktif.
- Jangan menampilkan inventory code/barcode, catatan kondisi internal, atau data loan borrower.
- Bila buku tidak ada/nonaktif/diarsipkan, kembalikan 404 `NOT_FOUND`.

### T07.3 — Active categories

`GET /public/categories` hanya mengembalikan kategori `isActive=true`, dengan ID/name/slug/deskripsi publik jika tersedia.
- Urutan stabil.
- Tidak ada kategori arsip di katalog publik.

### T07.4 — Query performance

- Gunakan indeks `(isActive, title)`, ISBN unique, BookCategory `(categoryId, bookId)`, BookCopy `(bookId, status)`.
- Pertimbangkan MySQL FULLTEXT title/description/publisher jika dataset besar; uji relevansi token bahasa.
- Jangan membuat OR contains query tanpa memahami rencana query. EXPLAIN dengan dataset realistis.

## Acceptance criteria

- Guest dapat list, search, filter, sort, pagination dan detail tanpa access token.
- Search minimal sesuai field kontrak API.
- Category dan availability filter dapat digunakan bersamaan.
- Response memiliki total/available copy dan availability akurat.
- Buku/category nonaktif tidak terlihat publik.
- Inventory code dan informasi internal tidak bocor.
- Sorting deterministik dan pagination stabil.
