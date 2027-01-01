# DESIGN DIRECTION — Perpustakaan Kampus

> Dokumen desain utama. Wajib dibaca sebelum membuat halaman atau komponen. Ini bukan moodboard bebas: arahan ini menetapkan karakter produk, cara menyusun visual, dan batasan agar hasil tidak terasa seperti template AI/SaaS generik.

## 1. Design intent

Bangun identitas digital perpustakaan kampus yang **editorial, tenang, cerdas, hangat, dan operasional**. Pengalaman harus terasa seperti institusi akademik yang hidup—bukan toko online biasa, bukan dashboard template, dan bukan kumpulan kartu dekoratif.

Kesan yang dicari:

- **Editorial, bukan template:** tipografi, cover buku, ruang kosong, judul bagian, dan ritme konten menjadi pembentuk karakter.
- **Terarah, bukan ramai:** satu fokus utama pada satu viewport; elemen pendukung punya hierarki jelas.
- **Asimetris tetapi seimbang:** komposisi boleh berat ke satu sisi selama berat visual, ruang kosong, dan alignment saling mengimbangi.
- **Aktif tetapi tidak berisik:** interaksi responsif dan motion halus; tidak ada animasi konstan yang meminta perhatian.
- **Institusional tetapi tidak kaku:** status dan informasi akademik jelas, namun bahasa visual tetap hangat dan manusiawi.

## 2. Prinsip visual balance — bukan simetri

**Jangan menjadikan dua kolom sama lebar, semua kartu sama tinggi, atau elemen yang berpusat sebagai aturan otomatis.** Mulailah dari tujuan konten dan titik perhatian.

Gunakan prinsip berikut:

1. **Primary anchor:** tentukan elemen yang paling penting pada halaman, misalnya headline + search di katalog, cover buku di detail, atau KPI/loan chart di dashboard.
2. **Counterweight:** imbangi anchor dengan ruang kosong, blok metadata, visual kecil, atau panel pendamping—bukan dengan menduplikasi ukuran/isi.
3. **Controlled asymmetry:** kolom 7:5, 8:4, atau susunan staggered boleh digunakan bila memperjelas prioritas. Tidak semua halaman harus memakai rasio yang sama.
4. **Alignment tetap disiplin:** asimetri bukan posisi acak. Gunakan garis baseline, tepi konten, grid, dan ritme spacing yang konsisten.
5. **Visual density:** bagian padat (table/filter) harus diseimbangkan dengan ruang bernapas, bukan ditambah dekorasi.
6. **Responsive recompose:** pada mobile, susun ulang berdasarkan urutan baca dan tindakan, bukan sekadar mengecilkan layout desktop.

Sebelum menyetujui halaman, tanyakan:
- Apa yang pertama kali dilihat pengguna?
- Apa tindakan paling penting?
- Apakah ada bagian yang terasa terlalu berat atau terlalu kosong?
- Apakah hierarki tetap jelas tanpa warna atau bayangan?
- Apakah layout masih nyaman saat data panjang/empty/error?

## 3. Anti-pattern yang wajib dihindari (anti AI slop)

Jangan gunakan secara default:

- Hero dengan gradient ungu/biru, blur glow, glassmorphism, orb, atau blob dekoratif tanpa fungsi.
- Deretan 4–6 KPI card identik dengan ikon besar di tengah dan angka jumbo.
- Semua konten dibungkus card ber-radius besar; halaman terlihat seperti “card di dalam card”.
- Sidebar + topbar + breadcrumb + welcome banner + grid kartu yang sama pada setiap halaman tanpa konteks.
- Ilustrasi stok generik, emoji sebagai ikon utama, foto random, mock metric, atau grafik dekoratif yang tidak berasal dari API.
- Tombol pill untuk semua tindakan, rounded corner berlebihan, shadow tebal, border warna-warni.
- Animasi masuk setiap elemen dengan delay bertingkat panjang, hover zoom berlebihan, parallax, cursor custom, angka berputar, atau shimmer tanpa batas.
- Copy generik seperti “Welcome back!”, “Your journey starts here”, atau statistik yang tidak bermakna.
- Placeholder data yang tampak seperti data riil. Gunakan empty state yang jujur.

