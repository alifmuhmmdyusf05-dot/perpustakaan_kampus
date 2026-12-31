# TASK — Admin Return, Condition & Dispensation

- **Modul:** `14-admin-return-dispensation`
- **Dependensi:** 01–04, 09, 13.
- **Route/area:** `/admin/transaksi/:loanId/kembali` atau dialog pengembalian.
- **Status awal:** `TODO`
- **Acuan wajib:** `client-tasks/DESIGN.md`, `docs/PRD.md`, `docs/SRS.md`, `docs/API_SPEC.md`, `docs/openapi.yaml`

## 1. Tujuan

Membuat alur pengembalian yang mencatat kondisi fisik, pilihan lost fine/replacement, rincian denda, dan pengajuan/approval dispensasi sesuai kontrak server.

## 2. Batas pekerjaan

**Termasuk:** seluruh file, komponen, hook, schema, state, dan test yang tercantum di dokumen ini.

**Tidak termasuk:** mengubah aturan bisnis server, menganggap route guard sebagai authorization, atau membuat endpoint baru tanpa memperbarui API specification.

## 3. File yang dibuat atau diubah

- **`client/src/features/admin-returns/api/returns.api.ts`** — Return and dispensation endpoints.
- **`client/src/features/admin-returns/schemas/return.schema.ts`** — Zod condition and resolution schema.
- **`client/src/features/admin-returns/components/ConditionSelector.tsx`** — GOOD/LIGHT/MODERATE/SEVERE/LOST.
- **`client/src/features/admin-returns/components/DamageFinePreview.tsx`** — Rate/fine preview from server.
- **`client/src/features/admin-returns/components/LostResolutionSelector.tsx`** — FINE vs REPLACEMENT.
- **`client/src/features/admin-returns/components/DispensationPanel.tsx`** — Request/approve reason and state.
- **`client/src/features/admin-returns/components/ReturnReview.tsx`** — Final breakdown and confirmation.
- **`client/src/features/admin-returns/pages/ReturnPage.tsx`** — Return workflow.

File tambahan boleh dibuat bila memang diperlukan, tetapi pertahankan pemisahan feature, UI bersama, dan API client. Jangan membuat satu file halaman raksasa.

## 4. Variabel, tipe, komponen, dan function yang harus tersedia

Implementasikan nama sesuai kebutuhan modul dan pertahankan kontrak publik berikut (nama internal boleh disesuaikan dengan pola codebase bila konsisten):

`POST /admin/loans/:loanId/return`, `POST /admin/loans/:loanId/dispensation`.

**Standar implementasi:**
- Komponen React hanya mengurus tampilan dan interaksi; aturan bisnis kompleks berada pada server.
- Hook mengurus query/mutation dan state server yang relevan; hindari state duplikat untuk data yang sudah dikelola React Query.
- Form schema memakai Zod dan tipe inferred; jangan menggunakan `any`.
- Query key harus stabil dan memasukkan filter/ID yang berpengaruh pada hasil.
- Props komponen diberi tipe eksplisit; callback tidak mengirim `any` event.

## 5. Task detail — atomik dan berurutan

### 1. Tampilkan detail pinjaman

Ambil loan detail; blokir tampilan form jika status RETURNED.

- [ ] Selesai dan diverifikasi.
### 2. Buat selector kondisi

Pilihan GOOD, LIGHT_1, LIGHT_2, LIGHT_3, MODERATE_1, MODERATE_2, SEVERE, LOST dengan deskripsi sederhana.

- [ ] Selesai dan diverifikasi.
### 3. Buat lost resolution

Jika LOST, admin wajib pilih FINE (60%) atau REPLACEMENT (pengganti disetujui admin, batas 30 hari kalender). Jangan tampilkan field copyNextStatus untuk LOST.

- [ ] Selesai dan diverifikasi.
### 4. Tampilkan preview nominal

Tidak ada endpoint quote terpisah di MVP. Bila client menampilkan preview formula, beri label "estimasi" dan jangan menjadi source of truth; angka final dari response return.

- [ ] Selesai dan diverifikasi.
### 5. Tampilkan komponen denda

Pisahkan keterlambatan dan kerusakan; tampilkan harga snapshot jika memang diizinkan. Tampilkan denda sebagai tagihan tercatat tanpa status lunas/belum lunas (tidak ada pembayaran di MVP).

- [ ] Selesai dan diverifikasi.
### 6. Buat dispensasi

Alasan wajib; tampilkan siapa yang menyetujui dan state. Admin pemeriksa return boleh menyetujui sendiri dispensasi. `dispensationStatus` = `APPROVED`/`REJECTED`/`null` (bukan `NOT_REQUESTED`).

- [ ] Selesai dan diverifikasi.
### 7. Terapkan confirmation step

Ringkas kondisi, nominal sebelum dispensasi, nominal akhir, dan opsi lost.

- [ ] Selesai dan diverifikasi.
### 8. Cegah return ganda

Disable selama submit; kirim `Idempotency-Key` (UUID) unik per return. Tangani `LOAN_ALREADY_RETURNED`/409 dengan refresh detail.

- [ ] Selesai dan diverifikasi.
### 9. Update UI setelah sukses

Invalidasi loan detail, today transactions, history, copy inventory, dashboard.

- [ ] Selesai dan diverifikasi.
### 10. Tampilkan error bisnis

Jelaskan field yang salah dan konflik state dengan langkah berikut.

- [ ] Selesai dan diverifikasi.

## 6. Bagian rawan bug dan contoh implementasi

Untuk LOST jangan mengirim denda 60% sekaligus opsi replacement. Hanya satu penyelesaian yang boleh dipilih. Jangan kirim `copyNextStatus` saat LOST; server selalu men-set copy LOST. Client tidak boleh mengubah nominal final secara manual.

```tsx
const payload = values.condition === "LOST"
  ? { condition: "LOST", lostResolution: values.lostResolution, conditionNotes: values.notes }
  : { condition: values.condition, conditionNotes: values.notes, copyNextStatus: values.copyNextStatus };
// Tidak mengirim `damageFine` buatan client; server menghitung berdasarkan snapshot harga.
```

Contoh di atas adalah pola minimum. Sesuaikan dengan tipe API aktual dan jangan menyalin tanpa test untuk edge case terkait.

## 7. Security & data handling

Hanya ADMIN yang boleh melihat dan menjalankan alur; jangan mempercayai nominal dari browser; alasan dispensasi harus ditampilkan apa adanya tetapi jangan render HTML; konfirmasi sebelum aksi financial.

Tambahan wajib untuk semua modul:
- Jangan masukkan data pribadi, password, token, cookie, atau credential ke console/log/analytics.
- Jangan memakai `dangerouslySetInnerHTML` untuk data API.
- Jangan menyimpulkan bahwa tombol/menu tersembunyi berarti endpoint aman; server tetap sumber authorization.
- Jangan menyimpan state sensitif di localStorage, sessionStorage, atau persistent query cache.

## 8. Skenario pengujian minimum

All condition options, lost FINE vs REPLACEMENT mutual exclusivity, server fine preview, no manual amount, dispensation required reason, return duplicate, successful invalidations.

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
