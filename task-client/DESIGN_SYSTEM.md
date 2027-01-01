# DESIGN SYSTEM — Tokens & Components

## 1. Tujuan

Memberikan fondasi visual konsisten tanpa membuat semua halaman seragam. Design tokens digunakan di CSS variables; jangan hard-code warna, radius, atau spacing secara acak pada tiap komponen.

## 2. Starting tokens

Gunakan nilai berikut sebagai baseline dari Project Structure. Uji contrast dan revisi jika kombinasi tidak memenuhi kebutuhan aksesibilitas.

```css
:root {
  --surface-canvas: #f5f4f0;
  --surface-panel: #ffffff;
  --surface-subtle: #eeede8;
  --text-primary: #202321;
  --text-secondary: #626862;
  --border-subtle: #dedfd8;
  --brand-primary: #245b55;
  --brand-primary-hover: #1d4944;
  --state-success: #356b4d;
  --state-warning: #8a5a16;
  --state-danger: #a23d36;
  --radius-card: 18px;
  --radius-control: 10px;
  --space-unit: 4px;
}
```

Tambahkan token turunan seperlunya untuk focus ring, disabled, muted, overlay, table hover, selected, skeleton, dan text-on-brand. Jangan menambahkan palet aksen kedua kecuali ada kebutuhan produk yang dapat dijelaskan.

## 3. Typography scale

- Font: satu keluarga utama, Inter variable atau sans-serif sejenis.
- Gunakan scale yang memiliki perbedaan jelas tetapi tidak melonjak ekstrem: display/hero, page title, section title, card title, body, supporting, caption.
- Body default harus terbaca untuk durasi panjang; jangan mengecilkan tabel menjadi teks mikro.
- Label form selalu punya ukuran dan kontras cukup; placeholder bukan pengganti label.
- Angka KPI, jumlah item, ID transaksi, tanggal, dan nominal gunakan tabular numerals bila tersedia.

## 4. Spacing and layout

- Base spacing unit 4px.
- Spacing yang sering dipakai sebaiknya berbasis kelipatan 4 atau 8.
- Bedakan spacing dalam control, antar elemen satu grup, antar section, dan antar area besar.
- Konten form dibatasi lebar untuk readability.
- Katalog dapat lebih lebar agar cover punya ruang.
- Admin table boleh menggunakan lebar penuh pada area konten.
- Breakpoint harus ditetapkan konsisten di codebase; tentukan dengan uji konten, bukan hanya device preset.

## 5. Core component contracts

### Buttons

- Variants: primary, secondary/outline, ghost, destructive, link.
- Satu primary action dominan per konteks. Hindari dua CTA sama kuat dalam satu blok.
- Loading state menonaktifkan double submit dan mempertahankan label konteks seperti “Menyimpan…”.
- Ukuran target interaktif nyaman untuk touch.

### Form fields

- Komponen field mempunyai label, helper (opsional), input, error, dan state disabled.
- Error berada dekat field dan dibaca screen reader.
- Input invalid tidak hanya ditandai warna; gunakan teks error dan/atau ikon.
- Jangan menghapus nilai form saat request gagal.
- Group related fields dengan heading atau fieldset.

### Status badge

- Status selalu memiliki teks eksplisit; warna hanya penguat.
- Gunakan warna konsisten untuk `ACTIVE`, `PENDING`, `SUSPENDED`, `DISABLED`, `AVAILABLE`, `BORROWED`, `REPAIR`, `LOST`, `OVERDUE`, `RETURNED`.
- Jangan memetakan `null` menjadi status “belum lunas”; status pembayaran tidak ada di MVP.

### Dialog and drawer

- Pakai dialog untuk keputusan singkat dan konfirmasi berisiko.
- Pakai drawer/page untuk form kompleks; jangan memuat form panjang dalam modal kecil.
- Dialog harus mempunyai title, description, action utama, cancel, keyboard behavior, dan focus return.

### Data table

- Header jelas, row height cukup, hover halus, selected state terbaca.
- Server-side pagination/filter/sort bila data API paginated.
- Loading update jangan menghilangkan seluruh tabel bila data lama masih aman ditampilkan; beri indicator refresh.
- Mobile: ubah menjadi structured list/card rows atau sediakan detail row; jangan biarkan tabel sempit membuat seluruh viewport overflow tanpa alasan.

### Book cover

- Rasio cover konsisten.
- Jika `coverUrl` null/gagal load, tampilkan fallback netral yang konsisten, dengan judul/inisial sederhana.
- Jangan menghasilkan cover palsu atau mengarang foto buku.

### Charts

- Gunakan Recharts.
- Sediakan judul, konteks, range control, label/tooltip, empty state, dan aksesibilitas setara (summary/data text) bila chart tidak bisa dibaca pembaca layar.
- Warna series harus dapat dibedakan; jangan gunakan warna semantik seolah angka baik/buruk.

## 6. Radius, border, elevation

- Radius card baseline 18px, control 10px; variasi boleh bila mengikuti hierarchy.
- Border subtle lebih sering digunakan daripada shadow.
- Shadow hanya untuk overlay/elevated surface seperti menu, dialog, popover.
- Jangan menggunakan radius sangat besar untuk semua komponen.

## 7. Responsive composition

- Desktop: manfaatkan lebar, tetapi jangan meregangkan paragraf atau form tanpa batas.
- Tablet: kurangi panel pendamping lebih dulu sebelum mengorbankan ukuran kontrol.
- Mobile: prioritaskan task utama; toolbar filter dapat menjadi drawer; sidebar menjadi drawer/nav sheet; tabel berubah bentuk.
- Search, CTA utama, dan status kritis tidak boleh tersembunyi jauh di bawah fold pada mobile.
- Hindari horizontal scrolling untuk seluruh halaman. Horizontal scroll diperbolehkan untuk elemen yang memang berupa strip/rail dan memiliki affordance yang jelas.

## 8. States

Semua reusable component wajib punya documented variants untuk normal, hover, focus-visible, active/pressed, disabled, loading, invalid, dan selected (bila relevan).

## 9. Acceptance

- Tokens dipusatkan di `styles/tokens.css`.
- Perubahan brand/contrast dapat dilakukan tanpa edit puluhan komponen.
- Komponen reusable tidak memaksakan bentuk layout halaman.
- Tidak ada warna status yang dipakai tanpa label.
- Semua primitive dapat digunakan dengan keyboard dan screen reader basics.
