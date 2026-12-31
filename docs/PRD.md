# PRD — Sistem Informasi Perpustakaan Kampus

- **Status:** Draft untuk validasi stakeholder
- **Versi:** 1.0
- **Tanggal:** 30 Desember 2026
- **Platform:** Web responsif
- **Stack target:** React TS, Express TS, Prisma ORM 7, MySQL

## 1. Ringkasan produk

Sistem Informasi Perpustakaan Kampus adalah aplikasi web untuk menemukan koleksi, mengelola akun anggota, dan menjalankan operasional peminjaman/pengembalian. Aplikasi memiliki dua area pengalaman utama: katalog dan layanan anggota untuk mahasiswa/dosen, serta workspace admin untuk pengelola perpustakaan.

Produk harus terasa seperti layanan kampus yang matang: katalog mudah dipindai, informasi status selalu jelas, pekerjaan administratif efisien, dan dashboard memberi gambaran aktivitas tanpa membebani pengguna dengan visual yang ramai.

## 2. Masalah yang ingin diselesaikan

1. Pencarian koleksi perlu dilakukan dari satu katalog dengan filter yang mudah dipahami.
2. Anggota membutuhkan akses mandiri untuk mengelola profil, keamanan akun, dan melihat pinjaman aktif maupun riwayat.
3. Petugas membutuhkan pencatatan peminjaman/pengembalian yang konsisten, termasuk kondisi buku, keterlambatan, denda, dan dispensasi.
4. Pimpinan/pengelola membutuhkan KPI dan tren penggunaan perpustakaan yang dapat difilter.
5. Riwayat transaksi perlu ditelusuri berdasarkan buku, kategori, peminjam, admin, prodi, fakultas, role, status, dan angkatan.

## 3. Tujuan dan indikator keberhasilan

| Tujuan | Indikator |
|---|---|
| Memudahkan penemuan buku | Pengguna dapat mencari buku berdasarkan judul, penulis, ISBN, penerbit, dan kategori; filter dapat dikombinasikan. |
| Mengurangi pekerjaan manual | Peminjaman, pengembalian, perhitungan denda, dan perubahan stok tercatat pada satu alur transaksi. |
| Transparansi layanan anggota | Anggota dapat melihat status pinjaman, tanggal jatuh tempo, dan rincian denda. |
| Meningkatkan kontrol operasional | Admin dapat melihat transaksi hari ini, keterlambatan, dan riwayat dengan filter. |
| Menyediakan insight penggunaan | Dashboard menampilkan jumlah koleksi, anggota aktif, kategori, peminjaman per fakultas, dan pengunjung. |
| Menjaga kualitas pengalaman | Alur utama dapat digunakan via desktop dan mobile, feedback jelas, aksesibilitas keyboard, dan reduced-motion tersedia. |

## 4. Bukan tujuan MVP

- Integrasi pembayaran denda secara online/payment gateway.
- Integrasi SSO kampus, sistem akademik/SIAKAD, atau sinkronisasi data otomatis.
- Reservasi buku, antrean pemesanan, perpanjangan mandiri, antar-perpustakaan, dan e-book/DRM.
- Notifikasi WhatsApp/SMS. Email untuk verifikasi dan reset password disiapkan sebagai integrasi dasar.
- Multi-cabang perpustakaan dengan aturan stok per cabang.
- Pengadaan, katalogisasi MARC penuh, dan akuntansi inventaris.

## 5. Persona dan hak akses

### 5.1 Pengunjung

Belum login. Dapat melihat homepage, katalog, kategori, dan detail buku. Tidak dapat melihat data anggota atau transaksi.

### 5.2 Mahasiswa

Dapat mendaftar, login, mengubah profil dan password, menelusuri katalog, serta melihat pinjaman/riwayat miliknya. Masa pinjam 14 hari kalender dengan hari pertama dihitung sehari setelah tanggal peminjaman. Denda keterlambatan Rp2.000 per hari.

### 5.3 Dosen

Fitur akun sama dengan mahasiswa. Tidak memiliki batas tanggal jatuh tempo dan tidak dikenakan denda keterlambatan. Denda kerusakan tetap berlaku untuk dosen sama seperti role lain.

