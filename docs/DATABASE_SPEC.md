# Database Specification — Prisma ORM + MySQL

- **Baseline ORM:** Prisma 7.x
- **Database:** MySQL 8.0/8.4 InnoDB, `utf8mb4`
- **Konvensi:** ID string CUID/UUID; nominal `DECIMAL`; timestamp UTC; tanggal operasional `DATE` berdasarkan zona waktu kampus.

## 1. Prinsip desain

1. Satu `Loan` merepresentasikan satu `BookCopy` fisik.
2. Satu eksemplar tidak boleh memiliki lebih dari satu loan aktif (`BORROWED`/`OVERDUE`).
3. Denda dan status pengembalian merupakan snapshot transaksi; perubahan harga katalog tidak mengubah transaksi lama.
4. Buku dan kategori yang telah dipakai tidak dihapus permanen; gunakan `archivedAt`/`isActive`.
5. Fakultas, prodi, dan angkatan peminjam disalin ke snapshot Loan agar laporan historis tidak berubah ketika profil anggota diperbarui.
6. Semua operasi stok + transaksi dilakukan dalam database transaction.
7. Timestamp disimpan UTC (`DATETIME(3)`/`TIMESTAMP(3)` sesuai konfigurasi). `dueDate` memakai `DATE` agar tidak bergeser oleh konversi timezone.

## 2. ERD konseptual

```mermaid
erDiagram
    FACULTY ||--o{ STUDY_PROGRAM : has
    FACULTY ||--o{ USER : groups
    STUDY_PROGRAM ||--o{ USER : enrolls
    USER ||--o{ LOAN : borrows
    USER ||--o{ LOAN : checks_out_as_admin
    USER ||--o{ LOAN : returns_as_admin
    BOOK ||--o{ BOOK_COPY : has
    BOOK ||--o{ BOOK_CATEGORY : tagged
    CATEGORY ||--o{ BOOK_CATEGORY : groups
    BOOK_COPY ||--o{ LOAN : referenced_by
    LOAN ||--o| DISPENSATION : may_have
    USER ||--o{ DISPENSATION : approves
    USER ||--o{ REFRESH_SESSION : owns
    USER ||--o{ PASSWORD_RESET_TOKEN : receives
    USER ||--o{ EMAIL_VERIFICATION_TOKEN : receives
    USER ||--o{ AUDIT_LOG : performs
    VISIT_EVENT }o--|| VISITOR_DAY : aggregates_to
```

`VISITOR_DAY` dapat berupa tabel agregasi opsional; data mentah sesi dapat disimpan pada `VisitEvent` dengan unique key tanggal + session hash.

## 3. Enum

```prisma
enum UserRole {
  MAHASISWA
  DOSEN
  ADMIN
}

enum AccountStatus {
  PENDING
  ACTIVE
  SUSPENDED
  DISABLED
}

enum LoanStatus {
  BORROWED
  OVERDUE
  RETURNED
}

enum CopyStatus {
  AVAILABLE
  BORROWED
  REPAIR
  LOST
  ARCHIVED
}

enum ReturnCondition {
  GOOD
  LIGHT_1
  LIGHT_2
  LIGHT_3
  MODERATE_1
  MODERATE_2
  SEVERE
  LOST
}

enum LostResolution {
  FINE
  REPLACEMENT
}

enum DispensationStatus {
  APPROVED
  REJECTED
}
```

## 4. Definisi tabel dan field

### 4.1 `Faculty`

| Field | Type | Constraint/Keterangan |
|---|---|---|
| `id` | VARCHAR(30) | PK, CUID |
| `code` | VARCHAR(30) | UNIQUE, kode fakultas |
| `name` | VARCHAR(160) | NOT NULL |
| `isActive` | BOOLEAN | Default true |
| `createdAt`, `updatedAt` | DATETIME(3) | Audit waktu |

Indeks: unique `code`, index `isActive`.

### 4.2 `StudyProgram`

| Field | Type | Constraint/Keterangan |
|---|---|---|
| `id` | VARCHAR(30) | PK |
| `facultyId` | VARCHAR(30) | FK Faculty, NOT NULL |
| `code` | VARCHAR(30) | UNIQUE atau unique dalam fakultas sesuai master kampus |
| `name` | VARCHAR(160) | NOT NULL |
| `degreeLevel` | VARCHAR(20) | Opsional: D3/D4/S1/S2/S3 |
| `isActive` | BOOLEAN | Default true |

Indeks: `(facultyId, isActive)`, unique `code`.

### 4.3 `User`

