# SRS — Software Requirements Specification

- **Versi:** 1.0 (Draft)
- **Sistem:** Sistem Informasi Perpustakaan Kampus
- **Referensi:** `PRD.md`, `API_SPEC.md`, `DATABASE_SPEC.md`

## 1. Pendahuluan

### 1.1 Tujuan dokumen

Dokumen ini mendefinisikan perilaku sistem, batasan, kebutuhan kualitas, dan kondisi penerimaan untuk implementasi dan pengujian. Setiap requirement memiliki ID agar dapat dirujuk dari issue, test case, dan pull request.

### 1.2 Konvensi

- **MUST** = wajib untuk MVP.
- **SHOULD** = sangat disarankan; dapat ditunda dengan keputusan tertulis.
- Semua nominal denda dalam IDR.
- Semua API menggunakan JSON kecuali upload berkas bila kelak ditambahkan.
- Waktu disimpan UTC; tanggal kebijakan dihitung pada `APP_TIMEZONE`.

### 1.3 Batas sistem

Sistem terdiri dari React SPA sebagai client, Express REST API sebagai server, MySQL sebagai database utama, dan layanan email eksternal untuk verifikasi/reset password. Browser tidak boleh mengakses database secara langsung.

## 2. Kelas pengguna dan izin

| Aktor | Hak utama |
|---|---|
| `PUBLIC` | Katalog, kategori, detail buku, registrasi, login, pencatatan sesi kunjungan. |
| `MAHASISWA` | Semua izin publik + profil sendiri + riwayat/pinjaman sendiri. |
| `DOSEN` | Semua izin mahasiswa dengan aturan jatuh tempo/denda keterlambatan dosen. |
| `ADMIN` | Seluruh modul admin, transaksi, pengelolaan master, dashboard, dan audit. |

Akun harus `ACTIVE` untuk memakai fitur yang memerlukan login. `PENDING`, `SUSPENDED`, dan `DISABLED` tidak boleh meminjam atau mengakses data privat.

## 3. Kebutuhan fungsional

### 3.1 Katalog dan penemuan buku

- **FR-CAT-001** Sistem MUST menyediakan homepage/katalog yang dapat diakses publik.
- **FR-CAT-002** Sistem MUST mendukung pencarian judul, penulis, ISBN, penerbit, dan deskripsi dengan parameter `q`.
- **FR-CAT-003** Sistem MUST mendukung filter kategori, status ketersediaan, dan pagination server-side.
- **FR-CAT-004** Sistem MUST menyediakan detail buku berisi metadata, kategori, deskripsi, harga bila kebijakan mengizinkan, serta total/tersedia eksemplar.
- **FR-CAT-005** Sistem MUST tidak mengekspos kode inventaris atau data peminjam pada katalog publik.
- **FR-CAT-006** Sistem SHOULD menyimpan filter pada URL query agar tautan hasil pencarian dapat dibagikan.

### 3.2 Registrasi dan autentikasi

- **FR-AUTH-001** Sistem MUST menyediakan registrasi role `MAHASISWA` dan `DOSEN`; role `ADMIN` tidak tersedia di registrasi publik.
- **FR-AUTH-002** Sistem MUST memvalidasi email unik, format email kampus, password policy, serta field wajib sesuai role.
- **FR-AUTH-003** Sistem MUST membuat akun baru berstatus `PENDING` sampai proses verifikasi/validasi yang dikonfigurasi selesai.
- **FR-AUTH-004** Sistem MUST menyediakan verifikasi email dengan token acak sekali pakai dan masa berlaku terbatas.
- **FR-AUTH-005** Sistem MUST menerbitkan access token berumur pendek dan refresh session yang dapat dirotasi/dicabut.
- **FR-AUTH-006** Sistem MUST menyediakan logout yang mencabut refresh session saat ini.
- **FR-AUTH-007** Sistem MUST menyediakan alur lupa/reset password dengan token sekali pakai; respons lupa password tidak boleh mengungkap apakah email terdaftar.
- **FR-AUTH-008** Password MUST di-hash menggunakan Argon2id; password plaintext tidak pernah disimpan atau dicatat.
- **FR-AUTH-009** Sistem MUST membatasi percobaan login dan pengiriman email reset untuk mitigasi brute force/abuse.

