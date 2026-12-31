# API Specification — REST API v1

- **Base path:** `/api/v1`
- **Format:** JSON
- **Authentication:** Bearer access token; refresh session via HttpOnly cookie
- **Status:** Draft contract

## 1. Konvensi umum

### 1.1 Request headers

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <accessToken>
X-Request-Id: <optional-client-generated-id>
```

`Authorization` tidak diperlukan untuk katalog publik, registrasi, login, verifikasi email, reset password, dan pencatatan kunjungan publik.

### 1.2 Format sukses

```json
{
  "data": {},
  "meta": {
    "requestId": "req_01J..."
  }
}
```

Untuk daftar:

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "totalItems": 125,
    "totalPages": 7,
    "requestId": "req_01J..."
  }
}
```

### 1.3 Format error

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Periksa kembali data yang dikirim.",
    "details": [
      { "field": "phone", "message": "Nomor HP tidak valid." }
    ],
    "requestId": "req_01J..."
  }
}
```

Kode error utama: `VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `ACCOUNT_NOT_ACTIVE`, `BOOK_COPY_UNAVAILABLE`, `LOAN_ALREADY_RETURNED`, `INVALID_STATE`, `RATE_LIMITED`, `INTERNAL_ERROR`.

### 1.4 HTTP status

| HTTP | Pemakaian |
|---:|---|
| 200 | Baca data atau update sukses |
| 201 | Resource baru dibuat |
| 204 | Hapus/nonaktifkan tanpa body bila endpoint memang menggunakannya |
| 400 | Payload/query tidak valid |
| 401 | Access token tidak ada/kedaluwarsa/tidak valid |
| 403 | Role/status akun tidak memiliki izin |
| 404 | Resource tidak ditemukan atau tidak boleh diungkap |
| 409 | Konflik state, duplicate email/ISBN/barcode, atau stok berubah |
| 422 | Data valid secara bentuk tetapi melanggar aturan bisnis |
| 429 | Rate limit |
| 500 | Kesalahan server generik |

## 2. Autentikasi, role, dan keamanan

- Role: `MAHASISWA`, `DOSEN`, `ADMIN`.
- `ADMIN` dibuat melalui seed/undangan admin, tidak melalui registrasi publik.
- Akun `PENDING`, `SUSPENDED`, atau `DISABLED` tidak dapat melakukan operasi privat.
- Access token JWT baseline berlaku 15 menit.
- Refresh token bernilai acak, disimpan hash-nya di database, dikirim sebagai cookie `HttpOnly`, `Secure` pada production, `SameSite=Lax`, dan dirotasi setiap refresh.
- Untuk REST Client, aktifkan cookie jar agar cookie refresh tersimpan antar-request. Access token login disalin sebagai Bearer token.
- Password minimum 12 karakter sebagai baseline; jangan mewajibkan pola kompleksitas yang menyulitkan tanpa alasan. Tolak password umum/terkompromi bila layanan pemeriksaan tersedia.
- Semua endpoint admin wajib melalui middleware `requireAuth`, `requireActiveAccount`, dan `requireRole('ADMIN')`.

## 3. Pagination, sorting, filtering

- `page`: integer mulai 1, default `1`.
- `limit`: integer default `20`, maksimum `100`.
- `sort`: field dari allowlist endpoint, default sesuai daftar.
- `order`: `asc` atau `desc`.
- Query yang mendukung search menggunakan `q`; filter dapat dikombinasikan dengan `AND`, sedangkan pencarian antar-field menggunakan `OR`.
- Jangan menerima nama kolom/order SQL bebas dari client.

## 4. Endpoint publik

| Method | Path | Keterangan |
|---|---|---|
| GET | `/public/books` | Katalog buku dengan search/filter/pagination. |
| GET | `/public/books/:bookId` | Detail buku. |
| GET | `/public/categories` | Kategori aktif. |
| GET | `/public/faculties` | Fakultas aktif untuk form registrasi/filter. |
| GET | `/public/study-programs` | Prodi aktif; wajib query `facultyId`, hasil mengikuti fakultas. |
| POST | `/analytics/visits` | Catat kunjungan sesi unik secara rate-limited. |

`GET /public/faculties` dan `GET /public/study-programs?facultyId=` adalah master data resmi kampus yang di-seed; tidak ada CRUD admin di MVP.

