# 08 — Admin Dashboard

## Endpoints

- `GET /api/v1/admin/dashboard/kpis`
- `GET /api/v1/admin/dashboard/loans-by-faculty?range=1w|1m|6m|1y`
- `GET /api/v1/admin/dashboard/visitors?range=1w|1m`

Semua request harus melalui session admin aktif. Jika role bukan ADMIN, UI tidak boleh menampilkan workspace admin; API tetap menjadi otoritas.

## 1. KPI content

API KPI:
- `activeBookTitles` — jumlah judul buku aktif. Ini headline “jumlah buku”.
- `totalCopies` — jumlah seluruh eksemplar.
- `availableCopies` — eksemplar tersedia.
- `activeMembers.total`, `students`, `lecturers`.
- `activeCategories`.

Jangan mengganti headline menjadi jumlah eksemplar. Tampilkan total/available copies sebagai metrik sekunder.

## 2. Layout and hierarchy

- Satu KPI atau insight utama dapat menempati ruang lebih besar.
- Breakdown anggota dan stok menjadi supporting metrics dengan ukuran lebih kecil.
- Chart peminjaman fakultas mendapat area terbesar karena multi-series dan butuh pembacaan.
- Chart pengunjung menjadi panel sekunder.
- Jangan menyusun semua metrik sebagai kartu kembar. Gunakan komposisi visual balance: dominan, pendamping, dan ruang kosong terencana.
- Jangan menambah trend percentage, comparison, atau target jika endpoint tidak menyediakan pembanding.

## 3. Loans by faculty chart

Range selector:
- `1w`: 7 bucket harian.
- `1m`: 30 bucket harian.
- `6m`: 6 bucket bulanan.
- `1y`: 12 bucket bulanan.

Render multi-series line chart berdasarkan `facultyName` dan array data period/count. Nilai tanggal tanpa peminjaman harus tampil sebagai `count: 0` sesuai API. Jangan membiarkan gap dianggap sebagai zero bila server mengirim data eksplisit; normalisasi hanya bila kontrak response diketahui.

Grouping berdasarkan fakultas peminjam pada waktu transaksi, bukan fakultas admin. Label timezone dari response (contoh `Asia/Jakarta`) digunakan untuk menjelaskan konteks periode.

Range change:
- query key memasukkan range.
- tampilkan loading state di chart saja, pertahankan layout dashboard.
- jangan reset KPI yang tidak perlu.
- hindari animasi chart panjang saat berganti range.

## 4. Visitors chart

Range hanya `1w` dan `1m`, bucket DAY. Tampilkan `uniqueVisitors` per tanggal. Keterangan: pengunjung dihitung sebagai sesi unik per tanggal, bukan total pageviews.

## 5. States

- Skeleton pada bagian KPI/chart, bukan satu overlay yang menutup dashboard.
- Empty chart bila belum ada data: jelaskan belum ada data dalam rentang tersebut.
- Error section-level dengan retry untuk chart yang gagal, dashboard lain tetap bisa dibaca.
- `asOf` jika disediakan ditampilkan sebagai waktu terakhir data dihitung.

## 6. Acceptance criteria

- KPI headline menampilkan `activeBookTitles`.
- Jumlah total/available copies terpisah.
- Breakdown student/lecturer tepat.
- Range chart sesuai pilihan dan bucket.
- Visitors 1w/1m menunjukkan unique sessions per date.
- Tidak ada data fiktif, trend palsu, atau chart dekoratif.
- Layout tidak menjadi grid kartu seragam.