### 3.3 Profil anggota

- **FR-PROF-001** Pengguna aktif MUST dapat melihat profil sendiri.
- **FR-PROF-002** Pengguna aktif MUST dapat memperbarui nomor HP dan field profil yang diizinkan.
- **FR-PROF-003** Pengguna MUST memasukkan password saat ini untuk mengganti password.
- **FR-PROF-004** Perubahan email, role, fakultas, prodi, dan angkatan harus mengikuti kebijakan verifikasi; pengguna tidak boleh menaikkan role menjadi admin.
- **FR-PROF-005** Pengguna MUST tidak dapat mengakses profil privat pengguna lain dengan mengubah ID pada URL.

### 3.4 Riwayat pinjaman

- **FR-HIST-001** Pengguna MUST melihat daftar transaksi miliknya sendiri.
- **FR-HIST-002** Daftar MUST menampilkan judul buku, kode transaksi, tanggal pinjam, due date bila ada, status, tanggal kembali, dan ringkasan biaya.
- **FR-HIST-003** Detail transaksi MUST menampilkan rincian denda keterlambatan, kondisi pengembalian, denda kerusakan, keputusan dispensasi, serta admin yang memproses.
- **FR-HIST-004** Pengguna MUST tidak dapat mengubah status transaksi atau kondisi buku.

### 3.5 Dashboard admin

- **FR-DASH-001** Dashboard MUST menampilkan jumlah judul buku aktif.
- **FR-DASH-002** Dashboard MUST menampilkan jumlah anggota aktif total serta breakdown mahasiswa dan dosen.
- **FR-DASH-003** Dashboard MUST menampilkan jumlah kategori aktif.
- **FR-DASH-004** Dashboard MUST menyediakan multi-series line chart jumlah checkout per fakultas dengan pilihan 1 minggu, 1 bulan, 6 bulan, dan 1 tahun.
- **FR-DASH-005** Dashboard MUST menyediakan bar/column chart pengunjung dengan pilihan 1 minggu dan 1 bulan.
- **FR-DASH-006** Dashboard MUST menampilkan label rentang, unit, dan zona waktu agar grafik tidak disalahartikan.
- **FR-DASH-007** Dashboard MUST menampilkan empty state ketika belum ada data dan tidak membuat nilai dummy.

### 3.6 Kelola anggota

- **FR-MEM-001** Admin MUST dapat melihat daftar anggota dengan pagination dan search.
- **FR-MEM-002** Admin MUST dapat memfilter role, fakultas, prodi, angkatan, dan status akun.
- **FR-MEM-003** Admin MUST dapat melihat detail anggota dan riwayat pinjamnya.
- **FR-MEM-004** Admin MUST dapat mengubah status akun menjadi active/suspended/disabled sesuai izin.
- **FR-MEM-005** Admin MUST dapat memulai reset password dengan mengirim token/link ke email anggota; admin tidak boleh mendapatkan password baru dalam plaintext.

### 3.7 Kelola buku dan kategori

- **FR-BOOK-001** Admin MUST dapat membuat, memperbarui, dan mengarsipkan metadata buku.
- **FR-BOOK-002** Admin MUST dapat menambahkan dan mengelola eksemplar fisik dengan kode inventaris unik.
- **FR-BOOK-003** Admin MUST dapat mengelola kategori dan relasi buku-kategori.
- **FR-BOOK-004** Sistem MUST menolak checkout jika tidak ada eksemplar berstatus available.
- **FR-BOOK-005** Buku yang memiliki riwayat transaksi tidak boleh dihapus permanen melalui API operasional.

### 3.8 Transaksi pinjam/kembali

