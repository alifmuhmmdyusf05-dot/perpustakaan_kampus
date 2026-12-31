# 10 — Loans Core: Checkout, History & Return

## Goal

Mengimplementasikan alur transaksi perpustakaan yang aman terhadap concurrency: admin checkout satu eksemplar untuk satu anggota, membaca daftar/riwayat, melakukan return, dan server menghitung tanggal serta denda.

## Endpoints

| Method | Path | Auth |
|---|---|---|
| GET | `/api/v1/me/loans` | Member aktif |
| GET | `/api/v1/me/loans/:loanId` | Member aktif, ownership wajib |
| GET | `/api/v1/admin/loans/today` | ADMIN |
| POST | `/api/v1/admin/loans` | ADMIN |
| GET | `/api/v1/admin/loans` | ADMIN |
| GET | `/api/v1/admin/loans/:loanId` | ADMIN |
| POST | `/api/v1/admin/loans/:loanId/return` | ADMIN |

## Domain rules

### Mahasiswa

- Tanggal checkout lokal = tanggal kalender lokal pada saat checkout (`borrowedLocalDate`).
- Hari pertama pinjaman adalah hari berikutnya.
- `dueDate = borrowedLocalDate + 14 hari kalender`.
- Tanggal dueDate masih boleh dikembalikan tanpa late fine.
- Status overdue mulai tanggal kalender setelah dueDate apabila belum dikembalikan.
- `lateDays = max(0, returnLocalDate - dueDate)` dalam hari kalender. Untuk loan yang belum kembali gunakan tanggal lokal hari ini.
- `lateFineAmount = lateDays × Rp2.000`.

### Dosen

- `dueDate = null`.
- Tidak ada OVERDUE dan late fine.
- Tetap wajib dikembalikan dan transaksi tercatat.
- Damage fine tetap berlaku.

### Loan status

- `BORROWED`: masih berada pada borrower dan belum melewati due date (atau dosen).
- `OVERDUE`: belum kembali dan tanggal lokal saat ini melewati dueDate; hanya mahasiswa.
- `RETURNED`: return telah dicatat.
- Status overdue direkonsiliasi oleh scheduled job dan saat query agar tidak tergantung job.

### Return condition and damage rates

| Return condition | Code | Rate |
|---|---|---:|
| Baik | `GOOD` | 0% |
| Rusak ringan 1 | `LIGHT_1` | 0% |
| Rusak ringan 2 | `LIGHT_2` | 0% |
| Rusak ringan 3 | `LIGHT_3` | 5% |
| Rusak sedang 1 | `MODERATE_1` | 10% |
| Rusak sedang 2 | `MODERATE_2` | 20% |
| Rusak berat | `SEVERE` | 50% |
| Hilang | `LOST` | 60% atau replacement resolution |

Formula: `damageFineBeforeDispensation = ROUND_HALF_UP(bookPriceAtCheckout × rate)` ke rupiah. `bookPriceAtCheckout` adalah snapshot checkout. Harga katalog saat ini tidak digunakan.

### Copy status after return

- GOOD, LIGHT_1, LIGHT_2 -> default AVAILABLE, kecuali admin menandai pemeriksaan/REPAIR.
- LIGHT_3, MODERATE_1, MODERATE_2, SEVERE -> default REPAIR; admin dapat memilih status setelah pemeriksaan sesuai allowlist.
- LOST -> status copy selalu LOST.
- LOST + REPLACEMENT -> damageFineAmount 0, tidak boleh sekaligus fine 60% dan replacement.
- LOST + FINE -> damage rate 60%.

## Tasks

### T10.1 — Member loan list and detail

`GET /me/loans` query:
- `status=BORROWED|OVERDUE|RETURNED`
- `from`, `to`
- `page`, `limit`
- `sort=borrowedAt|returnedAt|dueDate`
- `order=asc|desc`

Rules:
- Query selalu di-scope ke `request.user.id`; jangan menerima borrowerId dari client.
- Filter status menggunakan status efektif pada tanggal lokal request (overdue dinamis/reconciled).
- Filter tanggal menggunakan tanggal checkout lokal yang konsisten dan mendokumentasikannya.
- `GET /me/loans/:loanId` harus memverifikasi borrowerId sama dengan user aktif; kalau tidak ditemukan/tidak berhak, kembalikan 404 sesuai anti-enumeration policy.
- Detail memuat buku/eksemplar, borrowedAt/localDate, dueDate bila ada, returnedAt/localDate, return condition, late/damage fines, dispensation, total fine, transaction status.

### T10.2 — Today's admin loans

`GET /admin/loans/today` mengembalikan transaksi pada `borrowedLocalDate` atau tanggal transaksi lokal yang disepakati; minimal mendukung transaksi hari ini sesuai timezone kampus. Sertakan data yang dibutuhkan admin untuk operasional (kode transaksi, judul, inventaris, borrower summary, status, dueDate). Definisi apakah endpoint menampilkan checkout hari ini saja atau seluruh transaksi yang aktif hari ini perlu dipastikan bila belum diselesaikan oleh stakeholder.

### T10.3 — Checkout

Request:
```json
{ "userId": "usr_01", "copyId": "copy_01", "notes": "Peminjaman di loket utama." }
```

Client tidak boleh mengirim atau mempengaruhi:
- borrower role
- dueDate
- borrowedAt/localDate
- book price snapshot
- admin actor
- calculated fines/status

