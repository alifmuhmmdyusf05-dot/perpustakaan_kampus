# DESIGN.md — Design System & UX Direction

- **Produk:** Sistem Informasi Perpustakaan Kampus
- **Target:** React + TypeScript, web responsif
- **Status:** Panduan wajib untuk seluruh halaman client
- **Karakter:** Editorial, tenang, matang, hangat, jelas, dan terasa dibuat untuk perpustakaan kampus — bukan template admin generik.

Dokumen ini adalah sumber kebenaran visual. Implementasi halaman harus mengikuti token, pola komposisi, interaksi, serta aturan aksesibilitas di sini. Jika sebuah halaman membutuhkan pengecualian, alasan UX-nya harus ditulis pada task halaman tersebut.

---

## 1. Prinsip desain utama

### 1.1 Komposisi seimbang, bukan simetris

- Jangan menjadikan dua kolom 50:50, kartu seragam, atau semua section rata tengah sebagai default.
- Keseimbangan visual diperoleh dari bobot konten, whitespace, ukuran elemen, kepadatan informasi, dan arah baca.
- Boleh gunakan kolom 7:5, 8:4, panel yang overlap secara halus, hero dengan satu sisi dominan, KPI utama yang lebih besar, dan variasi lebar section.
- Asimetri tidak berarti alignment berantakan. Teks, tabel, baseline, grid, dan jarak tetap mengikuti aturan yang konsisten.
- Setiap variasi bentuk harus mempunyai alasan UX: menarik perhatian ke search, menegaskan status, membedakan konteks, atau mempercepat pemindaian.

### 1.2 Sedikit warna, banyak tingkatan

Gunakan warna netral sebagai dasar. Karakter visual terutama dibangun dari tingkat terang/gelap surface, ketebalan font, ukuran teks, spacing, border, dan bentuk.

Palet baseline (boleh disesuaikan sebelum implementasi, tetapi konsisten setelah dipilih):

```css
:root {
  color-scheme: light;
  --canvas: #f5f4f0;
  --surface: #ffffff;
  --surface-raised: #fbfaf7;
  --surface-muted: #eeede8;
  --surface-inverted: #202622;
  --text-primary: #202622;
  --text-secondary: #626a64;
  --text-muted: #818982;
  --border: #dedfd8;
  --border-strong: #c8ccc4;
  --brand: #245b55;
  --brand-hover: #1d4944;
  --brand-soft: #e7efec;
  --focus: #316e67;
  --success: #356b4d;
  --success-soft: #edf4ef;
  --warning: #8a5a16;
  --warning-soft: #f7f0e3;
  --danger: #a23d36;
  --danger-soft: #f8ecea;
  --info: #3c617e;
  --info-soft: #edf2f6;
  --shadow-soft: 0 12px 36px rgb(32 38 34 / 6%);
}
```

Aturan warna:
- `--brand` hanya untuk aksi primer, link penting, selected state, dan fokus yang relevan.
- Warna sukses/warning/error hanya untuk status dan feedback yang memang bermakna.
- Jangan memberi warna berbeda pada setiap kartu KPI atau setiap menu.
- Hindari gradient dekoratif, glassmorphism, neon, dan shadow tebal.
- Status selalu ditampilkan dengan teks; warna atau ikon hanya penguat, bukan satu-satunya penjelas.
- Kontras teks normal minimal WCAG 2.2 AA (4.5:1); teks besar minimal 3:1. Verifikasi kombinasi token aktual.

### 1.3 Tipografi: satu keluarga, karakter dari weight

- Gunakan satu keluarga font utama: `Inter` variable atau font sans-serif sistem yang setara.
- Jangan mencampur banyak font display/body/mono. Gunakan monospace hanya pada nilai teknis bila benar-benar perlu.
- Karakter dibuat lewat weight, ukuran, line-height, letter spacing, dan lebar baris.
- Judul tidak semuanya bold 700; gunakan variasi 500/600 dan ukuran yang sesuai konteks.

Skala awal:

| Token | Ukuran | Weight | Line height | Penggunaan |
|---|---:|---:|---:|---|
| `display` | 44–56 px | 550–650 | 1.05–1.12 | Hero desktop, satu per halaman |
| `h1` | 32–40 px | 600 | 1.12 | Judul halaman |
| `h2` | 24–30 px | 600 | 1.2 | Judul section |
| `h3` | 18–22 px | 600 | 1.3 | Subsection/card heading |
| `body-lg` | 16–18 px | 400 | 1.55 | Intro dan deskripsi |
| `body` | 14–16 px | 400 | 1.5 | Konten utama |
| `label` | 12–14 px | 550 | 1.35 | Label, metadata, field |
| `caption` | 11–12 px | 450 | 1.4 | Timestamp dan catatan pendukung |