- **FR-LOAN-001** Admin MUST dapat melihat transaksi yang dibuat pada tanggal lokal hari ini.
- **FR-LOAN-002** Admin MUST dapat membuat transaksi pinjam untuk satu eksemplar available dan satu anggota aktif.
- **FR-LOAN-003** Checkout dan perubahan status eksemplar MUST atomik agar tidak terjadi double lending.
- **FR-LOAN-004** Mahasiswa MUST memperoleh due date 14 hari kalender setelah tanggal checkout lokal.
- **FR-LOAN-005** Dosen MUST memperoleh `dueDate = null` dan denda keterlambatan nol.
- **FR-LOAN-006** Status mahasiswa yang belum kembali MUST menjadi overdue setelah tanggal lokal melewati due date.
- **FR-LOAN-007** Admin MUST memasukkan kondisi buku saat pengembalian.
- **FR-LOAN-008** Sistem MUST menghitung denda kerusakan berdasarkan snapshot harga dan rate kondisi.
- **FR-LOAN-009** Untuk buku hilang admin MUST memilih denda 60% atau penggantian buku; keduanya tidak boleh ditagihkan sekaligus. Penggantian MUST selesai dalam 30 hari kalender sejak tanggal pengembalian; bila lewat, konversi ke denda hanya lewat koreksi administratif beralasan dan diaudit.
- **FR-LOAN-010** Dispensasi MUST memerlukan alasan dan admin penyetuju; keputusan dicatat di audit log. Admin pemeriksa pengembalian boleh menjadi penyetuju.
- **FR-LOAN-011** Pengembalian, kondisi, nominal denda, dan status eksemplar MUST disimpan dalam satu transaksi database.
- **FR-LOAN-012** Transaksi yang sudah returned tidak boleh diproses return kembali kecuali alur koreksi khusus admin yang diaudit.

### 3.9 Riwayat transaksi admin

- **FR-TRX-001** Admin MUST dapat mencari berdasarkan kategori, nama/judul buku, nama peminjam, nama admin, dan angkatan.
- **FR-TRX-002** Admin MUST dapat memfilter prodi, fakultas, role peminjam, status transaksi, dan angkatan.
- **FR-TRX-003** Search dan seluruh filter MUST dapat digunakan bersamaan.
- **FR-TRX-004** Hasil MUST dapat diurutkan dan dipaginasi di server.
- **FR-TRX-005** Hasil MUST menampilkan nama dan snapshot fakultas/prodi/angkatan saat transaksi agar riwayat tidak berubah ketika data keanggotaan diperbarui.

### 3.10 Pengunjung dan audit

- **FR-AN-001** Client MUST dapat mengirim event kunjungan halaman publik dengan ID sesi pihak pertama.
- **FR-AN-002** Server MUST membatasi frekuensi event per sesi agar refresh berulang tidak menggelembungkan metrik.
- **FR-AN-003** Pengunjung dihitung sebagai sesi unik per hari, bukan jumlah seluruh pageview.
- **FR-AUD-001** Perubahan penting oleh admin MUST dicatat dengan aktor, waktu, jenis aksi, objek, dan metadata minimum yang aman.
- **FR-AUD-002** Token, password, dan data rahasia MUST tidak dimasukkan ke audit log.

## 4. State machine dan aturan perhitungan

### 4.1 Status loan

```mermaid
stateDiagram-v2
    [*] --> BORROWED: checkout sukses
    BORROWED --> OVERDUE: mahasiswa, localDate > dueDate
    BORROWED --> RETURNED: return dicatat
    OVERDUE --> RETURNED: return dicatat
    RETURNED --> [*]
```

Untuk dosen tidak ada transisi ke `OVERDUE`.

### 4.2 Pseudocode tanggal dan denda

```text
checkoutLocalDate = dateInTimezone(now, APP_TIMEZONE)
if borrower.role == MAHASISWA:
    dueDate = checkoutLocalDate + 14 calendar days
else if borrower.role == DOSEN:
    dueDate = null

if borrower.role == MAHASISWA and dueDate != null:
    referenceDate = returnedLocalDate ?? todayLocalDate
    lateDays = max(0, daysBetween(dueDate, referenceDate))
    lateFine = lateDays * 2000
else:
    lateDays = 0
    lateFine = 0

rate = { GOOD:0, LIGHT_1:0, LIGHT_2:0, LIGHT_3:0.05,
         MODERATE_1:0.10, MODERATE_2:0.20, SEVERE:0.50, LOST:0.60 }
```