Bila suatu efek tidak menambah pemahaman, orientasi, atau feedback, hapus.

## 4. Karakter visual per area

### 4.1 Public — discovery editorial

Homepage dan katalog adalah ruang menemukan koleksi. Gunakan:

- Hero editorial: headline kuat dan pencarian sebagai aksi dominan pada sisi utama.
- Sisi pendamping dapat memakai satu komposisi visual rak/cover atau informasi koleksi yang benar-benar berasal dari data.
- Kategori tampil sebagai navigasi tematik, bukan puluhan chip warna-warni.
- Cover buku menjadi visual utama. Gunakan rasio cover yang konsisten dan fallback cover netral dengan judul/inisial jika `coverUrl` kosong.
- Grid boleh memiliki ritme editorial (misalnya item unggulan lebih besar atau row dengan variasi), tetapi judul, cover, dan metadata tetap mudah dibandingkan.
- Jangan membuat ranking “popular” jika API tidak menyediakan `borrowCount`/data yang valid.

### 4.2 Book detail — object-first

- Cover menjadi anchor visual, kolom informasi mendapatkan ruang lebih besar.
- Jangan paksakan 50:50; cover dapat mengambil sekitar sepertiga area pada desktop dan detail metadata mengambil sisanya.
- Status ketersediaan harus terlihat dekat judul/tindakan, bukan terselip di bawah halaman.
- Metadata disusun sebagai daftar definisi atau blok ringkas yang mudah dipindai.
- Deskripsi panjang harus memiliki measure teks yang nyaman, tidak melebar selebar layar.

### 4.3 Auth — fokus dan rasa aman

- Form sederhana dengan satu fokus visual; jangan membanjiri login/register dengan dekorasi.
- Sediakan konteks institusi secukupnya: nama sistem, penjelasan singkat email kampus, dan bantuan bila verifikasi gagal.
- Form panjang registrasi dibagi menjadi grup informasi yang jelas; jangan menumpuk semua field tanpa subheading.
- Password visibility toggle harus mudah ditemukan dan tidak mengubah layout.
- Feedback registrasi harus menjelaskan bahwa akun `PENDING` menunggu verifikasi email, bukan seolah login berhasil.

### 4.4 Member — personal utility

- Area member harus terasa personal tetapi tetap tenang.
- Ringkasan pinjaman memprioritaskan status dan tanggal yang perlu diperhatikan.
- Riwayat boleh berupa tabel di desktop dan list rows pada mobile; jangan memaksa tabel kecil menjadi scroll yang menyulitkan.
- Denda ditampilkan sebagai informasi terpisah per jenis; jangan memberi kesan pembayaran tersedia karena MVP tidak memiliki payment status.

### 4.5 Admin — operational workspace

- Admin layout stabil dan efisien. Sidebar konsisten, header kontekstual, toolbar filter yang bisa diringkas pada layar kecil.
- Dashboard tidak menjadi “wall of cards”. Beri satu KPI utama lebih dominan, pendamping lebih kecil, chart sesuai pentingnya data.
- Tabel data memakai ruang dengan cermat; judul kolom, filter, hasil, pagination, dan tindakan punya urutan yang jelas.
- Operasi checkout/return harus terasa seperti workflow loket: pilih peminjam, pilih eksemplar, review, submit, hasil. Jangan memasukkan terlalu banyak field dalam satu dialog sempit.
- Aksi berisiko harus jelas dampaknya dan membutuhkan konfirmasi eksplisit.

## 5. Typography

- Gunakan satu keluarga font utama (Inter variable atau sans-serif sejenis). Bangun karakter melalui ukuran, weight, tracking, line-height, dan measure—bukan campuran font.
- Heading halaman ringkas dan spesifik; jangan memakai heading jumbo pada setiap halaman.
- Body text nyaman dibaca; gunakan line-height yang cukup.
- Label field dan metadata harus terbaca tanpa menjadi hierarki utama.
- Gunakan angka tabular untuk KPI, tanggal, nominal, dan tabel bila tersedia (`font-variant-numeric: tabular-nums`).
- Batasi panjang baris deskripsi panjang agar mata tidak kehilangan posisi.

