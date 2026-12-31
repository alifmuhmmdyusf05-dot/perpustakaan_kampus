# TASK — Feedback, Accessibility & Responsive Polish

- **Modul:** `16-feedback-accessibility-responsive`
- **Dependensi:** 01–15.
- **Route/area:** Semua halaman.
- **Status awal:** `TODO`
- **Acuan wajib:** `client-tasks/DESIGN.md`, `docs/PRD.md`, `docs/SRS.md`, `docs/API_SPEC.md`, `docs/openapi.yaml`

## 1. Tujuan

Melakukan penyelesaian UX lintas fitur: konsistensi loading/empty/error/success, micro-interaction, keyboard, kontras, responsive, dan reduced-motion. Modul ini tidak menambah animasi dekoratif tanpa manfaat.

## 2. Batas pekerjaan

**Termasuk:** seluruh file, komponen, hook, schema, state, dan test yang tercantum di dokumen ini.

**Tidak termasuk:** mengubah aturan bisnis server, menganggap route guard sebagai authorization, atau membuat endpoint baru tanpa memperbarui API specification.

## 3. File yang dibuat atau diubah

- **`client/src/components/feedback/ToastProvider.tsx`** — Sonner provider dan style.
- **`client/src/components/feedback/InlineFeedback.tsx`** — Inline notices.
- **`client/src/components/feedback/ConfirmAction.tsx`** — Reusable confirm flow.
- **`client/src/styles/motion.css`** — Durasi dan reduced-motion rules.
- **`client/src/components/ui/ResponsiveTable.tsx`** — Table responsive helper/pattern.
- **`client/src/components/ui/LoadingButton.tsx`** — Submit loading state.
- **`client/src/tests/a11y/`** — Accessibility tests atau checks.
- **`client/src/tests/visual/`** — Screenshot/visual regression baseline bila dipakai.

File tambahan boleh dibuat bila memang diperlukan, tetapi pertahankan pemisahan feature, UI bersama, dan API client. Jangan membuat satu file halaman raksasa.

## 4. Variabel, tipe, komponen, dan function yang harus tersedia

Implementasikan nama sesuai kebutuhan modul dan pertahankan kontrak publik berikut (nama internal boleh disesuaikan dengan pola codebase bila konsisten):

Menggunakan error shape dan requestId dari API client; tidak menambah endpoint.

**Standar implementasi:**
- Komponen React hanya mengurus tampilan dan interaksi; aturan bisnis kompleks berada pada server.
- Hook mengurus query/mutation dan state server yang relevan; hindari state duplikat untuk data yang sudah dikelola React Query.
- Form schema memakai Zod dan tipe inferred; jangan menggunakan `any`.
- Query key harus stabil dan memasukkan filter/ID yang berpengaruh pada hasil.
- Props komponen diberi tipe eksplisit; callback tidak mengirim `any` event.

## 5. Task detail — atomik dan berurutan

### 1. Review semua form

Field error berada dekat field; summary error untuk form kompleks; jangan error sebelum interaksi yang tepat.

- [ ] Selesai dan diverifikasi.
### 2. Review toast

Sukses hanya setelah server sukses; toast tidak menutup CTA atau berulang pada tiap render.

- [ ] Selesai dan diverifikasi.
### 3. Review inline error

Error transaksi penting harus inline/dialog, bukan toast singkat saja.

- [ ] Selesai dan diverifikasi.
### 4. Review skeleton

Ukuran loading sama dengan struktur konten agar layout tidak bergeser.

- [ ] Selesai dan diverifikasi.
### 5. Review empty states

Bedakan belum ada data dari filter tanpa hasil; beri aksi relevan.

- [ ] Selesai dan diverifikasi.
### 6. Tambah motion kecil

Hover/focus 100–160 ms, dialog 180–240 ms, route 160–220 ms; hindari animasi semua elemen.

- [ ] Selesai dan diverifikasi.
### 7. Implement reduced motion

Nonaktifkan translate/scale/parallax non-esensial saat preferensi reduce aktif.

- [ ] Selesai dan diverifikasi.
### 8. Audit focus order

Navigasi keyboard dari header ke konten sampai footer secara logis.

- [ ] Selesai dan diverifikasi.
### 9. Audit kontras

Periksa text/surface/status tokens terhadap WCAG 2.2 AA.

- [ ] Selesai dan diverifikasi.
### 10. Audit mobile

Uji 360px, 390px, tablet, desktop, wide; pastikan aksi utama tidak overflow.

- [ ] Selesai dan diverifikasi.
### 11. Audit zoom

Pada zoom 200%, modal/table/form tetap usable.

- [ ] Selesai dan diverifikasi.
### 12. Chart accessibility

Sediakan ringkasan tekstual/tabel data untuk chart.

- [ ] Selesai dan diverifikasi.

## 6. Bagian rawan bug dan contoh implementasi

Toast dalam effect yang tergantung pada object mutation dapat muncul berkali-kali pada re-render. Panggil toast hanya pada callback `onSuccess`/`onError` dari mutation.

```tsx
const mutation = useMutation({
  mutationFn: saveProfile,
  onSuccess: () => toast.success("Profil berhasil diperbarui."),
  onError: error => toast.error(toUserMessage(error)),
});
```

Contoh di atas adalah pola minimum. Sesuaikan dengan tipe API aktual dan jangan menyalin tanpa test untuk edge case terkait.

## 7. Security & data handling

Jangan memasukkan data sensitif ke toast, URL, error boundary, atau telemetry. Pesan error teknis harus disanitasi sebelum ditampilkan.

Tambahan wajib untuk semua modul:
- Jangan masukkan data pribadi, password, token, cookie, atau credential ke console/log/analytics.
- Jangan memakai `dangerouslySetInnerHTML` untuk data API.
- Jangan menyimpulkan bahwa tombol/menu tersembunyi berarti endpoint aman; server tetap sumber authorization.
- Jangan menyimpan state sensitif di localStorage, sessionStorage, atau persistent query cache.

## 8. Skenario pengujian minimum

Keyboard-only main flows, reduced motion, contrast checks, responsive snapshots, toast once, form inline errors, loading/empty/error coverage.

## 9. Syarat task selesai (Definition of Done)

- [ ] Semua task atomik pada Bagian 5 sudah selesai dan dicentang.
- [ ] Semua file/komponen/hook/schema utama tersedia dan tidak menumpuk banyak tanggung jawab dalam satu file.
- [ ] TypeScript strict lolos tanpa `any` yang tidak beralasan.
- [ ] Loading, empty, error, disabled, dan success state yang relevan sudah ditangani.
- [ ] Security/data handling pada Bagian 7 dipenuhi.
- [ ] Skenario pengujian minimum lulus.
- [ ] Tidak ada error console, React key warning, atau request berulang akibat render yang tidak terkendali.
- [ ] Layout diuji minimal pada mobile 390 px dan desktop 1440 px; halaman admin juga diuji tablet.
- [ ] Hasil visual ditinjau terhadap `client-tasks/DESIGN.md`.
- [ ] `pnpm lint`, `pnpm typecheck`, test terkait, dan `pnpm build` lulus.

**Kriteria modul dapat di-review:** developer dapat mendemokan alur end-to-end modul ini, menjelaskan state loading/error/success, dan menunjukkan test yang membuktikan perilaku utamanya.
