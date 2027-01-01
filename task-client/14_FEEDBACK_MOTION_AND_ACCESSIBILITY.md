# 14 — Feedback, Motion & Accessibility

> Prinsip utama: interface harus terasa responsif dan hidup, tetapi feedback tidak boleh mencuri perhatian, menghalangi task, atau membuat pengguna merasa dikejar animasi.

## 1. Feedback hierarchy

Gunakan feedback pada tempat yang paling dekat dengan penyebabnya:

1. **Inline field feedback** untuk validasi input.
2. **Inline section alert** untuk kesalahan yang memengaruhi satu bagian halaman.
3. **Persistent result panel** untuk hasil transaksi penting seperti checkout/return/dispensation.
4. **Toast** untuk konfirmasi singkat dari aksi yang selesai dan aman.
5. **Dialog** hanya untuk keputusan yang perlu persetujuan sadar.

Jangan gunakan toast sebagai satu-satunya cara menampilkan error kritis.

## 2. Toast rules

- Posisi konsisten (misalnya pojok kanan atas desktop; posisi yang tidak menutupi kontrol utama pada mobile).
- Satu pesan per aksi; dedupe toast yang sama bila mutation retry/React rerender.
- Success message singkat, actionable bila perlu, dan auto-dismiss sekitar 3–4 detik.
- Warning dapat bertahan lebih lama jika mengandung informasi yang perlu dibaca.
- Error yang memerlukan tindakan tidak boleh hilang terlalu cepat; sediakan close manual.
- Toast tidak memindahkan layout, tidak menutupi tombol submit/footer mobile, dan tidak menumpuk dalam antrean panjang.
- Jangan memunculkan toast untuk setiap perubahan input atau setiap hasil pencarian.
- Gunakan `sonner` sesuai baseline, tetapi atur behavior dan style mengikuti design system.

## 3. Form feedback

- Label tetap terlihat; placeholder bukan label.
- Validasi saat blur/submit dengan timing yang manusiawi; jangan berteriak error sejak field belum disentuh.
- Error teks spesifik dan menjelaskan cara memperbaiki.
- Hubungkan field error ke input melalui `aria-describedby`; invalid field memakai `aria-invalid`.
- Saat submit gagal, fokus ke summary/field pertama yang bermasalah bila perlu.
- Jangan clear form yang sudah diisi saat server/network gagal.
- Password visibility toggle harus accessible dan tidak mengubah lebar form.

## 4. Transaction feedback

Untuk checkout, return, dispensation, correction:
- Tampilkan progress state pada tombol/area kerja.
- Disable double submit.
- Jangan menampilkan success sebelum API mengonfirmasi.
- Saat network timeout, beri opsi retry yang mempertahankan idempotency key dan payload intent yang sama.
- Setelah berhasil, tampilkan transaction result panel dengan status, data utama, dan next step.
- Konflik state (copy sudah dipinjam, loan sudah returned) perlu menjelaskan apa yang berubah dan tindakan berikutnya.
- Untuk jumlah denda, labeli estimasi bila belum final; hasil final server harus menonjol setelah response.

## 5. Motion principles

Motion harus mempunyai tujuan:
- **Orientation:** pengguna mengerti panel/menu berasal dari mana.
- **Continuity:** state berubah tanpa kehilangan konteks.
- **Feedback:** aksi terasa diterima/selesai.
- **Hierarchy:** perubahan penting mendapat penekanan secukupnya.

Hindari motion dekoratif yang berjalan sendiri atau mengganggu pembacaan.

## 6. Motion timing baseline

| Elemen | Durasi/perilaku |
|---|---|
| Button hover/focus | 120–160 ms; pressed sedikit turun/gelap. |
| Card buku hover | Border/elevation subtle; tidak zoom besar. |
| Search/filter debounce | 250–350 ms; loading/result indicator tanpa layout jump. |
| Dialog/drawer | Opacity + translate pendek; fokus dikelola. |
| Route/page | 120–180 ms subtle bila tidak menghambat. |
| General interactions | Umumnya 120–220 ms. |
| Chart entrance | Singkat; matikan pada reduced motion. |
| Toast | Masuk/keluar pendek; tetap mudah dibaca. |

Batasi durasi sesuai tabel. Jangan memaksa semua elemen animasi sekaligus saat page load.

## 7. Micro-interaction examples

- Button: hover/focus visual feedback; pressed state kecil; loading spinner + label “Menyimpan…”.
- Book item: border/surface berubah halus pada hover; klik seluruh card hanya jika affordance jelas.
- Search: debounce, indikator “Mencari…”, jumlah hasil diperbarui tanpa flash seluruh halaman.
- Filter: chip aktif bisa dihapus satu-satu; perubahan hasil terjaga dan URL ikut berubah.
- Dialog: muncul singkat, focus trap, Esc jika aman, focus return.
- Table: row hover subtle; skeleton hanya pada first load; refresh tidak menyebabkan seluruh tabel berkedip.
- Mutation: update state setelah server success; optimistic update hanya untuk aksi yang aman dan mudah dibatalkan. Jangan optimistic update stok/loan/fine.
- Empty state: ilustrasi tidak wajib; gunakan copy dan CTA relevan, jangan animasi idle.

## 8. Reduced motion

- Implementasikan `@media (prefers-reduced-motion: reduce)` untuk mematikan/mengurangi transform, parallax, route transitions, chart animation, dan stagger.
- Jika memakai Motion, baca preference melalui hook/library dan set transition minimal/none.
- Tidak boleh ada informasi yang hanya terlihat melalui animasi.
- Tidak boleh ada auto-playing atau perpetual motion.

## 9. Accessibility minimum

- Semantic landmarks: header, nav, main, footer; heading hierarchy tidak melompat tanpa alasan.
- Semua kontrol dapat dioperasikan dengan keyboard.
- Focus-visible jelas dan tidak dihilangkan.
- Dialog/menu menangani focus trap/return sesuai primitive yang digunakan.
- Icon-only button wajib accessible name.
- Status tidak disampaikan melalui warna saja.
- Chart memiliki title/description dan ringkasan teks atau accessible data table.
- Loading announcement tidak spam screen reader; gunakan `aria-live` secukupnya.
- Contrast diuji untuk text, placeholder, disabled, badge, focus ring.
- Target sentuh memadai pada mobile.
- Hormati zoom browser; jangan lock viewport atau mencegah pinch zoom.

## 10. Do not annoy the user

- Jangan menampilkan toast setiap data refetch.
- Jangan paksa dialog konfirmasi untuk aksi navigasi biasa atau filter.
- Jangan pakai modal untuk form kompleks yang lebih nyaman di halaman.
- Jangan animasikan KPI count dari nol ke angka setiap kali dashboard render.
- Jangan membuat shimmer berulang tanpa batas.
- Jangan menggeser layout ketika gambar/font/loading selesai; sediakan ukuran/ratio.
- Jangan hilangkan error terlalu cepat.
- Jangan memaksa user menunggu transisi untuk bisa klik aksi berikutnya.

## 11. Acceptance criteria

- Semua aksi utama memiliki feedback yang tepat jenisnya.
- Toast non-intrusif, dapat ditutup, dan tidak menutupi konten penting.
- Error form terletak dekat input.
- Critical transaction errors tetap terlihat.
- Motion halus dan konsisten dalam batas waktu.
- Reduced motion benar-benar diuji.
- Keyboard navigation, focus, labels, status semantics, and chart alternatives lolos test.
