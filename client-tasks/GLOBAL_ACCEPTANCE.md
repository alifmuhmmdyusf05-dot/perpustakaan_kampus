# Global Acceptance — Client

Frontend dianggap siap terintegrasi/rilis hanya bila seluruh kelompok acceptance berikut lulus.

## A. Build dan kualitas kode

- [ ] TypeScript `strict` aktif dan `typecheck` lolos.
- [ ] Lint dan formatting check lolos.
- [ ] Tidak ada `any` tanpa alasan dan catatan.
- [ ] Build production berhasil dari lockfile pada environment bersih.
- [ ] Tidak ada runtime warning React yang diketahui.

## B. Fungsionalitas

- [ ] Pengunjung dapat membuka homepage, mencari, memfilter, sort, paginate, dan membuka detail buku.
- [ ] Pengunjung tidak perlu login untuk katalog publik.
- [ ] Mahasiswa/dosen dapat registrasi tanpa opsi role ADMIN.
- [ ] Login, logout, verifikasi, lupa/reset password, dan refresh session bekerja sesuai API.
- [ ] Pengguna dapat melihat/mengubah nomor HP dan mengganti password.
- [ ] Pengguna dapat melihat riwayat pinjam sendiri tanpa hitung ulang due date/denda di browser.
- [ ] Admin dapat melihat KPI, grafik periode sesuai kontrak, dan data update time.
- [ ] Admin dapat mencari/memfilter anggota dan memulai reset password.
- [ ] Admin dapat mengelola buku, kategori, dan eksemplar terpisah.
- [ ] Admin dapat checkout dan menangani konflik eksemplar yang baru dipinjam.
- [ ] Admin dapat return dengan kondisi, lost resolution, dan dispensasi sesuai API.
- [ ] Admin dapat mencari riwayat dengan seluruh kombinasi search dan filter.

## C. Keamanan dan privasi pada client

- [ ] Tidak ada secret server dalam bundle atau repo client.
- [ ] Access token hanya disimpan in-memory; refresh token tidak dapat dibaca JS.
- [ ] Tidak ada password, reset token, refresh token, atau cookie di log/analytics.
- [ ] Query cache sensitif dibersihkan saat logout atau pergantian user.
- [ ] Redirect setelah login hanya menuju path internal yang aman.
- [ ] Tidak ada `dangerouslySetInnerHTML` untuk data API.
- [ ] UI tidak menganggap route guard sebagai pengganti authorization server.

## D. Aturan bisnis yang tidak boleh dihitung ulang di client

- [ ] Due date mahasiswa dan pengecualian dosen berasal dari server.
- [ ] Status BORROWED/OVERDUE/RETURNED berasal dari server.
- [ ] Denda keterlambatan dan kerusakan final berasal dari server.
- [ ] Harga snapshot, nilai dispensasi, dan keputusan LOST fine/replacement berasal dari server.
- [ ] Ketersediaan eksemplar dicek ulang oleh server pada checkout.

## E. Desain dan UX

- [ ] Mengikuti `DESIGN.md`: seimbang namun tidak default simetris, warna terbatas, satu keluarga font.
- [ ] Hierarki mengutamakan typography, weight, whitespace, border, dan tonalitas surface.
- [ ] Homepage/katalog memiliki search sebagai fokus utama.
- [ ] Detail buku menjelaskan ketersediaan secara eksplisit.
- [ ] Dashboard tidak memakai kumpulan KPI kartu identik sebagai satu-satunya komposisi.
- [ ] Filter berada dekat data yang difilter; filter aktif terlihat dan dapat dihapus.
- [ ] Form mempunyai label, hint, inline error, loading, disabled, dan success state.
- [ ] Empty state membedakan tidak ada data dan tidak ada hasil filter.
- [ ] Toast tidak berulang atau mengganggu alur; error transaksi penting tidak hanya berupa toast.
- [ ] Animasi singkat, bermakna, tidak menghambat aksi, dan mematuhi reduced motion.

## F. Responsive dan aksesibilitas

- [ ] Diuji pada 390 px, 768 px, 1024 px, dan 1440 px.
- [ ] Navigasi utama dapat diakses keyboard.
- [ ] Focus ring terlihat dan urutan tab logis.
- [ ] Dialog mengelola focus dan dapat ditutup sesuai aturan keyboard.
- [ ] Status tidak dibedakan hanya dengan warna.
- [ ] Kontras memenuhi WCAG 2.2 AA untuk kombinasi yang digunakan.
- [ ] Chart memiliki ringkasan teks/tabel alternatif.
- [ ] Zoom 200% tidak memotong fungsi penting.
- [ ] `prefers-reduced-motion` diuji.

## G. Testing

- [ ] Unit/component tests untuk formatter, form, state, filters, and feedback.
- [ ] API contract typecheck sesuai OpenAPI.
- [ ] E2E untuk public, auth, member, dan admin flows.
- [ ] Test dapat diulang dengan fixture tanpa bergantung urutan.
- [ ] CI artifact tidak memuat credential atau data produksi.