### GET `/public/books`

Query:

| Parameter | Type | Keterangan |
|---|---|---|
| `q` | string | Search judul, penulis, ISBN, penerbit, deskripsi. |
| `categoryId` | string | Filter satu kategori. MVP hanya menerima satu nilai; multi-kategori di luar scope. |
| `availability` | `AVAILABLE\|UNAVAILABLE\|ALL` | Default `ALL`. |
| `sort` | `title\|createdAt\|borrowCount` | Default `createdAt`. |
| `order` | `asc\|desc` | Default `desc`. |
| `page`, `limit` | integer | Pagination. |

Contoh: `GET /api/v1/public/books?q=algoritma&categoryId=cat_123&availability=AVAILABLE&page=1&limit=12`

Respons item:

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

### POST `/analytics/visits`

Body:

```json
{
  "visitorSessionId": "2ed39914-0f9a-42ec-a3bc-7c845bbb8fc0",
  "path": "/katalog",
  "referrerHost": "kampus.example.ac.id"
}
```

Server menyimpan event secara minimal dan melakukan deduplikasi sesi per tanggal lokal. Jangan menerima email, nama, fingerprint, atau data pribadi dari endpoint ini. Respons `202 Accepted`.

## 5. Autentikasi dan akun

| Method | Path | Auth | Keterangan |
|---|---|---|---|
| POST | `/auth/register` | Public | Buat akun anggota pending. |
| POST | `/auth/verify-email` | Public | Verifikasi email dengan token. |
| POST | `/auth/login` | Public | Login, mengembalikan access token dan set refresh cookie. |
| POST | `/auth/refresh` | Refresh cookie | Rotasi refresh token dan terbitkan access token baru. |
| POST | `/auth/logout` | Refresh cookie | Cabut refresh session dan hapus cookie. |
| POST | `/auth/forgot-password` | Public | Kirim tautan reset bila email terdaftar; respons generik. |
| POST | `/auth/reset-password` | Public | Reset password dengan token sekali pakai. |
| GET | `/me` | Member | Profil sendiri. |
| PATCH | `/me` | Member | Ubah field profil yang diizinkan. |
| PATCH | `/me/password` | Member | Ganti password dengan password saat ini. |
| GET | `/me/loans` | Member | Riwayat pinjaman sendiri. |
| GET | `/me/loans/:loanId` | Member | Detail pinjaman sendiri. |

### POST `/auth/register`

```json
{
  "fullName": "Nama Lengkap",
  "email": "nama@kampus.ac.id",
  "password": "Passphrase-Yang-Kuat-2026!",
  "phone": "+6281234567890",
  "role": "MAHASISWA",
  "facultyId": "fac_01",
  "studyProgramId": "prodi_01",
  "cohortYear": 2024,
  "studentNumber": "20240001"
}
```

Untuk `DOSEN`, `cohortYear` dan `studentNumber` boleh null; identitas dosen memakai `employeeNumber` (NIDN/NIP) opsional. Server memvalidasi bahwa prodi berada pada fakultas yang dikirim. `role` hanya boleh `MAHASISWA` atau `DOSEN`.

Akun baru berstatus `PENDING` tanpa approval admin. `POST /auth/verify-email` yang valid mengubah `accountStatus` menjadi `ACTIVE` secara otomatis. Tidak ada endpoint approval registrasi.

Respons `201` tidak berisi access token karena akun pending:

```json
{
  "data": {
    "userId": "usr_01",
    "accountStatus": "PENDING",
    "verificationRequired": true
  },
  "meta": { "requestId": "req_01" }
}
```

### POST `/auth/login`

Request:

```json
{ "email": "nama@kampus.ac.id", "password": "Passphrase-Yang-Kuat-2026!" }
```

Response `200` (refresh cookie pada `Set-Cookie`):

```json
{
  "data": {
    "accessToken": "<jwt>",
    "tokenType": "Bearer",
    "expiresIn": 900,
    "user": {
      "id": "usr_01",
      "fullName": "Nama Lengkap",
      "email": "nama@kampus.ac.id",
      "role": "MAHASISWA",
      "accountStatus": "ACTIVE"
    }
  },
  "meta": { "requestId": "req_02" }
}
```