`daysBetween(dueDate, referenceDate)` bernilai 0 pada due date dan 1 pada hari berikutnya.

### 4.3 Perubahan status otomatis

Worker terjadwal menjalankan rekonsiliasi status `BORROWED` ke `OVERDUE` setiap hari setelah pergantian tanggal kampus dan dapat dijalankan ulang dengan aman. Endpoint list/detail tetap menghitung status efektif berdasarkan tanggal untuk menghindari keterlambatan job.

## 5. Kebutuhan non-fungsional

### 5.1 Keamanan

- **NFR-SEC-001** Seluruh produksi wajib menggunakan HTTPS.
- **NFR-SEC-002** Password disimpan dengan Argon2id; parameter hash mengikuti rekomendasi library yang dipakai dan diuji pada lingkungan produksi.
- **NFR-SEC-003** Access token berumur pendek (baseline 15 menit); refresh token berumur terbatas (baseline 7–30 hari), disimpan sebagai hash di server dan dirotasi tiap refresh.
- **NFR-SEC-004** Middleware RBAC memeriksa role dan status akun pada setiap route privat.
- **NFR-SEC-005** Input divalidasi dengan Zod di server; output tidak memuat password hash/token reset.
- **NFR-SEC-006** Terapkan Helmet, CORS allowlist, rate limit, batas ukuran body, dan proteksi terhadap brute force.
- **NFR-SEC-007** Query database menggunakan Prisma parameterized query; hindari raw SQL kecuali benar-benar diperlukan dan direview.
- **NFR-SEC-008** Log harus disensor untuk Authorization, cookies, password, token, nomor HP bila tidak diperlukan.
- **NFR-SEC-009** Rahasia disimpan dalam environment/secret manager, bukan source control.
- **NFR-SEC-010** Perubahan stok dan transaksi dilakukan dalam database transaction dengan constraint/locking yang sesuai.

### 5.2 Kinerja

- **NFR-PERF-001** Target awal: p95 API katalog dan profil < 500 ms pada dataset dan beban uji yang disepakati, tidak termasuk jaringan eksternal.
- **NFR-PERF-002** Semua daftar besar menggunakan pagination server-side dan indeks yang sesuai.
- **NFR-PERF-003** Dashboard menggunakan agregasi query yang dibatasi periode; pertimbangkan tabel agregat/cache bila data tumbuh.
- **NFR-PERF-004** Gambar sampul menggunakan ukuran thumbnail/responsive dan lazy loading.

### 5.3 Reliabilitas dan integritas

- **NFR-REL-001** Checkout/return harus idempotent atau menolak duplikasi secara aman.
- **NFR-REL-002** Operasi multi-tabel untuk loan wajib menggunakan transaksi database.
- **NFR-REL-003** Backup database otomatis dan uji pemulihan dilakukan berkala.
- **NFR-REL-004** Job overdue dapat dijalankan ulang tanpa menghasilkan denda ganda.

### 5.4 Usability dan aksesibilitas

- **NFR-UX-001** Layout responsive pada mobile, tablet, dan desktop.
- **NFR-UX-002** Semua kontrol utama dapat dipakai dengan keyboard dan memiliki focus indicator.
- **NFR-UX-003** Kontras teks mengikuti WCAG 2.2 AA sebagai target.
- **NFR-UX-004** Feedback tidak hanya mengandalkan warna; sertakan label/ikon/teks.
- **NFR-UX-005** Animasi menghormati `prefers-reduced-motion` dan tidak mengunci interaksi.
- **NFR-UX-006** Form menampilkan error dekat field dan ringkasan error untuk kegagalan submit.

### 5.5 Maintainability

- **NFR-MNT-001** TypeScript `strict: true` pada client dan server.
- **NFR-MNT-002** API memiliki version prefix `/api/v1`.
- **NFR-MNT-003** Domain business logic dipisahkan dari Express controller dan Prisma repository.
- **NFR-MNT-004** Lint, typecheck, unit test, integration test, dan migration check berjalan di CI.

