# 12 — Admin Dashboard Module

## Goal

Menyediakan KPI dan grafik operasional untuk admin/pengelola perpustakaan sesuai rentang waktu dan agregasi yang sudah ditentukan.

## Endpoints

| Method | Path | Auth |
|---|---|---|
| GET | `/api/v1/admin/dashboard/kpis` | ADMIN aktif |
| GET | `/api/v1/admin/dashboard/loans-by-faculty?range=` | ADMIN aktif |

`GET /admin/dashboard/visitors` dimiliki analytics/visitor module; dashboard UI dapat mengonsumsi keduanya.

## Tasks

### T12.1 — KPI endpoint

`GET /admin/dashboard/kpis` return:
- `activeBookTitles`: jumlah judul buku aktif (headline KPI "jumlah buku").
- `totalCopies`: jumlah seluruh eksemplar fisik.
- `availableCopies`: jumlah eksemplar dengan status AVAILABLE.
- `activeMembers.total`: seluruh akun anggota ACTIVE.
- `activeMembers.students`: anggota ACTIVE role MAHASISWA.
- `activeMembers.lecturers`: anggota ACTIVE role DOSEN.
- `activeCategories`: jumlah category aktif.
- `meta.asOf`: timestamp snapshot/as-of query dan `requestId`.

Admin bukan bagian total anggota mahasiswa/dosen. Judul buku dan eksemplar adalah metrik berbeda; jangan isi headline dengan jumlah copy.

Example response:
```json
{
  "data": {
    "activeBookTitles": 1250,
    "totalCopies": 4200,
    "availableCopies": 3100,
    "activeMembers": { "total": 1800, "students": 1650, "lecturers": 150 },
    "activeCategories": 28
  },
  "meta": { "asOf": "2026-12-30T09:00:00.000Z", "requestId": "req_..." }
}
```

### T12.2 — Loans by faculty endpoint

`GET /admin/dashboard/loans-by-faculty?range=1w|1m|6m|1y`

Bucket:
- `1w`: 7 bucket harian (7 hari terakhir).
- `1m`: 30 bucket harian (30 hari terakhir).
- `6m`: 6 bucket bulanan, 6 bulan kalender terakhir (MVP baseline monthly).
- `1y`: 12 bucket bulanan, 12 bulan kalender terakhir.

Output:
- `range`
- `bucket`: `DAY` untuk 1w/1m, `MONTH` untuk 6m/1y
- `timezone`: nilai APP_TIMEZONE (contoh API source `Asia/Jakarta`; jangan hardcode kecuali kampus memang berada di timezone tersebut)
- `series[]`: `facultyId`, `facultyName`, `data[]` dengan `period` dan `count`
- Sertakan count 0 untuk setiap bucket tanpa transaksi agar line chart tidak terputus.

Grouping wajib berdasarkan **faculty borrower snapshot ketika checkout**, bukan faculty admin saat proses peminjaman. Gunakan `facultyIdSnapshot`/`facultyNameSnapshot` agar perubahan profil borrower tidak mengubah history.

### T12.3 — Aggregation correctness

- Hitung checkout berdasarkan borrowedLocalDate/bucket lokal.
- Konsisten timezone dan batas awal/akhir interval.
- Tentukan bagaimana transaksi borrower tanpa faculty snapshot ditampilkan (exclude atau series "unknown"); keputusan belum ditentukan dan harus dicatat.
- Fakultas nonaktif yang mempunyai loan historis tetap dapat muncul pada report historis menggunakan snapshot name; jangan hilang karena join hanya ke faculty aktif.
- Performa: gunakan index `(facultyIdSnapshot, borrowedLocalDate)` dan test dataset realistis.

### T12.4 — Authorization and response

- Route admin-only.
- Range query wajib enum allowlist; invalid range -> 400.
- Response ikut success envelope/requestId.
- Data kosong tetap mengembalikan seluruh bucket count 0 bila faculty series diketahui; perilaku faculty tanpa loans sepanjang rentang perlu diputuskan.

## Acceptance criteria

- KPI menghitung judul aktif bukan copy.
- Active members memisahkan mahasiswa dan dosen.
- Total/available copies dan active categories akurat.
- Range chart sesuai bucket 7/30 harian atau 6/12 bulanan.
- Fakultas dikelompokkan dari snapshot borrower.
- Bucket tanpa loan diisi 0.
- Semua endpoint dashboard admin-only.