Jika akun belum aktif, respons `403 ACCOUNT_NOT_ACTIVE` dengan pesan aman dan instruksi kontak admin/verifikasi. Jangan ungkap apakah email ada pada alur forgot password.

### POST `/auth/forgot-password`

```json
{ "email": "nama@kampus.ac.id" }
```

Selalu kembalikan pesan generik `Jika email terdaftar, instruksi reset akan dikirim.` Admin menggunakan endpoint anggota untuk memulai alur reset; bukan mengatur password manual.

### POST `/auth/reset-password`

```json
{ "token": "<one-time-token>", "newPassword": "Passphrase-Baru-Yang-Kuat-2026!" }
```

Token memiliki expiry, disimpan dalam bentuk hash, hanya dapat dipakai sekali, dan semua refresh session lama dicabut setelah reset.

### PATCH `/me`

Field yang boleh diubah oleh pemilik akun: `phone`, `avatarUrl` (bila upload avatar kelak tersedia), dan preferensi tampilan. Role, status akun, password, dan data verifikasi tidak boleh diubah lewat endpoint ini.

```json
{ "phone": "+6281234567890" }
```

### PATCH `/me/password`

```json
{ "currentPassword": "Password-Lama-2026!", "newPassword": "Password-Baru-2026!" }
```

Cabut semua refresh session lain setelah sukses; session saat ini dapat dipertahankan dengan rotasi baru.

## 6. Endpoint anggota

### GET `/me/loans`

Query: `status=BORROWED|OVERDUE|RETURNED`, `from`, `to`, `page`, `limit`, `sort=borrowedAt|returnedAt|dueDate`, `order`.

Respons menampilkan transaksi milik token aktif saja. Filter `status` dievaluasi dari status efektif pada tanggal lokal saat request.

## 7. Dashboard admin

| Method | Path | Keterangan |
|---|---|---|
| GET | `/admin/dashboard/kpis` | KPI jumlah buku, anggota, kategori, eksemplar. |
| GET | `/admin/dashboard/loans-by-faculty?range=1w\|1m\|6m\|1y` | Multi-series line chart checkout per fakultas. |
| GET | `/admin/dashboard/visitors?range=1w\|1m` | Pengunjung unik per hari. |

### GET `/admin/dashboard/kpis`

Respons contoh:

```json
{
  "data": {
    "activeBookTitles": 1250,
    "totalCopies": 4200,
    "availableCopies": 3100,
    "activeMembers": { "total": 1800, "students": 1650, "lecturers": 150 },
    "activeCategories": 28
  },
  "meta": { "asOf": "2026-12-30T09:00:00.000Z", "requestId": "req_03" }
}
```

### GET `/admin/dashboard/loans-by-faculty?range=1m`

- `1w`: 7 bucket harian.
- `1m`: 30 bucket harian.
- `6m`: 6 bucket bulanan.
- `1y`: 12 bucket bulanan.

```json
{
  "data": {
    "range": "1m",
    "bucket": "DAY",
    "timezone": "Asia/Jakarta",
    "series": [
      { "facultyId": "fac_01", "facultyName": "Fakultas Teknik", "data": [ { "period": "2026-12-01", "count": 12 } ] },
      { "facultyId": "fac_02", "facultyName": "Fakultas Ekonomi", "data": [ { "period": "2026-12-01", "count": 8 } ] }
    ]
  },
  "meta": { "requestId": "req_04" }
}
```

Nilai tanggal yang tidak memiliki peminjaman harus dikembalikan sebagai `count: 0` agar garis grafik tidak terputus secara tidak sengaja.

### GET `/admin/dashboard/visitors?range=1w`

```json
{
  "data": {
    "range": "1w",
    "bucket": "DAY",
    "timezone": "Asia/Jakarta",
    "points": [
      { "date": "2026-12-24", "uniqueVisitors": 80 },
      { "date": "2026-12-25", "uniqueVisitors": 43 }
    ]
  },
  "meta": { "requestId": "req_05" }
}
```

## 8. Admin — anggota

| Method | Path | Keterangan |
|---|---|---|
| GET | `/admin/members` | Daftar anggota. |
| GET | `/admin/members/:userId` | Detail anggota. |
| PATCH | `/admin/members/:userId/status` | Ubah status akun. |
| POST | `/admin/members/:userId/password-reset` | Kirim email reset password. |

