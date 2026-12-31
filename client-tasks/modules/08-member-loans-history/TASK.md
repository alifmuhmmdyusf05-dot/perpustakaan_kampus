# TASK — Member Loan Summary & History

- **Modul:** `08-member-loans-history`
- **Dependensi:** 01–05.
- **Route/area:** `/akun/peminjaman`, `/akun/peminjaman/:loanId`.
- **Status awal:** `TODO`
- **Acuan wajib:** `client-tasks/DESIGN.md`, `docs/PRD.md`, `docs/SRS.md`, `docs/API_SPEC.md`, `docs/openapi.yaml`

## 1. Tujuan

Membuat area anggota untuk melihat pinjaman aktif dan histori sendiri. Status, due date, kondisi kembali, serta rincian denda harus akurat sesuai response server.

## 2. Batas pekerjaan

**Termasuk:** seluruh file, komponen, hook, schema, state, dan test yang tercantum di dokumen ini.

**Tidak termasuk:** mengubah aturan bisnis server, menganggap route guard sebagai authorization, atau membuat endpoint baru tanpa memperbarui API specification.

## 3. File yang dibuat atau diubah

- **`client/src/features/member-loans/api/member-loans.api.ts`** — GET own loans and loan detail.
- **`client/src/features/member-loans/hooks/useMyLoans.ts`** — Query/filter/pagination.
- **`client/src/features/member-loans/components/LoanStatus.tsx`** — Label borrowed/overdue/returned.
- **`client/src/features/member-loans/components/LoanCard.tsx`** — Ringkasan satu transaksi.
- **`client/src/features/member-loans/components/LoanFilters.tsx`** — Status dan tanggal.
- **`client/src/features/member-loans/components/FineBreakdown.tsx`** — Late/damage/waived breakdown jika disediakan API.
- **`client/src/features/member-loans/pages/MyLoansPage.tsx`** — Daftar pinjaman.
- **`client/src/features/member-loans/pages/LoanDetailPage.tsx`** — Detail transaksi anggota.

File tambahan boleh dibuat bila memang diperlukan, tetapi pertahankan pemisahan feature, UI bersama, dan API client. Jangan membuat satu file halaman raksasa.

## 4. Variabel, tipe, komponen, dan function yang harus tersedia

Implementasikan nama sesuai kebutuhan modul dan pertahankan kontrak publik berikut (nama internal boleh disesuaikan dengan pola codebase bila konsisten):

`GET /me/loans`, `GET /me/loans/:loanId`.

**Standar implementasi:**
- Komponen React hanya mengurus tampilan dan interaksi; aturan bisnis kompleks berada pada server.
- Hook mengurus query/mutation dan state server yang relevan; hindari state duplikat untuk data yang sudah dikelola React Query.
- Form schema memakai Zod dan tipe inferred; jangan menggunakan `any`.
- Query key harus stabil dan memasukkan filter/ID yang berpengaruh pada hasil.
- Props komponen diberi tipe eksplisit; callback tidak mengirim `any` event.

## 5. Task detail — atomik dan berurutan

### 1. Buat daftar pinjaman

Gunakan API current user; jangan memasukkan userId sebagai query parameter.

- [ ] Selesai dan diverifikasi.
### 2. Buat status label

Map BORROWED, OVERDUE, RETURNED ke label Indonesia dan status semantics.

- [ ] Selesai dan diverifikasi.
### 3. Tampilkan due date

Jika null untuk dosen, tampilkan “Tanpa batas jatuh tempo” bukan tanggal kosong atau overdue.

- [ ] Selesai dan diverifikasi.
### 4. Tampilkan denda

Pisahkan keterlambatan dan kerusakan bila response menyediakan breakdown.

- [ ] Selesai dan diverifikasi.
### 5. Buat filter

Status, from, to, sort, pagination sesuai API.

- [ ] Selesai dan diverifikasi.
### 6. Jaga filter saat berpindah halaman

Filter diserialisasi di URL atau state yang sesuai route.

- [ ] Selesai dan diverifikasi.
### 7. Buat detail pinjaman

Tampilkan borrowedAt, dueDate, returnedAt, book/copy info publik, kondisi, nominal, dan dispensation note yang boleh dilihat anggota.

- [ ] Selesai dan diverifikasi.
### 8. Buat empty state

Belum pernah pinjam dan tidak ada hasil filter memiliki pesan berbeda.

- [ ] Selesai dan diverifikasi.
### 9. Tangani akses tidak sah

Jika API 404/403, jangan render detail dari cache pengguna lain.

- [ ] Selesai dan diverifikasi.
### 10. Refresh setelah perubahan session

Bersihkan cache `me/loans` saat logout atau user account berubah.

- [ ] Selesai dan diverifikasi.

## 6. Bagian rawan bug dan contoh implementasi

Jangan menghitung status overdue atau denda sendiri dari tanggal browser. Server adalah sumber kebenaran timezone, kalender kampus, dan status efektif; client hanya memformat response.

```tsx
function getDueDateLabel(dueDate: string | null, role: UserRole) {
  if (role === "DOSEN" || dueDate === null) return "Tanpa batas jatuh tempo";
  return formatDateInCampusLocale(dueDate);
}
```

Contoh di atas adalah pola minimum. Sesuaikan dengan tipe API aktual dan jangan menyalin tanpa test untuk edge case terkait.

## 7. Security & data handling

Endpoint selalu mengambil data user dari token server. Jangan menerima memberId dari route untuk data pribadi. Reset query cache saat logout dan jangan persist cache pinjaman lintas akun.

Tambahan wajib untuk semua modul:
- Jangan masukkan data pribadi, password, token, cookie, atau credential ke console/log/analytics.
- Jangan memakai `dangerouslySetInnerHTML` untuk data API.
- Jangan menyimpulkan bahwa tombol/menu tersembunyi berarti endpoint aman; server tetap sumber authorization.
- Jangan menyimpan state sensitif di localStorage, sessionStorage, atau persistent query cache.

## 8. Skenario pengujian minimum

Mahasiswa borrowed/overdue/returned, dosen dueDate null, empty state, filter date/status, pagination, logout cache clear, API forbidden/not found.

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
