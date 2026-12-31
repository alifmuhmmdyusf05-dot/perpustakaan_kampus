# TASK SERVER — Sistem Informasi Perpustakaan Kampus

> Paket handoff implementasi backend. Dokumen ini disusun dari PRD v1.0, API Specification REST API v1, Database Specification Prisma + MySQL, dan Project Structure & Engineering Guide. Paket ini dimaksudkan menjadi sumber instruksi kerja server untuk programmer maupun AI coding agent.

## Tujuan

Implementasikan backend aplikasi perpustakaan kampus menggunakan **Express 5 + TypeScript + Prisma ORM 7 + MySQL 8.0/8.4**. Backend melayani katalog publik, akun mahasiswa/dosen, workspace admin, transaksi pinjam-kembali, perhitungan denda, dashboard, analytics, dan audit.

Semua task pada folder ini adalah lingkup **server**. Pembuatan halaman React, komponen UI, routing frontend, dan desain visual frontend bukan bagian paket ini.

## Cara memakai folder

1. Mulai dari dokumen ini untuk memahami batasan, arsitektur, aturan global, dan urutan implementasi.
2. Kerjakan dokumen task bernomor sesuai dependency. Tiap file memuat konteks dan acceptance criteria mandiri.
3. Gunakan `17_OPEN_DECISIONS.md` untuk hal yang belum diputuskan di sumber. Jangan menebak atau membuat business rule baru.
4. Gunakan `16_TESTING_AND_RELEASE.md` sebagai quality gate untuk seluruh module.
5. Setelah module selesai, tandai checklist-nya di task terkait dan lampirkan bukti test.

## Dokumen dalam paket

| File | Module / tanggung jawab |
|---|---|
| `00_SERVER_OVERVIEW.md` | Kontrak global, struktur server, pola arsitektur, dependensi, urutan build |
| `01_FOUNDATION_BOOTSTRAP.md` | Express app, config, environment, logging, request ID, response dan error handler |
| `02_DATABASE_PRISMA.md` | Model Prisma, enum, relasi, indeks, migrasi, seed, invariant database |
| `03_SECURITY_MIDDLEWARE.md` | Auth middleware, role/status guard, validasi, rate limit, keamanan HTTP |
| `04_AUTH_MODULE.md` | Registrasi, verifikasi email, login, refresh, logout, reset password |
| `05_USERS_AND_MASTER_DATA.md` | Profil sendiri `/me`, master fakultas dan program studi |
| `06_MEMBERS_MODULE.md` | Admin mengelola anggota, status akun, reset password oleh admin |
| `07_PUBLIC_CATALOG_MODULE.md` | Katalog publik, pencarian, filter, detail buku, kategori publik |
| `08_BOOKS_AND_COPIES_MODULE.md` | CRUD buku, arsip buku, pengelolaan eksemplar dan inventaris |
| `09_CATEGORIES_MODULE.md` | CRUD kategori dan relasi buku-kategori |
| `10_LOANS_CORE_MODULE.md` | Checkout, daftar transaksi, riwayat, detail, return, status, denda |
| `11_DISPENSATION_AND_CORRECTION.md` | Dispensasi denda kerusakan, LOST replacement, koreksi administratif |
| `12_DASHBOARD_MODULE.md` | KPI admin dan agregasi peminjaman per fakultas |
| `13_VISIT_ANALYTICS_MODULE.md` | Event pengunjung unik dan endpoint analytics visit |
| `14_AUDIT_AND_IDEMPOTENCY.md` | Audit log append-only dan perlindungan retry request transaksi |
| `15_INFRASTRUCTURE_EMAIL_JOBS.md` | Prisma adapter, SMTP, scheduler, maintenance job, retensi data |
| `16_TESTING_AND_RELEASE.md` | Unit/integration/concurrency/E2E, quality gate, CI dan deployment |
| `17_OPEN_DECISIONS.md` | Celah spesifikasi, keputusan stakeholder yang belum boleh diasumsikan |

## Batasan MVP yang wajib dijaga

Backend MVP **tidak** mengimplementasikan payment gateway, SSO/SIAKAD, sinkronisasi akademik otomatis, reservasi/antrean, perpanjangan mandiri, antar-perpustakaan, e-book/DRM, notifikasi WhatsApp/SMS, multi-cabang, pengadaan, MARC penuh, atau akuntansi inventaris. Email SMTP hanya untuk verifikasi akun dan reset password.

Admin tidak boleh dibuat melalui registrasi publik. Admin dibuat melalui seed awal atau undangan admin terautentikasi. Mahasiswa dan dosen adalah satu-satunya role registrasi publik.

## Ringkasan aturan bisnis yang tidak boleh berubah

- Mahasiswa: masa pinjam 14 hari kalender. `dueDate = borrowedLocalDate + 14 hari`; hari pertama adalah hari setelah tanggal checkout. Pengembalian pada tanggal jatuh tempo tidak terkena denda. Overdue dimulai pada hari kalender setelah `dueDate`. Denda Rp2.000 per hari kalender.
- Dosen: `dueDate = null`, tidak overdue, tidak ada denda keterlambatan. Denda kerusakan tetap berlaku.
- Satu `Loan` mewakili satu `BookCopy`. Satu eksemplar hanya boleh memiliki satu loan aktif. Checkout dan return harus atomik.
- Harga katalog disalin ke `Loan.bookPriceAtCheckout`; transaksi lama tidak berubah ketika harga katalog berubah.
- Denda kerusakan dihitung dari snapshot harga, berdasarkan kondisi return dan tarif yang ditetapkan. Pembulatan server menggunakan `ROUND_HALF_UP` ke rupiah terdekat.
- Denda keterlambatan dan kerusakan disimpan terpisah. Dispensasi hanya mengurangi denda kerusakan, bukan denda keterlambatan.
- Kategori/buku yang pernah digunakan tidak dihapus permanen; gunakan arsip/nonaktif.
- Histori pinjaman menyimpan snapshot nama/role/fakultas/prodi/angkatan peminjam dan data buku saat checkout agar laporan historis stabil.
- Semua tanggal operasional memakai zona waktu kampus dari `APP_TIMEZONE`; timestamp disimpan UTC. `dueDate` dan tanggal operasional disimpan sebagai `DATE`.
- Semua endpoint admin harus dilindungi RBAC server-side dan aksi admin wajib diaudit.

## Status spesifikasi

Dokumen sumber berstatus draft/validasi stakeholder (PRD v1.0, API Spec draft). Jika terdapat ketidakjelasan atau dua bagian yang tidak sepenuhnya selaras, jangan menyelesaikannya diam-diam. Catat di `17_OPEN_DECISIONS.md`, implementasikan bagian yang jelas, dan minta keputusan sebelum menambahkan perilaku baru.
