# 03 — Public Homepage & Catalog

## Endpoints

- `GET /api/v1/public/books`
- `GET /api/v1/public/categories`
- `GET /api/v1/public/faculties` (jika filter/form yang relevan membutuhkan master faculty)
- Kunjungan: `POST /api/v1/analytics/visits` (lihat `13_API_CLIENT_AND_SERVER_STATE.md`)

Semua endpoint public tidak membutuhkan Authorization.

## 1. Homepage `/`

### Konten
- Hero editorial dengan headline spesifik tentang eksplorasi koleksi.
- Search cepat sebagai aksi utama.
- Pilihan kategori aktif dari `GET /public/categories`.
- Koleksi buku terbaru/unggulan hanya bila response dan data tersedia. Jangan tampilkan label “unggulan” atau “populer” tanpa data/definisi API yang mendukung.
- Link/CTA ke katalog lengkap.

### Layout
- Gunakan satu area utama yang dominan dan satu elemen pendamping yang memberi counterweight visual.
- Boleh asimetris; jangan memaksa dua kolom 50:50.
- Gunakan cover buku atau visual katalog aktual sebagai visual anchor, bukan dekorasi abstrak acak.

## 2. Catalog `/katalog`

### Pencarian
`GET /public/books` query:

| Parameter | Fungsi |
|---|---|
| `q` | Search judul, penulis, ISBN, penerbit, deskripsi. |
| `categoryId` | Satu kategori; multi kategori di luar MVP. |
| `availability` | `AVAILABLE`, `UNAVAILABLE`, `ALL`; default `ALL`. |
| `sort` | `title`, `createdAt`, `borrowCount`; default `createdAt`. |
| `order` | `asc` atau `desc`; default `desc`. |
| `page` | Integer mulai 1, default 1. |
| `limit` | Default 20, maksimal 100. |

Search harus memakai debounce 250–350ms. Jangan menembak request pada setiap karakter tanpa debounce. Saat filter berubah, reset page ke 1. Bila user mengganti query dan sedang request, batalkan/abaikan hasil lama agar hasil tidak tertukar.

### URL state
- Sinkronkan `q`, `categoryId`, `availability`, `sort`, `order`, `page`, dan `limit` ke URL search params.
- URL harus dapat dibagikan, direfresh, dan tombol Back/Forward browser harus memulihkan filter.
- Jangan menyimpan filter utama hanya di local state.
- Normalisasi default value secara konsisten agar URL tidak penuh parameter tidak perlu.

### Layout hasil
- Search/header di atas hasil.
- Filter dapat berbentuk side rail pada desktop dan filter drawer/sheet pada mobile.
- Tampilkan jumlah hasil jika API meta `totalItems` tersedia.
- Grid cover konsisten; komposisi dapat bervariasi secara terkontrol sesuai DESIGN_DIRECTION.
- Sorting ditempatkan dekat hasil, bukan jauh di header global.
- Pagination server-side memakai `meta.page`, `limit`, `totalItems`, `totalPages`.
- Loading: skeleton yang mengikuti ukuran kartu dan mempertahankan layout.
- Empty: jelaskan tidak ada hasil untuk query/filter saat ini dan sediakan clear filter.
- Error: pesan yang dapat dipahami + retry; jangan menampilkan stack/network detail.

### Book item minimum
Dari response public book:
- `id`, `title`, `authors`, `isbn`, `publisher`, `publishedYear`, `coverUrl`, `description`, `categories`, `totalCopies`, `availableCopies`, `availability`.

Tampilkan metadata yang relevan untuk scan cepat. Tidak wajib menampilkan semua metadata pada setiap tile.

## 3. Sorting

Label UI harus ramah pengguna tetapi nilai yang dikirim harus nilai kontrak. Contoh pilihan: Judul (`title`), Terbaru (`createdAt`), Paling sering dipinjam (`borrowCount`). Jangan menampilkan opsi terakhir bila `borrowCount` tidak diimplementasikan server.

## 4. Filter ketersediaan

- “Semua” → `ALL`
- “Tersedia” → `AVAILABLE`
- “Tidak tersedia” → `UNAVAILABLE`

Status yang terlihat harus mengikuti `availability` dari response. Jangan menghitung sendiri dari data yang dipotong pagination.

## 5. Acceptance criteria

- Pengunjung dapat mengakses homepage/katalog tanpa login.
- Search mencakup field yang disebut dalam kontrak.
- Kombinasi search, kategori, availability, sorting, page dan limit berjalan bersama.
- Filter tercermin di URL dan bisa direfresh/dibagikan.
- Empty/error/loading state selesai dan tidak merusak grid.
- Tidak ada kategori/featured book palsu.
- Mobile dapat mencari, mengubah filter, membaca hasil, dan berpindah page tanpa zoom atau horizontal overflow.