## 6. Kebutuhan antarmuka eksternal

- **UI-001** Frontend berkomunikasi ke REST API JSON via HTTPS.
- **UI-002** Autentikasi API menggunakan `Authorization: Bearer <accessToken>`.
- **UI-003** Refresh token disimpan dalam cookie `HttpOnly`, `Secure` (production), `SameSite=Lax` atau kebijakan lebih ketat yang kompatibel dengan deployment.
- **UI-004** Grafik dashboard menerima data series dan bucket yang sudah diagregasi server.
- **UI-005** REST Client VS Code menguji endpoint dengan bearer token; endpoint refresh menggunakan cookie jar ekstensi.

## 7. Strategi pengujian dan acceptance

### 7.1 Unit test

- Perhitungan due date, hari keterlambatan, denda Rp2.000/hari.
- Rate kondisi buku, pembulatan persentase, opsi LOST fine/replacement, dan dispensasi.
- RBAC dan status akun.
- Agregasi bucket grafik dan jumlah sesi unik.

### 7.2 Integration test

- Registrasi, verifikasi, login, refresh rotation, logout, forgot/reset password.
- Checkout bersamaan pada eksemplar yang sama: tepat satu request berhasil.
- Return pada transaksi valid dan penolakan return ganda.
- Denda dan kondisi mengubah Loan serta BookCopy secara atomik.
- Filter riwayat menggabungkan query search + semua filter.
- Admin tidak dapat mengambil password atau token rahasia.

### 7.3 End-to-end test

- Pengunjung mencari dan membuka detail buku.
- Mahasiswa login dan melihat riwayat sendiri.
- Dosen membuat alur pinjaman tanpa due date.
- Admin checkout, return dengan kondisi, memberi dispensasi, dan melihat dashboard.

### 7.4 Acceptance scenario wajib

1. Mahasiswa checkout 1 Januari: due date 15 Januari; jika dikembalikan 15 Januari, denda telat Rp0; jika 16 Januari, denda Rp2.000.
2. Dosen checkout: due date null; dikembalikan kapan pun, denda keterlambatan Rp0.
3. Harga snapshot Rp100.000 dan kondisi `MODERATE_2`: denda kerusakan Rp20.000 sebelum dispensasi.
4. Harga snapshot Rp100.000 dan kondisi `LOST` dengan opsi replacement: denda uang Rp0, status eksemplar LOST, dan penggantian tercatat.
5. Dispensasi yang disetujui admin untuk kerusakan `SEVERE`: nominal denda efektif menjadi Rp0, nominal sebelum dispensasi tetap tersimpan untuk audit.
6. Pinjaman dosen yang belum kembali tidak pernah muncul sebagai overdue.

## 8. Keputusan tingkat produk (diputuskan 30 Desember 2026)

- Dosen bebas denda keterlambatan saja; denda kerusakan tetap berlaku untuk semua role termasuk dosen.
- Registrasi tidak memerlukan approval admin. Akun `PENDING` menjadi `ACTIVE` otomatis setelah verifikasi email kampus; admin hanya dapat menangguhkan/menonaktifkan.
- Denda kerusakan dihitung dan disimpan sebagai tagihan tercatat. MVP tidak memodelkan status paid/unpaid, bukti bayar, atau payment gateway; pembayaran dilakukan offline.
- Dispensasi boleh disetujui oleh admin yang sama dengan admin pemeriksa pengembalian. Alasan dan audit tetap wajib.
- KPI "jumlah buku" headline adalah jumlah judul aktif; total dan tersedia eksemplar ditampilkan terpisah.
- `LOST` diselesaikan dengan `FINE` 60% atau `REPLACEMENT` (pengganti disetujui admin, batas 30 hari kalender, konversi ke fine hanya lewat correction beralasan).
- `Idempotency-Key` didukung pada checkout/return dan response disimpan 24 jam.
- Zona waktu kampus `Asia/Jakarta`; retensi data mentah pengunjung 13 bulan.
