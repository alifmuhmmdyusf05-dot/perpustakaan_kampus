# 00 — Product Scope & Execution Plan

## Metadata

- **Area:** Client / frontend
- **Stack target:** React + TypeScript + Vite
- **Platform:** Web responsif
- **API prefix:** `/api/v1`
- **Priority:** P0 — wajib dibaca sebelum implementasi

## 1. Product intent

Bangun antarmuka Sistem Informasi Perpustakaan Kampus yang memudahkan orang menemukan koleksi, mengelola akun anggota, dan menjalankan pekerjaan perpustakaan. Terdapat tiga pengalaman yang harus terasa berhubungan tetapi tidak dipaksa menjadi satu layout:

1. **Public discovery:** homepage, katalog, kategori, dan detail buku. Pengunjung tidak perlu login.
2. **Member self-service:** profil, keamanan akun, pinjaman aktif, riwayat, dan rincian transaksi milik sendiri.
3. **Admin workspace:** dashboard operasional, anggota, koleksi/buku/eksemplar, kategori, checkout, return, riwayat dan dispensasi.

Sasaran pengalaman: katalog mudah dipindai; status selalu dapat dipahami; tugas admin efisien; dashboard menyampaikan insight tanpa keramaian visual; interaksi terasa hidup tetapi tidak mengganggu.

## 2. Role dan kemampuan

| Role | Akses client |
|---|---|
| Pengunjung | Homepage, katalog, kategori aktif, detail buku. Tidak melihat data anggota atau transaksi privat. |
| `MAHASISWA` | Semua akses publik, profil, ganti password, ringkasan/riwayat/detail pinjaman milik sendiri. Masa pinjam 14 hari kalender; denda terlambat Rp2.000/hari. |
| `DOSEN` | Akses akun seperti mahasiswa. Tidak memiliki due date dan late fine. Damage fine tetap berlaku. |
| `ADMIN` | Workspace admin: dashboard, anggota, buku, eksemplar, kategori, transaksi, return, dispensasi/koreksi sesuai endpoint. |

Aturan keamanan: registrasi publik hanya menyediakan `MAHASISWA` dan `DOSEN`. Jangan menambahkan pilihan `ADMIN`. Akses admin harus berdasar user role dari server dan route guard client hanya membantu UX.

## 3. Route client yang disarankan

Path ini adalah route SPA internal, bukan endpoint backend. Konsistenkan link dan breadcrumb dengan daftar berikut.

| Route client | Halaman | Akses |
|---|---|---|
| `/` | Homepage | Public |
| `/katalog` | Katalog buku | Public |
| `/buku/:bookId` | Detail buku | Public |
| `/masuk` | Login | Public |
| `/daftar` | Registrasi | Public |
| `/verifikasi-email` | Status/aksi verifikasi email | Public |
| `/lupa-password` | Minta reset password | Public |
| `/reset-password` | Form password baru dengan token URL | Public |
| `/akun/profil` | Profil anggota | Member |
| `/akun/keamanan` | Ganti password | Member |
| `/akun/pinjaman` | Ringkasan + riwayat pinjaman | Member |
| `/akun/pinjaman/:loanId` | Detail pinjaman milik sendiri | Member |
| `/admin` | Dashboard | Admin |
| `/admin/anggota` | Daftar anggota | Admin |
| `/admin/anggota/:userId` | Detail anggota | Admin |
| `/admin/buku` | Daftar buku | Admin |
| `/admin/buku/tambah` | Buat buku | Admin |
| `/admin/buku/:bookId` | Detail/edit buku dan eksemplar | Admin |
| `/admin/kategori` | Kelola kategori | Admin |
| `/admin/transaksi` | Transaksi hari ini + checkout/return | Admin |
| `/admin/transaksi/riwayat` | Riwayat transaksi | Admin |
| `/admin/transaksi/:loanId` | Detail transaksi | Admin |

Redirect tidak boleh menghapus intended destination. Setelah login sukses, kembalikan pengguna ke route tujuan yang aman; jika tidak ada, arahkan ke area sesuai role.

## 4. Batas MVP — jangan implementasikan sebagai fitur aktif

- Pembayaran denda online/payment gateway atau status lunas/belum lunas.
- SSO kampus, sinkronisasi SIAKAD, atau import otomatis dari sistem akademik.
- Reservasi buku, antrean pemesanan, perpanjangan mandiri.
- Antar-perpustakaan, e-book/DRM, multi-cabang.
- WhatsApp/SMS notification.
- Pengadaan, MARC penuh, akuntansi inventaris.
- CRUD master fakultas/prodi di admin; sumber menyatakan master data di-seed dan dibaca melalui endpoint publik.

Email hanya dipakai untuk verifikasi dan reset password melalui alur backend.

## 5. Urutan pengerjaan yang disarankan

### Phase A — Foundation

- `01_CLIENT_FOUNDATION.md`
- `DESIGN_DIRECTION.md`
- `DESIGN_SYSTEM.md`
- `02_APP_SHELL_AND_NAVIGATION.md`
- `13_API_CLIENT_AND_SERVER_STATE.md`
- `14_FEEDBACK_MOTION_AND_ACCESSIBILITY.md`

### Phase B — Public and identity

- `03_PUBLIC_HOME_AND_CATALOG.md`
- `04_BOOK_DETAIL.md`
- `05_AUTHENTICATION.md`
- `06_MEMBER_PROFILE_AND_SECURITY.md`

### Phase C — Member and admin

- `07_MEMBER_LOANS.md`
- `08_ADMIN_DASHBOARD.md`
- `09_ADMIN_MEMBERS.md`
- `10_ADMIN_BOOKS_AND_COPIES.md`
- `11_ADMIN_CATEGORIES.md`
- `12_ADMIN_LOAN_OPERATIONS.md`

### Phase D — Verification and release

- `15_TESTING_AND_RELEASE.md`
- `16_OPEN_DECISIONS_AND_CONTRACT_GAPS.md`

Dependencies dapat dikerjakan paralel setelah foundation stabil. Jangan membuat data mock permanen untuk menutupi endpoint yang belum tersedia.

## 6. Global definition of done

- Semua halaman terhubung ke API yang tepat dan menggunakan tipe DTO yang konsisten.
- Tidak ada data pribadi/loan pengguna lain yang bisa muncul melalui cache atau route client.
- Filter/search/pagination bekerja sesuai query API dan URL state.
- Status, tanggal, dan nominal mengikuti data server; tidak ada kalkulasi final denda di frontend.
- Loading, empty, error, success, disabled, unauthorized/forbidden state tersedia jika relevan.
- Layout responsif untuk desktop, tablet, dan mobile tanpa overflow horizontal yang tidak disengaja.
- Visual mengikuti `DESIGN_DIRECTION.md`, bukan template dashboard generik.
- Motion mematuhi `prefers-reduced-motion` dan tidak menunda tindakan.
- Keyboard, focus, label, error announcement, contrast, dan screen reader basics tervalidasi.
- Lint, typecheck, build, component tests, dan E2E alur utama lolos.