### 5.4 Admin perpustakaan

Mengelola anggota, buku, kategori, eksemplar, transaksi, pengembalian, kondisi buku, dispensasi, dan dashboard. Aksi admin wajib tercatat di audit log.

> Role admin tidak boleh dipilih dari form registrasi publik. Pembuatan admin dilakukan melalui seed awal atau undangan admin yang sudah terautentikasi.

## 6. Ruang lingkup fungsional

### 6.1 Area publik dan katalog

- Homepage menampilkan katalog buku, pencarian cepat, kategori pilihan, dan buku terbaru/unggulan bila data tersedia.
- Search minimal mencakup judul, penulis, ISBN, dan penerbit.
- Filter kategori, ketersediaan, fakultas/koleksi bila relevan; sorting judul, terbaru, dan popularitas/peminjaman.
- Pagination server-side; URL query mencerminkan filter agar dapat dibagikan dan di-refresh.
- Detail buku menampilkan metadata, kategori, deskripsi, jumlah eksemplar tersedia, dan status ketersediaan.
- Pengunjung dapat melihat katalog tanpa login.

### 6.2 Autentikasi dan akun

- Registrasi untuk mahasiswa/dosen.
- Verifikasi email kampus dan validasi data keanggotaan sesuai kebijakan.
- Login/logout, refresh session, lupa password, reset password.
- Profil: nama, email kampus, nomor HP, role, fakultas, prodi, dan angkatan (untuk mahasiswa).
- Ganti password wajib meminta password saat ini.
- Akun dapat berstatus `PENDING`, `ACTIVE`, `SUSPENDED`, atau `DISABLED`.

### 6.3 Area anggota

- Ringkasan pinjaman aktif.
- Riwayat pinjaman dengan pagination dan filter status/tanggal.
- Detail pinjaman: buku/eksemplar, tanggal pinjam, jatuh tempo (jika ada), pengembalian, kondisi saat dikembalikan, denda keterlambatan, denda kerusakan, dispensasi, dan status penyelesaian.
- Anggota hanya boleh membaca data miliknya sendiri.

### 6.4 Dashboard admin

KPI utama:

1. Jumlah judul buku aktif.
2. Jumlah anggota aktif, dengan breakdown mahasiswa dan dosen.
3. Jumlah kategori aktif.
4. Multi-series line chart peminjaman per fakultas dengan rentang 1 minggu, 1 bulan, 6 bulan, dan 1 tahun.
5. Bar/column chart pengunjung untuk rentang 1 minggu dan 1 bulan.

Konvensi agregasi:
- 1 minggu: bucket harian selama 7 hari terakhir.
- 1 bulan: bucket harian selama 30 hari terakhir.
- 6 bulan: bucket bulanan selama 6 bulan kalender terakhir (atau mingguan bila stakeholder memilih granularitas lebih tinggi; baseline MVP bulanan).
- 1 tahun: bucket bulanan selama 12 bulan kalender terakhir.
- Peminjaman dikelompokkan menurut fakultas peminjam pada waktu transaksi, bukan fakultas admin.
- Pengunjung adalah sesi unik per tanggal berdasarkan identifier sesi pihak pertama.

### 6.5 Kelola anggota

- Daftar anggota dengan search nama/email/nomor anggota.
- Filter role, fakultas, prodi, angkatan, dan status akun.
- Detail anggota menampilkan data profil dan ringkasan pinjaman.
- Admin dapat mengaktifkan/menangguhkan akun.
- Admin dapat memulai reset password; sistem mengirim link/token sekali pakai ke email terdaftar. Admin tidak boleh membaca password atau memilih password baru pengguna.

### 6.6 Kelola buku dan kategori

- CRUD metadata buku.
- Pengelolaan kategori dan relasi buku-kategori.
- Pengelolaan eksemplar fisik, barcode/kode inventaris, dan status eksemplar.
- Buku yang sudah pernah dipinjam tidak boleh dihapus permanen; gunakan arsip/nonaktif.
- ISBN dan kode inventaris harus unik bila diisi.

### 6.7 Transaksi dan pengembalian