| Field | Type | Constraint/Keterangan |
|---|---|---|
| `id` | VARCHAR(30) | PK |
| `fullName` | VARCHAR(160) | NOT NULL |
| `email` | VARCHAR(190) | UNIQUE, lowercase-normalized |
| `passwordHash` | VARCHAR(255) | Argon2id hash |
| `phone` | VARCHAR(24) | Nullable, normalized E.164 bila memungkinkan |
| `role` | UserRole | NOT NULL |
| `accountStatus` | AccountStatus | Default PENDING untuk pendaftaran |
| `facultyId` | VARCHAR(30) | FK nullable (admin dapat tidak terikat fakultas) |
| `studyProgramId` | VARCHAR(30) | FK nullable (umumnya mahasiswa) |
| `cohortYear` | SMALLINT | Nullable; khusus mahasiswa |
| `studentNumber` | VARCHAR(40) | Nullable, UNIQUE bila diisi |
| `employeeNumber` | VARCHAR(40) | Nullable, UNIQUE bila diisi; identitas dosen (NIDN/NIP), opsional di MVP |
| `mustChangePassword` | BOOLEAN | Default false; true untuk admin hasil seed bootstrap sampai ganti password |
| `emailVerifiedAt` | DATETIME(3) | Nullable |
| `lastLoginAt` | DATETIME(3) | Nullable |
| `createdAt`, `updatedAt` | DATETIME(3) | NOT NULL |
| `deletedAt` | DATETIME(3) | Soft delete opsional |

Indeks: unique `email`, unique nullable `studentNumber`, unique nullable `employeeNumber`, `(role, accountStatus)`, `(facultyId, role, accountStatus)`, `(studyProgramId, cohortYear)`, `(fullName)`.

Constraint aplikasi: jika `role=MAHASISWA`, `cohortYear` dan `studyProgramId` wajib pada akun aktif; `role=DOSEN` tidak memerlukan angkatan; akun admin tidak boleh dibuat melalui API publik.

### 4.4 `Book`

| Field | Type | Constraint/Keterangan |
|---|---|---|
| `id` | VARCHAR(30) | PK |
| `title` | VARCHAR(255) | NOT NULL |
| `authors` | JSON | Array nama penulis; bila perlu normalisasi menjadi Author di fase berikutnya |
| `isbn` | VARCHAR(20) | Nullable, UNIQUE setelah normalisasi |
| `publisher` | VARCHAR(160) | Nullable |
| `publishedYear` | SMALLINT | Nullable |
| `description` | TEXT | Nullable |
| `coverUrl` | VARCHAR(500) | Nullable; validasi scheme dan host |
| `price` | DECIMAL(12,2) | NOT NULL DEFAULT 0, harga referensi |
| `isActive` | BOOLEAN | Default true |
| `archivedAt` | DATETIME(3) | Nullable |
| `createdAt`, `updatedAt` | DATETIME(3) | NOT NULL |

Indeks: `(isActive, title)`, `isbn` unique, full-text index title/description bila sesuai konfigurasi MySQL; untuk search sederhana dapat mulai dengan prefix index dan LIKE yang dibatasi.

### 4.5 `Category`

| Field | Type | Constraint/Keterangan |
|---|---|---|
| `id` | VARCHAR(30) | PK |
| `name` | VARCHAR(100) | NOT NULL |
| `slug` | VARCHAR(120) | UNIQUE |
| `description` | VARCHAR(500) | Nullable |
| `isActive` | BOOLEAN | Default true |
| `createdAt`, `updatedAt` | DATETIME(3) | NOT NULL |

### 4.6 `BookCategory`

| Field | Type | Constraint/Keterangan |
|---|---|---|
| `bookId` | VARCHAR(30) | FK Book, bagian PK |
| `categoryId` | VARCHAR(30) | FK Category, bagian PK |
| `createdAt` | DATETIME(3) | Default now |

Composite primary key `(bookId, categoryId)`; index `(categoryId, bookId)`.

### 4.7 `BookCopy`

| Field | Type | Constraint/Keterangan |
|---|---|---|
| `id` | VARCHAR(30) | PK |
| `bookId` | VARCHAR(30) | FK Book |
| `inventoryCode` | VARCHAR(64) | UNIQUE, barcode/kode inventaris |
| `status` | CopyStatus | Default AVAILABLE |
| `conditionNote` | VARCHAR(500) | Nullable |
| `acquiredAt` | DATE | Nullable |
| `archivedAt` | DATETIME(3) | Nullable |
| `createdAt`, `updatedAt` | DATETIME(3) | NOT NULL |

Indeks: `(bookId, status)`, unique `inventoryCode`.

### 4.8 `Loan`

Loan adalah record transaksi satu eksemplar.