Query `GET /admin/members`: `q`, `role`, `facultyId`, `studyProgramId`, `cohortYear`, `accountStatus`, `page`, `limit`, `sort`, `order`.

Body perubahan status:

```json
{ "accountStatus": "SUSPENDED", "reason": "Keanggotaan perlu diverifikasi ulang." }
```

Body reset tidak memuat password:

```json
{ "delivery": "EMAIL" }
```

Respons hanya menyatakan permintaan diproses, tanpa menyertakan token. Untuk mencegah enumerasi email pada operasi admin, admin tetap harus punya izin dan sistem mencatat target aksi di audit log.

## 9. Admin — buku dan kategori

| Method | Path | Keterangan |
|---|---|---|
| GET | `/admin/books` | Daftar buku termasuk arsip. |
| POST | `/admin/books` | Buat buku. |
| GET | `/admin/books/:bookId` | Detail admin. |
| PATCH | `/admin/books/:bookId` | Update metadata. |
| POST | `/admin/books/:bookId/archive` | Arsipkan buku. |
| GET | `/admin/books/:bookId/copies` | Daftar eksemplar. |
| POST | `/admin/books/:bookId/copies` | Tambahkan eksemplar. |
| PATCH | `/admin/copies/:copyId` | Update kode/status inventaris yang diizinkan. |
| GET | `/admin/categories` | Daftar kategori. |
| POST | `/admin/categories` | Buat kategori. |
| PATCH | `/admin/categories/:categoryId` | Ubah kategori. |
| POST | `/admin/categories/:categoryId/archive` | Nonaktifkan kategori. |

Contoh membuat buku:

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

Contoh tambah eksemplar:

```json
{ "inventoryCode": "LIB-TI-000123", "conditionNote": "Kondisi awal baik." }
```

## 10. Admin — transaksi dan riwayat

| Method | Path | Keterangan |
|---|---|---|
| GET | `/admin/loans/today` | Transaksi tanggal lokal hari ini. |
| POST | `/admin/loans` | Checkout satu eksemplar untuk anggota. |
| GET | `/admin/loans` | Riwayat transaksi dengan search/filter. |
| GET | `/admin/loans/:loanId` | Detail transaksi. |
| POST | `/admin/loans/:loanId/return` | Proses pengembalian dan kondisi. |
| POST | `/admin/loans/:loanId/dispensation` | Beri dispensasi denda kerusakan. |
| POST | `/admin/loans/:loanId/correction` | Koreksi administratif khusus dengan alasan dan audit; dibatasi untuk admin berwenang. |

### POST `/admin/loans` — checkout

```json
{
  "userId": "usr_01",
  "copyId": "copy_01",
  "notes": "Peminjaman di loket utama."
}
```

Server harus mengunci/mengecek eksemplar di transaksi DB; jika telah dipinjam oleh request lain, balas `409 BOOK_COPY_UNAVAILABLE`. Server menentukan role borrower, `dueDate`, `bookPriceAtCheckout`, `borrowedAt`, dan admin dari token; client tidak boleh mengirim field tersebut.

### GET `/admin/loans` — riwayat

Parameter search:

- `q`: pencarian umum nama/judul buku/kategori/nama peminjam/nama admin.
- `category`: nama atau ID kategori.
- `bookName`: nama/judul buku.
- `borrowerName`: nama peminjam.
- `adminName`: nama admin yang memproses.
- `cohortYear`: angkatan mahasiswa.

Filter:

- `facultyId`, `studyProgramId`, `borrowerRole=MAHASISWA|DOSEN`, `status=BORROWED|OVERDUE|RETURNED`.
- `from`, `to` berdasarkan tanggal checkout lokal.
- `page`, `limit`, `sort`, `order`.

Parameter pencarian dan filter di atas boleh dikombinasikan. Gunakan snapshot data peminjam pada saat checkout untuk laporan historis yang stabil.

### POST `/admin/loans/:loanId/return`

Untuk kondisi selain `LOST`:

```json
{
  "condition": "MODERATE_2",
  "conditionNotes": "Sampul sobek dan beberapa halaman terlepas.",
  "copyNextStatus": "REPAIR"
}
```

Untuk `LOST`:

```json
{
  "condition": "LOST",
  "conditionNotes": "Eksemplar tidak dapat ditemukan saat pengembalian.",
  "lostResolution": "FINE"
}
```

atau `lostResolution: "REPLACEMENT"`. Field `copyNextStatus` hanya dapat dipilih dari allowlist untuk kondisi non-LOST dan ditolak (422) bila dikirim untuk `LOST`; status copy untuk `LOST` selalu `LOST`. Untuk `REPLACEMENT`, penggantian wajib selesai dalam 30 hari kalender sejak `returnedLocalDate`; lewat batas dikonversi ke `FINE` lewat `POST /admin/loans/:loanId/correction` dengan alasan.

Respons:

```json
{
  "data": {
    "id": "loan_01",
    "status": "RETURNED",
    "returnedAt": "2026-12-30T09:00:00.000Z",
    "condition": "MODERATE_2",
    "lateDays": 2,
    "lateFineAmount": "4000.00",
    "damageRate": "0.20",
    "damageFineBeforeDispensation": "25000.00",
    "damageFineAmount": "25000.00",
    "totalFineAmount": "29000.00",
    "dispensationStatus": null
  },
  "meta": { "requestId": "req_06" }
}
```

Angka contoh di atas hanya ilustrasi; perhitungan final didasarkan pada snapshot harga dan role peminjam. `dispensationStatus` hanya `APPROVED`, `REJECTED`, atau `null` bila belum ada keputusan; nilai `NOT_REQUESTED` tidak dikirim API. Tidak ada endpoint quote/preview denda terpisah; client boleh menampilkan estimasi berlabel dan angka final diambil dari response return.

### POST `/admin/loans/:loanId/dispensation`

```json
{
  "approved": true,
  "reason": "Kerusakan terjadi karena insiden yang disetujui pengelola.",
  "waivedAmount": "25000.00"
}
```

Endpoint hanya berlaku jika ada denda kerusakan positif dan status `RETURNED`. `waivedAmount` tidak boleh melebihi denda kerusakan sebelum dispensasi. Untuk dispensasi penuh, kirim seluruh nominal yang tersisa. Simpan nominal sebelum dan sesudah dispensasi. Tidak menghapus denda keterlambatan. Admin yang memeriksa return boleh menjadi approver; tidak ada larangan approver sama dengan pemeriksa. Denda hanya dicatat sebagai tagihan; MVP tidak menyediakan status pembayaran.

## 11. Aturan konsistensi transaksi

- Satu Loan mengacu ke satu BookCopy.
- Checkout dan update status BookCopy harus atomik.
- Return dan update kondisi/status BookCopy harus atomik.
- Unique constraint atau lock diperlukan untuk mencegah dua loan aktif pada eksemplar yang sama.
- Hitung semua nominal di server; jangan percaya nilai fine/price/rate dari frontend.
- `Idempotency-Key` didukung pada operasi checkout/return untuk melindungi retry jaringan. Response disimpan 24 jam (`IDEMPOTENCY_TTL_HOURS=24`), di-scope per admin + endpoint. Key sama dengan request hash berbeda menghasilkan `409 CONFLICT`. Job cleanup menghapus key kedaluwarsa.
- Semua tanggal periode dashboard menggunakan zona waktu `APP_TIMEZONE`.

## 12. Matriks otorisasi ringkas

| Resource | Public | Member | Admin |
|---|---:|---:|---:|
| Katalog/detail/kategori aktif | Read | Read | Read/write |
| Profil sendiri | - | Read/write terbatas | Read (data anggota) |
| Riwayat pinjam sendiri | - | Read sendiri | Read semua |
| Anggota | - | - | Read/manage |
| Buku/kategori/eksemplar | - | - | Read/write |
| Loan checkout/return | - | - | Write |
| Dashboard dan audit | - | - | Read |
| Kunjungan analytics | Write minimal | Write minimal | Read agregat |

## 13. Catatan implementasi

- Controller hanya mengurai request dan mengembalikan response; business rules berada di service.
- DTO divalidasi menggunakan Zod; query parser membatasi enum/sort/limit.
- Serialisasi `Decimal` menjadi string agar tidak kehilangan presisi.
- Error Prisma dipetakan ke kode API yang stabil; detail SQL tidak pernah dikirim ke client.
- `requestId` dibuat oleh middleware dan ikut dicatat di log.