- Daftar transaksi hari ini.
- Admin mencatat peminjaman dengan memilih anggota dan eksemplar tersedia.
- Admin mencatat pengembalian dan memilih kondisi buku dari daftar baku.
- Sistem menghitung denda keterlambatan dan kerusakan sesuai aturan.
- Admin dapat meminta/menyetujui dispensasi denda kerusakan dengan alasan; semua perubahan dicatat.
- Riwayat transaksi memiliki search: kategori buku, nama/judul buku, nama peminjam, nama admin yang bertugas, dan angkatan mahasiswa.
- Filter: prodi, fakultas, role peminjam (mahasiswa/dosen), status transaksi. Filter angkatan juga disediakan sebagai filter khusus selain search.

## 7. Aturan bisnis inti

### 7.1 Masa pinjam mahasiswa

- Tanggal peminjaman = tanggal kalender lokal ketika checkout dilakukan.
- Hari pertama masa pinjam adalah hari kalender berikutnya.
- `dueDate = checkoutDate + 14 hari kalender`.
- Contoh: dipinjam tanggal 1, hari ke-1 adalah tanggal 2, hari ke-14 adalah tanggal 15; tanggal 15 masih dapat dikembalikan tanpa denda.
- Status menjadi `OVERDUE` mulai tanggal kalender setelah `dueDate` apabila belum dikembalikan.
- `lateDays = max(0, tanggalPengembalian - dueDate)` dalam hari kalender; untuk pinjaman yang belum kembali, gunakan tanggal hari ini.
- Denda keterlambatan mahasiswa = `lateDays × Rp2.000`.

### 7.2 Masa pinjam dosen

- `dueDate = null` (tanpa jatuh tempo).
- Tidak memiliki status overdue dan denda keterlambatan.
- Peminjaman tetap harus dikembalikan dan tercatat.

### 7.3 Status transaksi

| Status | Makna |
|---|---|
| `BORROWED` | Eksemplar masih berada pada peminjam dan belum melewati jatuh tempo (atau pinjaman dosen). |
| `OVERDUE` | Eksemplar belum kembali dan tanggal lokal saat ini melewati `dueDate`; hanya untuk mahasiswa. |
| `RETURNED` | Pengembalian sudah dicatat oleh admin. |

Status `OVERDUE` adalah status operasional yang diperbarui job terjadwal dan direkonsiliasi saat query agar tidak bergantung hanya pada jadwal job.

### 7.4 Kondisi pengembalian dan biaya kerusakan

| Kondisi | Kode | Denda dari harga snapshot |
|---|---|---:|
| Baik | `GOOD` | 0% |
| Rusak ringan 1 | `LIGHT_1` | 0% |
| Rusak ringan 2 | `LIGHT_2` | 0% |
| Rusak ringan 3 | `LIGHT_3` | 5% |
| Rusak sedang 1 | `MODERATE_1` | 10% |
| Rusak sedang 2 | `MODERATE_2` | 20% |
| Rusak berat | `SEVERE` | 50% |
| Hilang | `LOST` | 60% atau diganti dengan buku pengganti |

- Formula: `damageFine = round(bookPriceAtCheckout × rate)` dalam rupiah bulat.
- Untuk kondisi `LOST`, admin memilih penyelesaian `FINE` (60%) atau `REPLACEMENT` (anggota mengganti buku dengan judul/ISBN sama atau setara yang disetujui admin). Jangan mengenakan denda 60% sekaligus meminta penggantian buku. Penggantian wajib selesai dalam 30 hari kalender sejak tanggal pengembalian; bila lewat, admin mengonversi ke `FINE` lewat endpoint correction dengan alasan dan audit.
- Dispensasi dapat diberikan untuk semua kondisi yang menghasilkan denda (`LIGHT_3`, `MODERATE_1`, `MODERATE_2`, `SEVERE`, `LOST` pada opsi denda). Dispensasi bernilai `WAIVED`, wajib berisi alasan, admin penyetuju, dan timestamp. Admin yang memeriksa pengembalian boleh menjadi admin penyetuju.
- Denda dicatat sebagai tagihan; MVP tidak melacak status lunas/belum lunas atau bukti pembayaran.
- Kondisi dimasukkan admin yang bertugas setelah pemeriksaan fisik. Sistem hanya menghitung nominal; sistem tidak menilai tingkat kerusakan otomatis.
- Denda keterlambatan dan kerusakan disimpan terpisah.

