# 07 — Member Loans

## Endpoints

- `GET /api/v1/me/loans`
- `GET /api/v1/me/loans/:loanId`

## 1. Loans page `/akun/pinjaman`

Area utama:
- Ringkasan pinjaman aktif.
- Riwayat pinjaman dengan pagination.
- Filter status dan tanggal.
- Link ke detail satu pinjaman.

Query `GET /me/loans`:
- `status=BORROWED|OVERDUE|RETURNED`
- `from`, `to`
- `page`, `limit`
- `sort=borrowedAt|returnedAt|dueDate`
- `order`

Filter harus dikombinasikan dengan benar. URL search params perlu merepresentasikan filter/pagination seperti katalog.

## 2. Status and due date display

### Mahasiswa
- Masa pinjam 14 hari kalender.
- Hari pertama dihitung sehari setelah tanggal checkout.
- `dueDate = checkoutDate + 14 hari kalender`.
- Pengembalian pada `dueDate` masih tepat waktu.
- `OVERDUE` mulai hari kalender setelah due date jika belum kembali.
- Denda terlambat Rp2.000/hari; angka final dari server.

### Dosen
- `dueDate = null`.
- Jangan tampilkan label “Terlambat” atau denda keterlambatan.
- Gunakan kalimat “Tidak memiliki tanggal jatuh tempo” atau copy setara.

### Status
- `BORROWED`: sedang dipinjam dan belum lewat due date (atau dosen).
- `OVERDUE`: belum kembali dan melewati due date, hanya mahasiswa.
- `RETURNED`: telah dikembalikan.

Server mengevaluasi effective status pada tanggal lokal saat request. Jangan mengandalkan jam browser untuk menentukan status final.

## 3. Loan detail `/akun/pinjaman/:loanId`

Tampilkan jika disediakan API:
- Buku dan eksemplar/barcode snapshot.
- Tanggal pinjam.
- Due date (jika ada).
- Tanggal pengembalian (jika sudah).
- Kondisi pengembalian dan catatan.
- Late days dan late fine.
- Damage rate dan damage fine sebelum/sesudah dispensasi.
- Total fine.
- Status dispensasi `APPROVED`, `REJECTED`, atau `null`.
- Lost resolution bila kondisi `LOST`.

Late fine dan damage fine harus ditampilkan terpisah. Denda merupakan tagihan yang tercatat; MVP tidak memiliki status pembayaran atau bukti bayar. Jangan menambahkan UI “Bayar”, “Lunas”, upload bukti, atau outstanding balance workflow.

## 4. Privacy

- Anggota hanya dapat membaca transaksi milik sendiri.
- Bila server mengembalikan 404 untuk resource yang bukan milik pengguna, tampilkan detail tidak ditemukan/akses tidak tersedia tanpa membocorkan pemilik transaksi.
- Clear query cache saat logout atau perubahan user.

## 5. Acceptance criteria

- Ringkasan/riwayat memuat transaksi sendiri saja.
- Filter status/tanggal/page/sort/order konsisten dengan URL.
- Status dan due date mengikuti server.
- Dosen tidak ditampilkan memiliki due date/fine terlambat.
- Detail memisahkan denda keterlambatan dan kerusakan.
- Tidak ada fitur pembayaran atau perpanjangan mandiri.