| Field | Type | Constraint/Keterangan |
|---|---|---|
| `id` | VARCHAR(30) | PK |
| `transactionCode` | VARCHAR(40) | UNIQUE, kode publik yang tidak mudah ditebak |
| `bookCopyId` | VARCHAR(30) | FK BookCopy |
| `bookIdSnapshot` | VARCHAR(30) | ID buku pada checkout untuk query historis |
| `bookTitleSnapshot` | VARCHAR(255) | Judul saat checkout |
| `bookCategoryIdSnapshot` | VARCHAR(30) | FK Category, ID kategori saat checkout |
| `bookCategoryNameSnapshot` | VARCHAR(100) | Nama kategori saat checkout |
| `inventoryCodeSnapshot` | VARCHAR(64) | Kode saat checkout |
| `bookPriceAtCheckout` | DECIMAL(12,2) | Snapshot harga |
| `borrowerId` | VARCHAR(30) | FK User |
| `borrowerNameSnapshot` | VARCHAR(160) | Nama saat checkout |
| `borrowerRoleSnapshot` | UserRole | Role saat checkout |
| `facultyIdSnapshot` | VARCHAR(30) | Nullable |
| `facultyNameSnapshot` | VARCHAR(160) | Nullable |
| `studyProgramIdSnapshot` | VARCHAR(30) | Nullable |
| `studyProgramNameSnapshot` | VARCHAR(160) | Nullable |
| `cohortYearSnapshot` | SMALLINT | Nullable |
| `borrowedByAdminId` | VARCHAR(30) | FK User admin |
| `borrowedByAdminNameSnapshot` | VARCHAR(160) | Nama admin saat checkout |
| `returnedByAdminId` | VARCHAR(30) | FK User nullable |
| `returnedByAdminNameSnapshot` | VARCHAR(160) | Nullable |
| `borrowedAt` | DATETIME(3) | NOT NULL |
| `borrowedLocalDate` | DATE | NOT NULL |
| `dueDate` | DATE | Nullable; dosen null |
| `returnedAt` | DATETIME(3) | Nullable |
| `returnedLocalDate` | DATE | Nullable |
| `status` | LoanStatus | BORROWED/OVERDUE/RETURNED |
| `returnCondition` | ReturnCondition | Nullable sampai dikembalikan |
| `conditionNotes` | VARCHAR(1000) | Nullable |
| `lostResolution` | LostResolution | Nullable; wajib jika condition LOST |
| `lateDays` | INT UNSIGNED | Default 0 |
| `lateFineAmount` | DECIMAL(12,2) | Default 0 |
| `damageRate` | DECIMAL(5,4) | Default 0 |
| `damageFineBeforeDispensation` | DECIMAL(12,2) | Default 0 |
| `damageFineAmount` | DECIMAL(12,2) | Effective amount after dispensation |
| `totalFineAmount` | DECIMAL(12,2) | Late + damage effective |
| `dispensationStatus` | DispensationStatus | Nullable; jika ada record Dispensation |
| `createdAt`, `updatedAt` | DATETIME(3) | NOT NULL |

Indeks: `(borrowerId, borrowedAt)`, `(status, dueDate)`, `(borrowedLocalDate, status)`, `(facultyIdSnapshot, borrowedLocalDate)`, `(borrowedByAdminId, borrowedAt)`, `(bookIdSnapshot, borrowedAt)`, `(cohortYearSnapshot, borrowedLocalDate)`.

**Invariant:** hanya ada satu loan aktif per `bookCopyId`. Karena MySQL tidak memiliki partial unique index standar untuk kondisi status, implementasi wajib menggunakan row lock pada BookCopy + pengecekan loan aktif dalam transaksi; dapat pula menambah tabel `ActiveLoan` dengan `bookCopyId` unique bila contention tinggi. Jangan mengandalkan pemeriksaan di frontend.

### 4.9 `Dispensation`

| Field | Type | Constraint/Keterangan |
|---|---|---|
| `id` | VARCHAR(30) | PK |
| `loanId` | VARCHAR(30) | FK Loan, unique bila maksimum satu keputusan aktif; atau jadikan riwayat multi-keputusan |
| `status` | DispensationStatus | Approved/rejected |
| `reason` | VARCHAR(1000) | Wajib |
| `requestedAmount` | DECIMAL(12,2) | Nominal yang diminta dibebaskan |
| `approvedAmount` | DECIMAL(12,2) | Nominal yang disetujui |
| `approvedByAdminId` | VARCHAR(30) | FK User admin |
| `createdAt`, `decidedAt` | DATETIME(3) | NOT NULL/nullable |

