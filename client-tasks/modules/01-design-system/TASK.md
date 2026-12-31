# TASK — Design System & UI Primitives

- **Modul:** `01-design-system`
- **Dependensi:** 00-client-foundation.
- **Route/area:** Tidak menambah route; dipakai seluruh halaman.
- **Status awal:** `TODO`
- **Acuan wajib:** `client-tasks/DESIGN.md`, `docs/PRD.md`, `docs/SRS.md`, `docs/API_SPEC.md`, `docs/openapi.yaml`

## 1. Tujuan

Mengimplementasikan token visual dan komponen UI bersama berdasarkan `client-tasks/DESIGN.md`. Tujuannya memastikan semua fitur memiliki karakter yang sama tanpa membuat UI seragam, terlalu berwarna, simetris, atau kaku.

## 2. Batas pekerjaan

**Termasuk:** seluruh file, komponen, hook, schema, state, dan test yang tercantum di dokumen ini.

**Tidak termasuk:** mengubah aturan bisnis server, menganggap route guard sebagai authorization, atau membuat endpoint baru tanpa memperbarui API specification.

## 3. File yang dibuat atau diubah

- **`client/src/styles/tokens.css`** — CSS variables warna, surface, border, type, radius, spacing, shadow.
- **`client/src/styles/global.css`** — Font, reset, body, focus-visible, selection, reduced motion.
- **`client/src/components/ui/Button.tsx`** — Button variants, sizes, loading, disabled, icon slot.
- **`client/src/components/ui/Input.tsx`** — Input dengan label, hint, error, prefix/suffix.
- **`client/src/components/ui/Select.tsx`** — Select accessible dengan label dan error.
- **`client/src/components/ui/Badge.tsx`** — Status badge yang tetap menyertakan label teks.
- **`client/src/components/ui/Dialog.tsx`** — Dialog primitive dengan focus management.
- **`client/src/components/ui/Skeleton.tsx`** — Skeleton mengikuti ukuran konten.
- **`client/src/components/ui/EmptyState.tsx`** — Empty state dengan judul, penjelasan, aksi opsional.
- **`client/src/components/ui/Feedback.tsx`** — Inline notice, error state, loading indicator.
- **`client/src/components/ui/index.ts`** — Public exports UI primitives.

File tambahan boleh dibuat bila memang diperlukan, tetapi pertahankan pemisahan feature, UI bersama, dan API client. Jangan membuat satu file halaman raksasa.

## 4. Variabel, tipe, komponen, dan function yang harus tersedia

Implementasikan nama sesuai kebutuhan modul dan pertahankan kontrak publik berikut (nama internal boleh disesuaikan dengan pola codebase bila konsisten):

Tidak memanggil API. Komponen presentational menerima data dan callback melalui props.

**Standar implementasi:**
- Komponen React hanya mengurus tampilan dan interaksi; aturan bisnis kompleks berada pada server.
- Hook mengurus query/mutation dan state server yang relevan; hindari state duplikat untuk data yang sudah dikelola React Query.
- Form schema memakai Zod dan tipe inferred; jangan menggunakan `any`.
- Query key harus stabil dan memasukkan filter/ID yang berpengaruh pada hasil.
- Props komponen diberi tipe eksplisit; callback tidak mengirim `any` event.

## 5. Task detail — atomik dan berurutan

### 1. Salin token desain ke CSS

Implementasikan palet pada DESIGN.md sebagai CSS variables. Jangan hard-code warna pada fitur.

- [ ] Selesai dan diverifikasi.
### 2. Atur keluarga font

Gunakan satu keluarga utama (Inter variable bila asset tersedia, fallback sans-serif). Gunakan weight untuk hierarki.

- [ ] Selesai dan diverifikasi.
### 3. Buat reset dan focus style

Hapus outline default hanya jika diganti focus ring yang terlihat. Pastikan `:focus-visible` jelas.

- [ ] Selesai dan diverifikasi.
### 4. Buat Button variants

Implementasikan primary, secondary, ghost, danger dan ukuran sm/md/lg; hanya primary untuk aksi paling penting.

- [ ] Selesai dan diverifikasi.
### 5. Buat Input dan Select

Setiap field wajib memiliki label; hubungkan `aria-describedby` ke hint/error.

- [ ] Selesai dan diverifikasi.
### 6. Buat Badge status

Gunakan warna semantik seperlunya dan selalu render label, contohnya “Terlambat”.

- [ ] Selesai dan diverifikasi.
### 7. Buat Dialog

Pastikan Escape, klik backdrop sesuai kebijakan, focus trap, dan restore focus.

- [ ] Selesai dan diverifikasi.
### 8. Buat Skeleton

Jaga tinggi/lebar placeholder mendekati konten final agar layout tidak meloncat.

- [ ] Selesai dan diverifikasi.
### 9. Buat EmptyState dan ErrorState

Bedakan kosong karena belum ada data dan kosong karena filter tidak cocok.

- [ ] Selesai dan diverifikasi.
### 10. Buat story/demo page internal

Tampilkan semua state komponen untuk visual QA pada ukuran mobile dan desktop.

- [ ] Selesai dan diverifikasi.
### 11. Periksa reduced motion

Matikan transisi non-esensial saat `prefers-reduced-motion: reduce`.

- [ ] Selesai dan diverifikasi.

## 6. Bagian rawan bug dan contoh implementasi

Jangan hanya mengubah warna untuk menandai error; hubungkan label, teks error, dan aria attribute. Contoh pola field:

```tsx
<label htmlFor={id}>{label}</label>
<input
  id={id}
  aria-invalid={Boolean(error)}
  aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
  {...inputProps}
/>
{error && <p id={`${id}-error`} role="alert">{error}</p>}
```

Contoh di atas adalah pola minimum. Sesuaikan dengan tipe API aktual dan jangan menyalin tanpa test untuk edge case terkait.

## 7. Security & data handling

Komponen harus melakukan escaping normal React; jangan menerima HTML mentah dari API untuk di-render dengan `dangerouslySetInnerHTML`. Dialog konfirmasi tidak boleh dianggap sebagai pengganti validasi server.

Tambahan wajib untuk semua modul:
- Jangan masukkan data pribadi, password, token, cookie, atau credential ke console/log/analytics.
- Jangan memakai `dangerouslySetInnerHTML` untuk data API.
- Jangan menyimpulkan bahwa tombol/menu tersembunyi berarti endpoint aman; server tetap sumber authorization.
- Jangan menyimpan state sensitif di localStorage, sessionStorage, atau persistent query cache.

## 8. Skenario pengujian minimum

Unit test variants, disabled/loading, label/error association, keyboard close dialog, focus restore, dan reduced-motion class/style.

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
