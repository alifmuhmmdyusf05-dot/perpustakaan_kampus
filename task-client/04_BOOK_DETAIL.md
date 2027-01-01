# 04 — Public Book Detail

## Endpoint

`GET /api/v1/public/books/:bookId`

Public; tidak perlu login.

## 1. Informasi yang harus disediakan

- Judul.
- Penulis (`authors`).
- ISBN bila tersedia.
- Penerbit dan tahun terbit bila tersedia.
- Cover dan fallback bila null/gagal.
- Deskripsi bila tersedia.
- Kategori buku.
- `totalCopies`, `availableCopies`, `availability`.

## 2. Layout

- Cover adalah anchor visual.
- Informasi buku mendapat ruang lebih lebar dari cover; jangan otomatis 50:50.
- Judul dan status availability berada di area awal sehingga status tidak terlewat.
- Metadata disusun sebagai daftar rapi (definition list atau blok ringkas).
- Deskripsi punya batas lebar baca dan dapat memuat teks panjang tanpa membuat halaman terlalu melebar.
- CTA kembali ke katalog dan mempertahankan query/filter sebelumnya bila route berasal dari katalog.

## 3. Availability UX

- `AVAILABLE`: tampilkan status “Tersedia” dengan jumlah eksemplar jika angka ada.
- `UNAVAILABLE`: tampilkan status “Tidak tersedia” atau padanan konsisten, beserta jumlah tersedia 0 bila data response menyatakan demikian.
- Jangan tampilkan tombol “Pinjam”, “Reservasi”, “Masukkan antrean”, atau “Perpanjang”; fitur ini bukan bagian MVP public/member.

## 4. States

- Loading: cover placeholder dengan rasio yang sama dan text skeleton.
- 404: halaman buku tidak ditemukan dengan link kembali ke katalog.
- Network/server error: retry dan link kembali.
- Cover 404/invalid: fallback cover; error cover tidak boleh menggagalkan detail.
- Metadata optional null: sembunyikan field tersebut dengan rapi, bukan menampilkan “null” atau dash berulang.

## 5. Acceptance criteria

- Semua field detail yang tersedia ditampilkan secara akurat.
- Ketersediaan mudah diketahui.
- Cover fallback tidak mengubah tinggi layout.
- Back to catalog mempertahankan konteks navigasi bila memungkinkan.
- Layout object-first, balance asimetris, dan mobile stacking mengikuti DESIGN_DIRECTION.