Simpan setiap keputusan sebagai record append-only bila perlu audit beberapa pengajuan. Final effective `Loan.damageFineAmount = max(0, damageFineBeforeDispensation - totalApprovedAmount)`.

### 4.10 Token dan session

`RefreshSession`:
- `id`, `userId`, `tokenHash` unique, `expiresAt`, `revokedAt`, `rotatedFromId`, `userAgentHash` optional, `createdAt`, `lastUsedAt`.
- Index `(userId, revokedAt)`, `expiresAt`.

`PasswordResetToken`:
- `id`, `userId`, `tokenHash` unique, `expiresAt`, `usedAt`, `createdAt`.
- Simpan hanya hash token; hapus/expire sesuai retention policy.

`EmailVerificationToken`:
- `id`, `userId`, `tokenHash` unique, `expiresAt`, `usedAt`, `createdAt`.

### 4.11 `VisitEvent`

| Field | Type | Constraint/Keterangan |
|---|---|---|
| `id` | VARCHAR(30) | PK |
| `visitorSessionHash` | CHAR(64) | Hash ID sesi; jangan simpan raw session ID bila tidak dibutuhkan |
| `localDate` | DATE | Tanggal lokal kampus |
| `pathGroup` | VARCHAR(40) | Kategori halaman, mis. HOME/CATALOG/DETAIL |
| `createdAt` | DATETIME(3) | UTC |

Unique `(visitorSessionHash, localDate)` untuk unique visitor per hari. Jika perlu menghitung kunjungan per halaman, pisahkan `VisitPageEvent` dari `VisitorDaily`; jangan mengubah definisi KPI tanpa keputusan produk. Retensi data mentah: 13 bulan (`VISITOR_RETENTION_MONTHS=13`), lalu dihapus job retensi; tidak ada agregat jangka panjang di MVP.

### 4.12 `AuditLog`

| Field | Type | Constraint/Keterangan |
|---|---|---|
| `id` | VARCHAR(30) | PK |
| `actorUserId` | VARCHAR(30) | FK User nullable untuk aksi sistem |
| `actorType` | Enum `USER`/`SYSTEM` | NOT NULL, default `USER`; aksi job sistem memakai `SYSTEM` |
| `actorRole` | UserRole | Nullable; NOT NULL untuk `actorType=USER`, constraint `CHECK (actorType = 'SYSTEM' OR actorRole IS NOT NULL)` |
| `action` | VARCHAR(80) | Mis. LOAN_CHECKOUT, LOAN_RETURN, MEMBER_SUSPEND |
| `entityType` | VARCHAR(60) | Mis. Loan/User/Book |
| `entityId` | VARCHAR(30) | ID resource |
| `beforeJson` | JSON | Nullable; redact sensitive fields |
| `afterJson` | JSON | Nullable; redact sensitive fields |
| `reason` | VARCHAR(1000) | Nullable, wajib untuk koreksi/dispensasi tertentu |
| `requestId` | VARCHAR(80) | Correlation ID |
| `createdAt` | DATETIME(3) | UTC |

### 4.13 `IdempotencyKey`

| Field | Type | Constraint/Keterangan |
|---|---|---|
| `id` | VARCHAR(30) | PK |
| `key` | VARCHAR(255) | Idempotency key mentah |
| `scope` | VARCHAR(120) | NOT NULL; kombinasi adminId + endpoint, mis. `checkout:<adminId>` |
| `requestHash` | VARCHAR(64) | Hash request body |
| `responsePayload` | JSON | Response yang disimpan |
| `expiresAt` | DATETIME(3) | Waktu kedaluwarsa |
| `createdAt` | DATETIME(3) | UTC |

Unique `(scope, key)`. Index `(expiresAt)`. Retention: response disimpan 24 jam (`IDEMPOTENCY_TTL_HOURS=24`); job cleanup menghapus key kedaluwarsa. Key sama dengan request hash berbeda pada scope sama ditolak `409 CONFLICT`.

Index `(entityType, entityId, createdAt)`, `(actorUserId, createdAt)`, `(action, createdAt)`. Audit log append-only dari aplikasi.

## 5. Relasi dan cardinality

- Faculty `1:N` StudyProgram dan User.
- StudyProgram `1:N` User.
- Book `M:N` Category melalui BookCategory.
- Book `1:N` BookCopy.
- User `1:N` Loan sebagai borrower.
- BookCopy `1:N` Loan sepanjang riwayat, tetapi maksimal satu loan aktif.
- Admin User `1:N` Loan sebagai peminjamkan/menerima kembali.
- Loan `1:N` Dispensation bila menyimpan sejarah keputusan; hanya satu keputusan final aktif.
- User `1:N` RefreshSession, token reset, token verifikasi, AuditLog.