## 6. Color and surface

Mulai dari design tokens pada `DESIGN_SYSTEM.md`. Prinsip:

- Canvas netral hangat; panel putih/soft-neutral; teks charcoal.
- Satu aksen utama yang konsisten untuk primary action, focus, dan elemen interaktif penting.
- Hijau/amber/merah hanya untuk status sukses/peringatan/bahaya dan selalu dilengkapi label atau ikon.
- Jangan memakai warna semantik sebagai dekorasi.
- Gunakan border tipis dan kontras surface untuk pemisahan. Shadow sangat ringan dan hanya ketika membantu layering overlay.
- Uji contrast ratio; warna token awal bukan alasan mengabaikan aksesibilitas.

## 7. Layout composition rules

### Grid

- Gunakan max-width konten yang sesuai konteks; public browsing dapat lebih lebar, form/long-form lebih sempit, admin table memanfaatkan ruang.
- Gunakan grid sebagai kerangka; tidak berarti setiap item harus sama besar.
- Terapkan spacing konsisten berbasis 4px.
- Jaga gutter dan edge padding cukup pada desktop dan mobile.

### Hierarchy

Urutan umum sebuah layar:
1. Page title + konteks (judul, deskripsi singkat atau breadcrumb bila berguna).
2. Primary action / search / status yang perlu dilihat.
3. Konten utama.
4. Supporting information.
5. Secondary action/help.

Urutan ini boleh berubah jika task utama menuntut prioritas lain.

### Cards

- Gunakan card bila ada satu unit informasi/aksi yang memang perlu dikelompokkan.
- Tidak setiap section harus menjadi card.
- Variasikan penekanan melalui typography, surface, dan spacing—bukan memberi semua elemen border + shadow.
- Kartu KPI: hanya untuk metrik yang butuh pemisahan. Tidak semua KPI punya bobot sama.

## 8. Interaction personality

- Hover memberi sinyal area interaktif; bukan membuat objek bergerak jauh.
- Focus terlihat jelas dengan keyboard.
- Pressed state terasa responsif.
- Filter/search memberi feedback progres yang tidak mengganggu.
- Drawer/dialog muncul dan hilang dengan transisi pendek serta fokus terkelola.
- Toast tidak menutupi kontrol utama dan tidak dipakai untuk error form yang harus dibaca di dekat field.
- Animasi hanya memperkuat hubungan sebab-akibat: item tersimpan, row berubah, panel terbuka, status diperbarui.

Detail waktu dan pola motion ada di `14_FEEDBACK_MOTION_AND_ACCESSIBILITY.md`.

## 9. Visual acceptance checklist

Satu halaman dinyatakan lolos review visual bila:

- [ ] Ada satu prioritas visual yang dapat dikenali dalam beberapa detik.
- [ ] Komposisi tidak memakai simetri hanya demi terlihat rapi.
- [ ] Asimetri tetap memiliki alignment dan visual counterweight.
- [ ] Konten nyata menjadi fokus; dekorasi tidak mengalahkan informasi.
- [ ] Halaman tidak tampak seperti kumpulan kartu generik.
- [ ] Typography, whitespace, dan surface membangun karakter yang konsisten.
- [ ] Status dan tindakan utama tidak bergantung pada warna saja.
- [ ] State loading/empty/error tidak merusak keseimbangan halaman.
- [ ] Mobile disusun ulang dengan hierarki yang benar.
- [ ] Motion terasa responsif tetapi tidak terasa seperti pertunjukan.

## 10. Design authority

Jika keputusan visual per halaman bertentangan dengan dokumen ini, utamakan tujuan task halaman dan prinsip visual balance di sini. Jika dokumen ini bertentangan dengan aturan produk/API, aturan produk/API tetap menang; desain tidak boleh mengubah makna data atau workflow.