### 1.4 Ruang, radius, dan elevasi

- Gunakan skala spacing berbasis 4/8 px: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80.
- Section halaman desktop umumnya 48–80 px; mobile 32–48 px.
- Radius kecil untuk input/badge 8–10 px; panel 14–18 px; modal besar 20–24 px.
- Border tipis lebih diutamakan daripada shadow. Shadow hanya untuk elemen yang benar-benar mengambang (popover, menu, modal).
- Hindari membungkus setiap blok teks dalam card. Pakai surface panel untuk mengelompokkan informasi yang mempunyai hubungan.

### 1.5 Ikon dan ilustrasi

- Gunakan Lucide dengan stroke dan ukuran konsisten. Ikon selalu mempunyai label bila maknanya tidak universal.
- Jangan gunakan emoji sebagai ikon produk.
- Sampul buku adalah elemen visual utama katalog; gunakan rasio dan crop konsisten, fallback cover yang tenang, dan alt text yang masuk akal.
- Jangan menampilkan ilustrasi stok dekoratif tanpa membantu konteks. Jika belum ada aset kampus, utamakan komposisi tipografi, cover buku, pola rak abstrak yang sangat halus, atau foto koleksi yang memang tersedia.

---

## 2. Pola layout per area

### 2.1 Homepage / katalog publik

- Hero editorial: headline singkat dan search dominan di sisi kiri/area utama; satu elemen pendamping di sisi kanan (mis. pilihan kategori, koleksi pilihan, atau visual rak/cover). Jangan center-align seluruh hero.
- Search harus menjadi kontrol paling mudah ditemukan. Pada mobile, search mengambil lebar penuh dan tidak tertutup dekorasi.
- Kategori dapat tampil sebagai daftar horizontal/chip yang dapat di-scroll pada layar kecil, bukan kumpulan warna-warni.
- Grid buku menggunakan kolom adaptif. Cover konsisten; tinggi metadata boleh bervariasi secara alami tetapi tombol/link detail harus mudah ditemukan.
- Jangan memaksa semua card mempunyai tinggi besar hanya agar grid simetris. Gunakan layout grid yang rapi dan content-driven.

### 2.2 Detail buku

- Cover sebagai anchor pada kolom yang lebih sempit; metadata dan deskripsi mendapat ruang lebih besar.
- Judul, penulis, ISBN, kategori, dan ketersediaan mempunyai hierarki yang jelas.
- Ketersediaan ditampilkan sebagai teks eksplisit seperti “3 eksemplar tersedia”, bukan dot hijau saja.
- Pengunjung tidak login tetap dapat membaca detail; jangan menampilkan CTA pinjam palsu karena checkout dikerjakan petugas.

### 2.3 Login dan registrasi

- Sederhana, fokus, tanpa dashboard chrome.
- Gunakan komposisi tidak harus simetris: form lebih dominan, sisi pendamping dapat berisi pesan orientasi atau identitas perpustakaan.
- Password visibility toggle harus dapat diakses dengan keyboard dan tidak mengubah input yang sudah diketik.
- Registrasi multi-role menampilkan field sesuai role. Jangan pernah menyediakan pilihan ADMIN.
- Penjelasan verifikasi/pending harus terlihat sebelum submit agar pengguna memahami langkah berikutnya.

### 2.4 Area anggota

- Navigasi akun ringkas; ringkasan pinjaman aktif tampil lebih menonjol dari histori lama.
- Status, tanggal jatuh tempo, dan denda (jika ada) mudah dipindai.
- Empty state memberi arah tindakan yang relevan, misalnya kembali ke katalog.
- Profil memisahkan informasi identitas dari kontrol keamanan (ganti password).

### 2.5 Workspace admin