Service must:
1. Pastikan admin aktif melalui middleware.
2. Pastikan borrower ada, aktif, role MAHASISWA/DOSEN.
3. Mulai transaction dan lock `BookCopy` row.
4. Pastikan copy status AVAILABLE.
5. Pastikan tidak ada Loan aktif (`BORROWED`/`OVERDUE`) pada copy tersebut.
6. Snapshot data book, category, inventory, price, borrower role/name/faculty/program/cohort, admin ID/name.
7. Hitung local checkout date dan dueDate sesuai role.
8. Generate transactionCode tidak mudah ditebak.
9. Buat Loan status BORROWED dan update copy menjadi BORROWED.
10. Tulis audit log.
11. Simpan idempotency result bila request mengandung idempotency key.
12. Commit semua atau rollback semua.

Jika copy telah diambil request lain, return 409 `BOOK_COPY_UNAVAILABLE`.

### T10.4 — Admin loan history query

`GET /admin/loans` search params:
- `q`: pencarian umum borrower name, book title, category name, admin name.
- `category`: nama atau ID kategori.
- `bookName`: nama/judul buku.
- `borrowerName`: nama borrower.
- `adminName`: admin yang memproses.
- `cohortYear`: angkatan mahasiswa.

Filter params:
- `facultyId`
- `studyProgramId`
- `borrowerRole=MAHASISWA|DOSEN`
- `status=BORROWED|OVERDUE|RETURNED`
- `from`, `to` berdasarkan tanggal checkout lokal
- `page`, `limit`, `sort`, `order`

Semua search/filter bisa dikombinasikan: OR dalam q lintas field, AND antar parameter terpisah. Gunakan snapshot data peminjam saat checkout untuk laporan histori. Sort hanya allowlist endpoint. Search kategori perlu memperhatikan bahwa schema saat ini menyimpan singular category snapshot di Loan sedangkan Book memiliki banyak kategori; lihat open decision sebelum menentukan snapshot yang diambil.

### T10.5 — Return

Return body untuk selain LOST:
```json
{
  "condition": "MODERATE_2",
  "conditionNotes": "Sampul sobek dan beberapa halaman terlepas.",
  "copyNextStatus": "REPAIR"
}
```

Untuk LOST:
```json
{
  "condition": "LOST",
  "conditionNotes": "Eksemplar tidak dapat ditemukan saat pengembalian.",
  "lostResolution": "FINE"
}
```

Validation:
- `condition` harus enum.
- conditionNotes optional tetapi panjang dibatasi oleh schema DB/API.
- LOST wajib `lostResolution=FINE|REPLACEMENT`.
- Untuk LOST, jika `copyNextStatus` dikirim, reject `422`; copy status selalu LOST.
- Untuk non-LOST, `copyNextStatus` hanya dari allowlist `AVAILABLE` atau `REPAIR`. Default behavior mengikuti mapping kondisi.

Service must:
1. Idempotency check bila key dikirim.
2. Lock Loan + BookCopy row di DB transaction.
3. Pastikan loan belum RETURNED, jika sudah return -> `409 LOAN_ALREADY_RETURNED` atau stable code.
4. Ambil tanggal/timestamp return server-side di APP_TIMEZONE.
5. Hitung lateDays berdasarkan borrowerRoleSnapshot: mahasiswa hanya; dosen 0.
6. Hitung late fine `lateDays × 2000` untuk mahasiswa.
7. Hitung damage rate dari tabel kondisi, menggunakan bookPriceAtCheckout snapshot dan ROUND_HALF_UP.
8. Jika LOST + REPLACEMENT: damageFineAmount 0; simpan resolution REPLACEMENT.
9. Update loan status RETURNED, timestamp, localDate, admin, condition, late/damage/total values.
10. Update copy status sesuai mapping.
11. Tulis AuditLog dan idempotency response dalam transaction.
12. Commit.

Response minimal membawa `id`, `status`, `returnedAt`, `condition`, `lateDays`, `lateFineAmount`, `damageRate`, `damageFineBeforeDispensation`, `damageFineAmount`, `totalFineAmount`, `dispensationStatus`. Nilai Decimal diserialisasi sebagai string. `dispensationStatus` `APPROVED`, `REJECTED`, atau null; jangan kirim `NOT_REQUESTED`.

Tidak ada endpoint quote/preview fine terpisah. Angka final harus diambil dari response return.

### T10.6 — Effective overdue status

- Scheduled worker dapat memperbarui record BORROWED menjadi OVERDUE jika mahasiswa dan local date > dueDate.
- Query loans juga merekonsiliasi/evaluasi status efektif agar keterlambatan tidak tergantung jadwal job.
- Jangan pernah set dosen OVERDUE.
- RETURNED tidak boleh diubah kembali oleh overdue job.

## Acceptance criteria

- Mahasiswa checkout tanggal 1 memperoleh dueDate tanggal 15; tanggal 15 bebas late fine; tanggal 16 overdue 1 hari dan fine Rp2.000 jika belum kembali.
- Dosen dueDate null, tidak overdue dan lateFine 0.
- Return computes late/damage fine server-side berdasarkan snapshot.
- LOST+FINE mengenakan 60%; LOST+REPLACEMENT tidak mengenakan denda 60% sekaligus.
- Copy status dan Loan status berubah dalam satu transaction.
- Dua checkout concurrent untuk copy yang sama: tepat satu sukses.
- Dua return/retry tidak membuat double fine/duplicate action.
- Semua query history filters dapat digabungkan dan memakai snapshot.
- Member hanya dapat melihat own loans.
