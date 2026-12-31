# TASK — Admin Daily Transactions & Checkout

- **Modul:** `13-admin-transactions-checkout`
- **Dependensi:** 01–04, 09, 12.
- **Route/area:** `/admin/transaksi`, `/admin/transaksi/checkout`.
- **Status awal:** `TODO`
- **Acuan wajib:** `client-tasks/DESIGN.md`, `docs/PRD.md`, `docs/SRS.md`, `docs/API_SPEC.md`, `docs/openapi.yaml`

## 1. Tujuan

Membuat daftar transaksi hari ini dan alur checkout terpandu: cari anggota, pilih eksemplar yang tersedia, review ringkasan, lalu konfirmasi checkout.

## 2. Batas pekerjaan

**Termasuk:** seluruh file, komponen, hook, schema, state, dan test yang tercantum di dokumen ini.

**Tidak termasuk:** mengubah aturan bisnis server, menganggap route guard sebagai authorization, atau membuat endpoint baru tanpa memperbarui API specification.

## 3. File yang dibuat atau diubah

- **`client/src/features/admin-transactions/api/transactions.api.ts`** — List today, search member, available copies, checkout.
- **`client/src/features/admin-transactions/hooks/useTodayTransactions.ts`** — Today list query.
- **`client/src/features/admin-transactions/components/TodayTransactionsTable.tsx`** — List transactions.
- **`client/src/features/admin-transactions/components/MemberLookup.tsx`** — Member search/select.
- **`client/src/features/admin-transactions/components/AvailableCopyPicker.tsx`** — Available copy selection.
- **`client/src/features/admin-transactions/components/CheckoutReview.tsx`** — Summary/confirm.
- **`client/src/features/admin-transactions/pages/TransactionsTodayPage.tsx`** — Today view.
- **`client/src/features/admin-transactions/pages/CheckoutPage.tsx`** — Checkout flow.

File tambahan boleh dibuat bila memang diperlukan, tetapi pertahankan pemisahan feature, UI bersama, dan API client. Jangan membuat satu file halaman raksasa.

## 4. Variabel, tipe, komponen, dan function yang harus tersedia

Implementasikan nama sesuai kebutuhan modul dan pertahankan kontrak publik berikut (nama internal boleh disesuaikan dengan pola codebase bila konsisten):

Endpoint daftar transaksi hari ini, pencarian anggota/copy, dan `POST /admin/loans` checkout sesuai OpenAPI.

**Standar implementasi:**
- Komponen React hanya mengurus tampilan dan interaksi; aturan bisnis kompleks berada pada server.
- Hook mengurus query/mutation dan state server yang relevan; hindari state duplikat untuk data yang sudah dikelola React Query.
- Form schema memakai Zod dan tipe inferred; jangan menggunakan `any`.
- Query key harus stabil dan memasukkan filter/ID yang berpengaruh pada hasil.
- Props komponen diberi tipe eksplisit; callback tidak mengirim `any` event.

## 5. Task detail — atomik dan berurutan

### 1. Buat transaksi hari ini

Tampilkan waktu lokal kampus dan status pinjaman.

- [ ] Selesai dan diverifikasi.
### 2. Buat member lookup

Search nama/email/NIM/nomor anggota sesuai API; tampilkan role/fakultas/prodi untuk menghindari salah orang.

- [ ] Selesai dan diverifikasi.
### 3. Validasi akun aktif secara UI

Jika response member tidak ACTIVE, blokir lanjut dan jelaskan status.

- [ ] Selesai dan diverifikasi.
### 4. Buat copy picker

Hanya tampilkan copy AVAILABLE dari response API.

- [ ] Selesai dan diverifikasi.
### 5. Tampilkan ringkasan checkout

Nama peminjam, role, judul, kode copy, borrowed date, due date bila server mengembalikan.

- [ ] Selesai dan diverifikasi.
### 6. Bedakan mahasiswa/dosen

Mahasiswa memiliki due date 14 hari kalender; dosen tanpa batas waktu. Tampilkan server result, jangan hitung sendiri sebagai nilai final.

- [ ] Selesai dan diverifikasi.
### 7. Tambahkan confirm step

Button label “Konfirmasi peminjaman”; jangan submit saat masih memilih.

- [ ] Selesai dan diverifikasi.
### 8. Cegah double submit

Gunakan mutation pending + disable; generate `Idempotency-Key` (UUID) per checkout. Response disimpan server 24 jam; retry dengan key sama mengembalikan response awal.

- [ ] Selesai dan diverifikasi.
### 9. Tangani copy race conflict

Jika API 409/BOOK_COPY_UNAVAILABLE, minta admin memilih copy lain dan refresh inventory.

- [ ] Selesai dan diverifikasi.
### 10. Setelah checkout sukses

Tampilkan receipt summary, invalidasi today list, copy availability, dan dashboard KPI bila perlu.

- [ ] Selesai dan diverifikasi.

## 6. Bagian rawan bug dan contoh implementasi

Status copy yang tampil AVAILABLE bisa berubah sebelum admin menekan konfirmasi. UI harus menerima 409 dari server dan tidak mengulang checkout otomatis tanpa review.

```tsx
try {
  await checkoutLoan(payload);
} catch (error) {
  if (isApiCode(error, "BOOK_COPY_UNAVAILABLE")) {
    await queryClient.invalidateQueries({ queryKey: ["admin", "copies"] });
    setStep("select-copy");
    showInlineError("Eksemplar baru saja dipinjam. Pilih eksemplar lain.");
    return;
  }
  throw error;
}
```

Contoh di atas adalah pola minimum. Sesuaikan dengan tipe API aktual dan jangan menyalin tanpa test untuk edge case terkait.

## 7. Security & data handling

Jangan mempercayai member role/status atau availability dari state lama; kirim ID resource yang diperlukan dan biarkan server memvalidasi lagi. Jangan menampilkan detail pribadi berlebih pada tabel umum.

Tambahan wajib untuk semua modul:
- Jangan masukkan data pribadi, password, token, cookie, atau credential ke console/log/analytics.
- Jangan memakai `dangerouslySetInnerHTML` untuk data API.
- Jangan menyimpulkan bahwa tombol/menu tersembunyi berarti endpoint aman; server tetap sumber authorization.
- Jangan menyimpan state sensitif di localStorage, sessionStorage, atau persistent query cache.

## 8. Skenario pengujian minimum

Today list, member selection, inactive member rejection, available copy selection, student/lecturer summary, conflict 409, duplicate click, successful receipt.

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