- Shell desktop: sidebar stabil, header kontekstual, area kerja fleksibel. Jangan membuat header terlalu tinggi.
- Gunakan lebar konten sesuai kebutuhan; tabel boleh lebih lebar daripada panel KPI.
- Filter berada dekat daftar yang difilter. Filter lanjutan boleh berada di popover/drawer, tetapi ringkasan filter aktif harus selalu tampak.
- Aksi berbahaya ditempatkan terpisah dari aksi utama dan diberi konfirmasi yang menjelaskan akibatnya.
- Mobile: sidebar berubah menjadi drawer; tabel berubah menjadi daftar ringkas atau tetap scroll horizontal dengan petunjuk, jangan mengecilkan teks sampai sulit dibaca.

### 2.6 Dashboard admin

- Jangan membuat empat kartu KPI identik sebagai layout wajib.
- Prioritaskan satu metrik utama, lalu metrik pendamping dengan bobot yang lebih ringan.
- Multi-series line chart menggunakan warna seri yang terbatas dan konsisten; jangan memberi warna baru untuk setiap kategori jika banyak fakultas.
- Legend dapat discroll/ditampilkan sebagai daftar; grafik harus mempunyai tooltip, label, dan empty state.
- Filter periode terlihat dekat judul chart dan mempertahankan pilihan pengguna ketika chart lain diperbarui.
- Pengunjung menggunakan bar/column chart dengan 7 atau 30 bucket sesuai kontrak API.

### 2.7 Transaksi dan pengembalian

- Form transaksi harus membimbing petugas dalam urutan yang benar: cari anggota → pilih eksemplar → review ringkasan → konfirmasi.
- Pengembalian harus memisahkan kondisi fisik, penyelesaian buku hilang, perhitungan denda, dan dispensasi.
- Nominal denda tampil sebagai breakdown: keterlambatan, kerusakan, pengurangan dispensasi, total efektif.
- Perubahan kondisi harus memicu preview perhitungan; jangan submit diam-diam.
- Tombol konfirmasi menunjukkan konteks tindakan, mis. “Catat pengembalian”, bukan label generik “OK”.

---

## 3. Komponen dan design tokens

Komponen minimum:
- `Button`: primary, secondary, ghost, danger; ukuran sm/md/lg; loading state.
- `Input`, `Select`, `Textarea`: label, hint, error, disabled, focus, required.
- `SearchInput`: clear action, loading state, accessible label.
- `Badge/StatusPill`: label teks + status semantik.
- `BookCover`: ukuran/rasio standar, loading skeleton, fallback.
- `BookCard`: cover, metadata ringkas, status ketersediaan.
- `DataTable`: loading, empty, error, pagination, row action.
- `PageHeader`: breadcrumb/eyebrow bila berguna, title, description, action.
- `FilterBar`: filter aktif, reset, responsive collapse.
- `Dialog/Drawer`: focus trap, Escape, restore focus.
- `Toast`: ringkas dan tidak memblokir alur.
- `Skeleton`: mengikuti struktur konten final, bukan spinner di seluruh halaman.
- `EmptyState`, `ErrorState`, `InlineNotice`, `ConfirmDialog`.

Design tokens harus berada di satu tempat (CSS variables). Komponen tidak boleh meng-hardcode warna acak. Variants didefinisikan melalui class variant/CVA atau pola yang sejenis.

---

## 4. Motion, animasi, dan micro-interaction

Motion adalah feedback terhadap perubahan state, bukan dekorasi.

| Interaksi | Durasi acuan | Perilaku |
|---|---:|---|
| Hover/focus | 100–160 ms | Perubahan surface/border/opacity halus |
| Button press | 80–120 ms | Scale sangat kecil atau surface berubah |
| Popover/menu | 140–200 ms | Fade + translate 4–8 px |
| Dialog/drawer | 180–240 ms | Fade dan pergeseran pendek |
| Route transition | 160–220 ms | Fade ringan; jangan menahan navigasi |
| Skeleton shimmer | 1.2–1.8 s | Kontras sangat rendah, hanya saat loading |
| Chart update | 220–360 ms | Transisi data lembut, tidak melompat |

Aturan:
- Gunakan Motion untuk transisi yang membantu memahami masuk/keluar atau perubahan layout; CSS transition cukup untuk hover/focus sederhana.
- Jangan menganimasikan setiap komponen saat scroll.
- Jangan menggeser layout setelah data muncul secara tidak terduga; sediakan skeleton dengan ukuran stabil.
- Animasi tidak boleh menunda klik, submit, atau pembacaan status.
- Hormati `prefers-reduced-motion: reduce`: matikan gerak non-esensial, hilangkan parallax/scale, dan gunakan perubahan instan/fade sangat ringan.
- Loading state harus menunjukkan area yang sedang bekerja; jangan mengganti semua halaman dengan spinner jika hanya satu bagian yang refresh.