### 7.5 Ketersediaan eksemplar

- Checkout hanya dapat dilakukan pada eksemplar `AVAILABLE`.
- Checkout mengubah eksemplar menjadi `BORROWED` dalam transaksi database yang atomik.
- Pengembalian `GOOD`, `LIGHT_1`, atau `LIGHT_2` mengembalikan eksemplar ke `AVAILABLE`, kecuali admin menandainya untuk pemeriksaan.
- Kondisi `LIGHT_3`, `MODERATE_1`, `MODERATE_2`, dan `SEVERE` default ke `REPAIR`; admin dapat mengubah status setelah perbaikan.
- `LOST` mengubah eksemplar menjadi `LOST`.

### 7.6 Kebijakan harga dan pembulatan

- Harga disimpan sebagai `DECIMAL(12,2)` dan disalin ke `Loan.bookPriceAtCheckout`.
- Perhitungan persentase dibulatkan ke rupiah terdekat (`ROUND_HALF_UP`) secara konsisten pada server.
- Mata uang adalah IDR; UI menampilkan format `id-ID`.

## 8. Kebutuhan UX dan arahan visual

- Gunakan satu keluarga font utama (misalnya Inter variable) dengan variasi weight dan ukuran; jangan menambah banyak typeface.
- Palet utama netral hangat/putih, teks gelap, abu-abu bertingkat, dan satu aksen brand yang konsisten. Warna semantik sukses/peringatan/bahaya dipakai seperlunya untuk status/feedback, bukan sebagai dekorasi.
- Hindari layout simetris yang terasa seperti template dashboard generik. Gunakan komposisi asimetris terkontrol: sidebar stabil, area kerja dengan grid editorial, hero katalog yang lebih lebar di satu sisi, kartu KPI dengan ukuran/penekanan berbeda, serta panel pendamping yang mengikuti prioritas konten.
- Jangan mengorbankan konsistensi: alignment, ritme spacing, ukuran komponen, dan hierarki tetap mengikuti design tokens.
- Interaksi: hover/focus states halus, transisi halaman/overlay singkat, skeleton loading, optimistic feedback hanya untuk aksi yang aman, dan progress state pada aksi server.
- Feedback sukses menggunakan toast non-intrusif; error validasi ditempatkan dekat field; error transaksi kritis memakai pesan yang jelas dan tidak hilang terlalu cepat.
- Hormati `prefers-reduced-motion`; animasi tidak boleh menghambat pembaca layar atau pengguna keyboard.

## 9. Batasan, risiko, dan ketergantungan

- Data fakultas/prodi harus tersedia sebagai master data yang valid.
- Email verification dan reset password membutuhkan SMTP/email provider.
- Akurasi dashboard bergantung pada pencatatan peminjaman dan event pengunjung yang konsisten.
- Keputusan produksi 30 Desember 2026: dosen bebas denda keterlambatan saja; denda kerusakan tetap berlaku.
- Keputusan produksi 30 Desember 2026: KPI headline "jumlah buku" adalah jumlah judul aktif (`activeBookTitles`); jumlah eksemplar total/tersedia ditampilkan sebagai metrik tambahan.

## 10. Kriteria penerimaan tingkat produk

- Pengunjung bisa mencari, memfilter, membuka detail buku tanpa login.
- Pengguna dapat mendaftar/login dan melihat hanya data miliknya.
- Mahasiswa memperoleh jatuh tempo sesuai aturan hari ke-1 dimulai sehari setelah checkout; dosen tidak memiliki jatuh tempo.
- Pengembalian menghasilkan status, kondisi, denda, dan perubahan stok yang konsisten.
- Dispensasi memiliki alasan dan audit trail; hanya admin yang berwenang yang dapat menyetujuinya.
- Semua filter riwayat transaksi bekerja bersama, bukan saling menimpa.
- Grafik dashboard mengembalikan rentang dan bucket yang sesuai pilihan.
- Semua endpoint admin terlindungi RBAC; seluruh test integrasi utama lolos.