## 6. Indeks dan strategi query

### Katalog

- `Book(isActive, title)`
- `Book(isbn)` unique
- `BookCategory(categoryId, bookId)`
- `BookCopy(bookId, status)`
- Pertimbangkan FULLTEXT indeks `title`, `description`, `publisher` bila dataset cukup besar; dukungan bahasa/token perlu diuji.

### Anggota

- `User(role, accountStatus)`
- `User(facultyId, role, accountStatus)`
- `User(studyProgramId, cohortYear)`
- `User(email)` unique

### Riwayat transaksi

- `Loan(borrowerId, borrowedAt)`
- `Loan(status, dueDate)`
- `Loan(facultyIdSnapshot, borrowedLocalDate)`
- `Loan(bookIdSnapshot, borrowedAt)`
- `Loan(borrowedByAdminId, borrowedAt)`
- `Loan(cohortYearSnapshot, borrowedLocalDate)`

Query search multi-field di atas memerlukan EXPLAIN dan uji dataset realistis. Untuk skala besar, gunakan MySQL FULLTEXT/denormalized search columns atau search engine terpisah; jangan menambahkan banyak `contains` tanpa indeks.

## 7. Transaksi database wajib

### Checkout

1. Mulai transaction.
2. Lock BookCopy row yang diminta (`SELECT ... FOR UPDATE` melalui mekanisme Prisma/SQL yang aman sesuai kemampuan adapter).
3. Pastikan status AVAILABLE dan tidak ada loan aktif.
4. Pastikan user ACTIVE dan role mahasiswa/dosen.
5. Snapshot data borrower, buku, kategori (`bookCategoryIdSnapshot`, `bookCategoryNameSnapshot`), admin, harga, dan fakultas/prodi/angkatan.
6. Hitung dueDate dari timezone kampus (mahasiswa +14 hari; dosen null).
7. Buat Loan dan ubah BookCopy ke BORROWED.
8. Tambah AuditLog.
9. Commit.

### Return

1. Mulai transaction dan lock Loan + BookCopy.
2. Pastikan loan belum RETURNED.
3. Ambil tanggal lokal pengembalian; hitung lateDays dan late fine untuk mahasiswa saja.
4. Validasi returnCondition dan lostResolution. Untuk non-LOST, `copyNextStatus` hanya AVAILABLE/REPAIR; untuk LOST, `copyNextStatus` ditolak dan status copy selalu LOST.
5. Hitung damage rate/fine menggunakan bookPriceAtCheckout snapshot.
6. Update Loan (status, tanggal, admin, kondisi, nominal); update BookCopy status.
7. Tambah AuditLog.
8. Commit.

`LOST` + `REPLACEMENT` mencatat `damageFineAmount=0`; penggantian berbatas 30 hari kalender sejak `returnedLocalDate` dan konversi ke `FINE` hanya lewat alur koreksi beralasan yang diaudit.

### Dispensasi

1. Lock Loan.
2. Pastikan Loan RETURNED dan terdapat denda kerusakan positif.
3. Pastikan nominal dispensasi tidak lebih dari sisa denda kerusakan.
4. Buat Dispensation + AuditLog.
5. Update effective damageFineAmount dan totalFineAmount; jangan mengubah lateFineAmount.
6. Commit.

## 8. Aturan retensi dan privasi

- Token reset/verifikasi yang kedaluwarsa dibersihkan secara berkala.
- Audit log disimpan sesuai kebijakan retensi institusi dan tidak memuat secret.
- Event pengunjung menyimpan data minimal, tanpa fingerprinting.
- Soft-delete/anonymization anggota dilakukan hanya setelah kewajiban transaksi dan kebijakan arsip kampus terpenuhi; jangan menghapus loan historis.
- Backup terenkripsi dan akses database dibatasi ke service account aplikasi.

## 9. Catatan migrasi Prisma 7

- Kunci `prisma@7` dan `@prisma/client@7`; gunakan `prisma.config.ts` sesuai konfigurasi Prisma 7.
- Untuk koneksi MySQL pada Prisma 7, ikuti dokumentasi adapter yang sesuai dan pin driver yang kompatibel (baseline: `@prisma/adapter-mariadb` + driver `mariadb`). Uji transaksi, row locking, dan concurrency pada versi driver yang dipilih.
- Jangan mengadopsi Prisma ORM 8/MySQL Early Access untuk produksi sebelum status dukungannya dan migrasi proyek diverifikasi.
- Jalankan migration di CI/staging sebelum production; jangan menggunakan `db push` sebagai prosedur deployment production.