---

## 5. Feedback yang jelas namun tidak mengganggu

### 5.1 Form

- Validasi format setelah blur atau submit; hindari menampilkan error sebelum pengguna sempat mengetik.
- Error berada dekat field dan menjelaskan cara memperbaiki, bukan hanya “invalid”.
- Saat submit, tombol berubah ke loading dan dinonaktifkan untuk mencegah double submit.
- Jika server gagal, pertahankan input yang aman dan tampilkan pesan yang dapat ditindaklanjuti.
- Password dan token tidak boleh disimpan ke log, URL, analytics, atau error tracking.

### 5.2 Toast dan inline feedback

- Toast sukses hanya untuk hasil yang selesai; bukan untuk aksi yang masih pending.
- Toast informasional singkat, tidak menutup kontrol, dan tidak memerlukan klik untuk hilang kecuali berisi keputusan penting.
- Error penting pada transaksi tampil secara inline/dialog agar tidak terlewat.
- Jangan menampilkan toast untuk setiap perubahan kecil seperti pindah tab atau mengetik filter.
- Sediakan `aria-live` yang sesuai untuk feedback asinkron.

### 5.3 Loading, empty, dan error

- Gunakan skeleton pada konten yang bentuknya dapat diprediksi.
- Empty state harus membedakan “belum ada data” dari “tidak ada hasil filter”.
- Error state memberikan retry bila aman, dan tidak menghapus filter/input pengguna.
- Tampilkan timestamp `asOf` dashboard bila data agregat mempunyai waktu pembaruan.

---

## 6. Responsif dan aksesibilitas

Breakpoints baseline:
- Mobile: < 640 px
- Tablet: 640–1023 px
- Desktop: ≥ 1024 px
- Wide: ≥ 1440 px (batasi lebar baca; jangan meregangkan teks sampai terlalu panjang)

Aturan:
- Layout mengutamakan mobile-first, tetapi dashboard dan tabel harus tetap nyaman pada desktop.
- Target area klik minimal sekitar 44×44 px untuk kontrol utama.
- Semua input mempunyai label; placeholder bukan pengganti label.
- Semua interaksi dapat diakses keyboard, memiliki focus ring jelas, dan urutan tab logis.
- Dialog mengunci fokus, Escape menutup jika aman, dan fokus kembali ke pemicu.
- Gambar cover mempunyai alt; gambar dekoratif alt kosong.
- Tabel memakai heading kolom yang benar; chart mempunyai ringkasan teks atau tabel alternatif.
- Jangan menggunakan warna saja untuk status.
- Zoom 200% tidak boleh memotong aksi penting.
- Uji screen reader dasar pada alur login, katalog, dan transaksi.

---

## 7. Tone of voice dan microcopy

- Bahasa Indonesia yang sederhana, sopan, dan lugas.
- Gunakan istilah konsisten: “Peminjaman”, “Pengembalian”, “Eksemplar”, “Jatuh tempo”, “Denda keterlambatan”, “Denda kerusakan”, “Dispensasi”.
- Hindari istilah teknis di pesan pengguna seperti 401, token invalid, stack trace, atau Prisma.
- Contoh error: “Sesi Anda berakhir. Silakan masuk kembali.”
- Contoh empty: “Belum ada pinjaman. Temukan buku yang Anda butuhkan dari katalog.”
- Contoh stok habis: “Belum ada eksemplar tersedia saat ini.”
- Jangan menjanjikan tanggal kembali atau ketersediaan yang tidak diberikan API.

---

## 8. Kriteria review desain

Sebuah halaman belum dianggap selesai jika:
- komposisi hanya berupa kumpulan card simetris tanpa hierarki;
- memakai banyak warna aksen tanpa makna;
- menggunakan lebih dari satu keluarga font tanpa alasan yang kuat;
- seluruh aksi memakai tombol primary;
- tidak mempunyai loading, empty, error, dan success state yang sesuai;
- animasi terasa dekoratif, menghambat interaksi, atau tidak menghormati reduced motion;
- status hanya dibedakan dengan warna;
- tampilan mobile hanya mengecilkan layout desktop;
- form tidak memberi petunjuk error atau status submit.

Review harus menilai apakah tampilan membantu pengguna menyelesaikan tugas, bukan hanya apakah tampak menarik.
