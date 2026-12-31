# Spesifikasi Sistem Perpustakaan Kampus

Paket ini adalah dokumen perencanaan dan kontrak teknis untuk membangun aplikasi perpustakaan kampus dengan **React + TypeScript** di sisi client, **Express + TypeScript** di sisi server, **Prisma ORM**, dan **MySQL**.

## Isi folder

| File | Kegunaan |
|---|---|
| `docs/PRD.md` | Tujuan produk, pengguna, ruang lingkup, fitur, aturan bisnis, dan kriteria keberhasilan. |
| `docs/SRS.md` | Kebutuhan fungsional dan non-fungsional yang dapat diturunkan menjadi tiket dan test case. |
| `docs/API_SPEC.md` | Kontrak REST API, otorisasi, query, payload, respons, error, dan aturan endpoint. |
| `docs/openapi.yaml` | Draft kontrak OpenAPI 3.1 untuk dokumentasi dan pengujian API. |
| `docs/DATABASE_SPEC.md` | Entitas, relasi, enum, constraint, indeks, dan aturan integritas data MySQL/Prisma. |
| `docs/PROJECT_STRUCTURE.md` | Struktur monorepo yang memisahkan `client` dan `server`, dependensi, pola kode, UX, dan desain visual. |
| `examples/perpustakaan.http` | Contoh request untuk ekstensi REST Client di VS Code. |
| `.env.example` | Contoh konfigurasi environment lokal. |
| `.vscode/settings.json` | Pengaturan cookie jar REST Client untuk sesi refresh token. |

## Urutan implementasi yang disarankan

1. Fondasi repository, lint/typecheck, konfigurasi environment, MySQL, Prisma migration, dan seed data.
2. Autentikasi, registrasi, verifikasi akun, profil, role, dan RBAC.
3. Master data fakultas, prodi, kategori, buku, dan eksemplar buku.
4. Transaksi peminjaman/pengembalian, kondisi buku, denda, dan dispensasi.
5. Katalog publik, riwayat pengguna, serta halaman admin.
6. KPI, grafik, pencatatan pengunjung, audit log, hardening, dan pengujian menyeluruh.

## Keputusan dan asumsi produksi (diputuskan 30 Desember 2026)

- Zona waktu operasional kampus `Asia/Jakarta` (WIB). Ubah melalui `APP_TIMEZONE` hanya bila kampus pindah zona waktu. Timestamp disimpan dalam UTC, sedangkan tanggal jatuh tempo dihitung sebagai tanggal kalender pada zona waktu kampus.
- Satu transaksi peminjaman mewakili **satu eksemplar fisik** buku. Peminjaman beberapa buku menghasilkan beberapa transaksi agar status dan kondisi setiap eksemplar bisa dilacak.
- Registrasi publik hanya dapat menghasilkan akun `MAHASISWA` atau `DOSEN`. Akun berstatus `PENDING` sampai email kampus diverifikasi, lalu otomatis menjadi `ACTIVE` tanpa approval admin. Akun `ADMIN` dibuat melalui seed atau undangan admin, bukan registrasi publik.
- Denda keterlambatan dibebaskan untuk dosen. Denda kerusakan tetap mengikuti tabel persentase untuk semua role, termasuk dosen.
- Harga buku yang dipakai untuk perhitungan denda adalah snapshot harga ketika buku dipinjam, bukan harga katalog terkini.
- Dispensasi kerusakan wajib memiliki admin pemberi persetujuan, alasan, dan jejak audit. Admin yang memeriksa return boleh menyetujui dispensasi (tidak wajib admin lain). Denda tidak otomatis dihapus hanya karena admin memilih kondisi kerusakan.
- Buku hilang (`LOST`) diselesaikan dengan `FINE` 60% atau `REPLACEMENT`, tidak keduanya. `REPLACEMENT` berbatas 30 hari kalender sejak tanggal pengembalian; konversi ke `FINE` hanya lewat endpoint correction dengan alasan dan audit.
- Denda dihitung dan disimpan sebagai tagihan tercatat. MVP tidak memiliki status paid/unpaid, bukti bayar, atau payment gateway.
- KPI headline jumlah buku adalah `activeBookTitles` (judul aktif); total/tersedia eksemplar ditampilkan sebagai metrik pendamping.
- `Idempotency-Key` didukung pada checkout dan return; response disimpan 24 jam.
- Pengunjung dihitung sebagai sesi unik per hari menggunakan ID sesi pihak pertama; bukan fingerprint perangkat atau pelacakan lintas situs. Data mentah pengunjung disimpan 13 bulan.

## Versi teknologi yang menjadi baseline

- Node.js LTS yang masih didukung, TypeScript strict, Express 5, React + Vite.
- Prisma ORM **7.x** untuk implementasi MySQL yang stabil. Pada tanggal dokumen ini disusun (30 Desember 2026), dokumentasi Prisma menyebut Prisma ORM 8 sebagai versi terkini, tetapi dukungan MySQL di ORM 8 masih berstatus *Early Access*. Karena itu jangan memakai `npm install prisma` tanpa pin versi; pin `prisma@7` dan `@prisma/client@7` sampai status MySQL ORM 8 sesuai dengan kebutuhan produksi.
- Zod 4 untuk validasi runtime dan inferensi tipe.

Versi patch dependency harus dikunci melalui lockfile dan diperbarui melalui proses review, bukan dengan rentang versi yang tidak terkontrol.
