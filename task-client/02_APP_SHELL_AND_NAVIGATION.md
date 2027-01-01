# 02 — App Shell & Navigation

## Tujuan

Menyediakan tiga shell visual sesuai konteks penggunaan: public browsing, member self-service, dan admin workspace. Shell boleh memiliki bahasa visual yang sama tetapi tidak harus memakai komposisi identik.

## 1. Public shell

### Elemen
- Header brand/nama perpustakaan.
- Navigasi ke Katalog dan Kategori bila kategori section tersedia di halaman.
- Aksi akun: Masuk/Daftar saat guest; profil/area akun saat authenticated.
- Main content width fleksibel.
- Footer dengan informasi institusional yang disetujui; jangan mengarang alamat, jam layanan, kontak, atau kebijakan.

### Perilaku
- Header tidak boleh menghabiskan tinggi viewport pada mobile.
- Search dari homepage dapat mengarahkan ke `/katalog?q=...`.
- Active nav memakai visual indicator subtle dan accessible.

## 2. Member shell

- Header kontekstual dengan nama pengguna bila ada.
- Navigasi sederhana: Profil, Keamanan, Pinjaman.
- Pada mobile gunakan menu sheet/dropdown yang accessible.
- Sediakan status akun atau verification guidance hanya bila relevan.
- Jangan tampilkan menu admin.

## 3. Admin shell

- Sidebar stabil pada desktop; pada viewport sempit berubah menjadi drawer/nav sheet.
- Header menampilkan judul halaman, breadcrumb bila membantu orientasi, dan identitas admin.
- Navigasi group: Dashboard; Anggota; Koleksi (Buku, Kategori); Transaksi (Hari ini, Riwayat).
- Main content menggunakan ruang yang tersedia; jangan memusatkan tabel lebar dalam container sempit.
- Sidebar dapat collapse jika tidak mengorbankan keterlihatan label/focus.
- Tampilkan current nav dengan teks + indikator; jangan hanya perubahan warna samar.

## 4. Route and permissions

- Guest menuju login bila membuka route privat.
- Member yang mencoba `/admin/*` diarahkan ke halaman forbidden atau area member dengan pesan jelas.
- Admin dapat membuka area public dan admin.
- Account `PENDING` setelah register diarahkan ke verifikasi/instruksi, tidak langsung masuk dashboard.
- Session invalid/expired memicu refresh flow dari API client, bukan redirect secara prematur setiap 401.

## 5. Responsive rules

- Desktop admin: sidebar + main content.
- Tablet: sidebar collapse atau overlay; filter toolbar wrap.
- Mobile: nav drawer, page header stack, primary action tetap terlihat, filter menjadi sheet.
- Jangan membuat nested scroll container tanpa alasan; jika ada, pastikan keyboard scroll tetap bekerja.

## 6. Acceptance criteria

- Navigasi konsisten dan status route aktif jelas.
- Tab order logis; menu dapat dibuka/tutup dengan keyboard.
- Focus kembali ke tombol pembuka setelah drawer/dialog ditutup.
- Tidak ada horizontal overflow pada halaman utama.
- Layout admin tetap efisien untuk halaman tabel dan workflow transaksi.
- Struktur shell mengikuti `DESIGN_DIRECTION.md` dan tidak menyalin pola komposisi identik pada semua route.
