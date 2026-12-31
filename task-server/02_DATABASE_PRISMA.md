# 02 — Database & Prisma Schema

## Goal

Membangun schema database relational yang merepresentasikan anggota, koleksi, eksemplar, transaksi, token, event analytics dan audit, menggunakan Prisma ORM 7 + MySQL 8.0/8.4 InnoDB.

## Global database conventions

- Charset `utf8mb4`; storage engine InnoDB.
- ID string CUID/UUID, baseline VARCHAR(30).
- Nominal menggunakan `DECIMAL`, bukan Float.
- Timestamp disimpan UTC (`DATETIME(3)`/`TIMESTAMP(3)` sesuai konfigurasi).
- Tanggal operasional kampus disimpan `DATE`, khususnya `borrowedLocalDate`, `dueDate`, `returnedLocalDate`, `VisitEvent.localDate`.
- Prisma ORM dan client dikunci `7.x`; gunakan `prisma.config.ts`.
- Baseline driver Prisma 7 MySQL: `@prisma/adapter-mariadb` + `mariadb`; uji transaksi dan row locking sesungguhnya.

## Tasks

### T02.1 — Prisma models and enums

Implementasikan model berikut beserta relasinya:

| Model | Tujuan | Field penting |
|---|---|---|
| `Faculty` | Master fakultas | `id`, unique `code`, `name`, `isActive`, timestamps |
| `StudyProgram` | Master program studi | `id`, FK `facultyId`, `code`, `name`, `degreeLevel?`, `isActive` |
| `User` | Identitas dan akun | `id`, `fullName`, unique normalized `email`, `passwordHash`, `phone?`, role/status, FK fakultas/prodi opsional, `cohortYear?`, unique nullable `studentNumber?`, unique nullable `employeeNumber?`, `mustChangePassword`, `emailVerifiedAt?`, `lastLoginAt?`, timestamps, optional `deletedAt` |
| `Book` | Metadata judul | `id`, `title`, `authors` JSON array, `isbn?` unique setelah normalisasi, `publisher?`, `publishedYear?`, `description?`, `coverUrl?`, `price DECIMAL(12,2)`, `isActive`, `archivedAt?`, timestamps |
| `Category` | Kategori | `id`, `name`, unique `slug`, `description?`, `isActive`, timestamps |
| `BookCategory` | Join M:N | composite PK `bookId + categoryId`, FK ke Book/Category, `createdAt` |
| `BookCopy` | Eksemplar fisik | `id`, FK `bookId`, unique `inventoryCode`, `status`, `conditionNote?`, `acquiredAt?`, `archivedAt?`, timestamps |
| `Loan` | Satu transaksi satu copy | ID/transaksi, copy FK, snapshot buku/kategori/inventory/harga, borrower FK dan snapshot identitas/role/fakultas/prodi/angkatan, checkout admin dan snapshot, return admin dan snapshot, timestamp UTC + local dates, dueDate, status, kondisi, lost resolution, late/damage/total fine, dispensation status, timestamps |
| `Dispensation` | Keputusan dispensasi | `id`, FK loan, status approved/rejected, reason, requested/approved amount, approving admin, created/decided times |
| `RefreshSession` | Refresh session | `id`, FK user, unique `tokenHash`, expiry/revocation, rotatedFrom, optional userAgentHash, created/lastUsed, indexes |
| `PasswordResetToken` | Token reset | `id`, FK user, unique tokenHash, expiry, usedAt, createdAt |
| `EmailVerificationToken` | Token verify | struktur sama dengan reset token |
| `VisitEvent` | Pengunjung | `id`, `visitorSessionHash CHAR(64)`, `localDate DATE`, `pathGroup`, `createdAt UTC` |
| `AuditLog` | Jejak aksi | actor user nullable, actorType USER/SYSTEM, actorRole nullable sesuai actor type, action/entityType/entityId, beforeJson/afterJson redacted, reason, requestId, createdAt |
| `IdempotencyKey` | Retry protection | `id`, `key`, `scope`, `requestHash`, `responsePayload JSON`, `expiresAt`, `createdAt` |

Field-level details:

**Faculty**
- `code VARCHAR(30)` unique; `name VARCHAR(160)` required; active default true.
- Index `isActive`.

**StudyProgram**
- FK `facultyId` not null; `code VARCHAR(30)`; `name VARCHAR(160)`; optional degree `D3/D4/S1/S2/S3`; active default true.
- Index `(facultyId, isActive)`.
- Uniqueness code: database document membuka opsi globally unique atau unique dalam fakultas; migration harus mengikuti keputusan yang dicatat di `17_OPEN_DECISIONS.md`.

**User**
- `email VARCHAR(190)` lowercase-normalized dan unique.
- `passwordHash VARCHAR(255)` hanya Argon2id hash.
- `phone VARCHAR(24)` nullable; normalized E.164 bila memungkinkan.
- `role`: `MAHASISWA | DOSEN | ADMIN`.
- `accountStatus`: `PENDING | ACTIVE | SUSPENDED | DISABLED`, default registration `PENDING`.
- `facultyId` nullable (admin bisa tidak terikat fakultas); `studyProgramId` nullable; `cohortYear SMALLINT` nullable; `studentNumber VARCHAR(40)` nullable unique; `employeeNumber VARCHAR(40)` nullable unique.
- Mahasiswa aktif wajib punya `studyProgramId` dan `cohortYear`; dosen tidak memerlukan angkatan; Admin tidak dibuat dari register publik.
- `mustChangePassword` default false; true untuk admin bootstrap seed sampai ganti password.
- Index `(role, accountStatus)`, `(facultyId, role, accountStatus)`, `(studyProgramId, cohortYear)`, `fullName`.

**Book**
- `title VARCHAR(255)` wajib; `authors JSON` array; ISBN nullable unique setelah normalisasi; `publisher VARCHAR(160)`, `publishedYear SMALLINT`, `description TEXT`, `coverUrl VARCHAR(500)`, nullable sesuai spec.
- `price DECIMAL(12,2) NOT NULL DEFAULT 0`; aktif default true; `archivedAt` nullable.
- Index `(isActive, title)`, ISBN unique; pertimbangkan FULLTEXT title/description jika performa data memerlukannya.

**Category**
- `name VARCHAR(100)` required; `slug VARCHAR(120)` unique; `description VARCHAR(500)` nullable; `isActive` default true.

**BookCategory**
- PK composite `(bookId, categoryId)`; index `(categoryId, bookId)`.

**BookCopy**
- `inventoryCode VARCHAR(64)` unique; status enum; `conditionNote VARCHAR(500)` nullable; `acquiredAt DATE` nullable; archivedAt nullable.
- Index `(bookId, status)`.

**Loan**
- `transactionCode VARCHAR(40)` unique, tidak mudah ditebak.
- Snapshot: `bookIdSnapshot`, `bookTitleSnapshot`, `bookCategoryIdSnapshot`, `bookCategoryNameSnapshot`, `inventoryCodeSnapshot`, `bookPriceAtCheckout DECIMAL(12,2)`, `borrowerNameSnapshot`, `borrowerRoleSnapshot`, faculty/prodi IDs + names, cohort year, borrowedByAdmin ID + name, returnedByAdmin ID + name.
- `borrowedAt DATETIME(3)`, `borrowedLocalDate DATE`, `dueDate DATE?`, `returnedAt DATETIME(3)?`, `returnedLocalDate DATE?`.
- `status` enum; `returnCondition?`; `conditionNotes?`; `lostResolution?`.
- `lateDays INT UNSIGNED DEFAULT 0`; `lateFineAmount DECIMAL(12,2) DEFAULT 0`; `damageRate DECIMAL(5,4) DEFAULT 0`; `damageFineBeforeDispensation DECIMAL(12,2) DEFAULT 0`; `damageFineAmount DECIMAL(12,2)` effective; `totalFineAmount DECIMAL(12,2)`; `dispensationStatus?`.
- Index `(borrowerId, borrowedAt)`, `(status, dueDate)`, `(borrowedLocalDate, status)`, `(facultyIdSnapshot, borrowedLocalDate)`, `(borrowedByAdminId, borrowedAt)`, `(bookIdSnapshot, borrowedAt)`, `(cohortYearSnapshot, borrowedLocalDate)`.

**Dispensation**
- `reason VARCHAR(1000)` wajib; nominal `DECIMAL(12,2)`; relation Loan; approving admin.
- DB spec membolehkan satu keputusan aktif atau append-only beberapa keputusan historis. Pilihan final wajib didokumentasikan. Jika append-only: simpan riwayat semua keputusan dan hitung total approved amount secara akurat.

**VisitEvent**
- Unique `(visitorSessionHash, localDate)` untuk satu unique visitor per hari.
- Retensi data event 13 bulan; tidak ada agregat historis jangka panjang di MVP.

**AuditLog**
- `actorType` USER/SYSTEM; actorRole wajib untuk USER, nullable untuk SYSTEM.
- JSON before/after harus redact secret, password hash, token, dan data sensitif yang tidak perlu.
- Append-only melalui application service.
- Index `(entityType, entityId, createdAt)`, `(actorUserId, createdAt)`, `(action, createdAt)`.

**IdempotencyKey**
- Unique `(scope, key)`; index `expiresAt`.
- Scope kombinasi admin ID + endpoint, misalnya checkout/return.
- TTL 24 jam.

### T02.2 — Enum Prisma

Implementasikan nilai tepat berikut:
- `UserRole`: `MAHASISWA`, `DOSEN`, `ADMIN`
- `AccountStatus`: `PENDING`, `ACTIVE`, `SUSPENDED`, `DISABLED`
- `LoanStatus`: `BORROWED`, `OVERDUE`, `RETURNED`
- `CopyStatus`: `AVAILABLE`, `BORROWED`, `REPAIR`, `LOST`, `ARCHIVED`
- `ReturnCondition`: `GOOD`, `LIGHT_1`, `LIGHT_2`, `LIGHT_3`, `MODERATE_1`, `MODERATE_2`, `SEVERE`, `LOST`
- `LostResolution`: `FINE`, `REPLACEMENT`
- `DispensationStatus`: `APPROVED`, `REJECTED`

Audit actorType menggunakan nilai `USER`/`SYSTEM`; implementasikan enum eksplisit bila sesuai style schema.

### T02.3 — Relationships and invariants

- Faculty 1:N StudyProgram dan User.
- StudyProgram 1:N User.
- Book M:N Category melalui BookCategory.
- Book 1:N BookCopy.
- User 1:N Loan sebagai borrower; admin User 1:N Loan sebagai checkout/return actor.
- BookCopy 1:N Loan sepanjang sejarah, tetapi maksimal satu Loan aktif (`BORROWED` atau `OVERDUE`).
- Loan 1:N Dispensation dimungkinkan jika menyimpan history; hanya satu keputusan final aktif.
- User 1:N RefreshSession, PasswordResetToken, EmailVerificationToken, AuditLog.
- Tidak menghapus permanen Book/Category yang telah dipakai dalam histori.
- Satu Loan wajib mengacu pada satu BookCopy.

**Critical invariant:** MySQL standar tidak menyediakan partial unique index untuk kondisi status aktif. Wajib implement row lock pada BookCopy + cek status + cek loan aktif dalam transaction. Boleh pertimbangkan tabel `ActiveLoan` dengan `bookCopyId` unique bila kebutuhan concurrency memerlukannya, tetapi perubahan ini harus terkontrol dan terdokumentasi.

### T02.4 — Indexes and query readiness

Pastikan indeks katalog, member, dan history sesuai daftar di atas. Search multi-field perlu diuji menggunakan `EXPLAIN` dengan dataset realistis. Jika skala membutuhkan FULLTEXT/denormalized search, evaluasi dulu; jangan menambahkan banyak `contains` tanpa index.

### T02.5 — Prisma 7 config + connection

- Tambahkan `prisma.config.ts` sesuai Prisma 7.
- Pin `prisma@7` dan `@prisma/client@7`.
- Pakai adapter MariaDB yang kompatibel dan driver `mariadb` sesuai baseline.
- Pastikan koneksi hanya diinisialisasi melalui infrastructure database.
- Pastikan `app.ts` dapat dites tanpa menginisialisasi scheduler.

### T02.6 — Migration and seed

- Buat migration awal schema.
- Seed master data `Faculty` dan `StudyProgram` dari data resmi kampus yang disediakan stakeholder. Jangan mengarang daftar fakultas/prodi.
- Seed awal admin melalui secret/credential environment atau proses bootstrap yang aman; bukan hardcoded password. Tandai `mustChangePassword=true` sampai admin mengganti password.
- Seed kategori/buku hanya jika disediakan dataset resmi; jangan masukkan data contoh palsu ke production.
- Seed idempotent: dapat dijalankan ulang tanpa duplikasi.
- Migration production menggunakan `prisma migrate deploy`; jangan menggunakan `db push` sebagai prosedur deployment.

## Transaction recipes (server services harus mematuhi)

### Checkout transaction
1. Mulai database transaction.
2. Lock BookCopy row (row lock `SELECT ... FOR UPDATE` menggunakan cara aman yang kompatibel dengan Prisma adapter).
3. Pastikan copy status `AVAILABLE` dan tidak ada Loan aktif.
4. Pastikan borrower ACTIVE dan role MAHASISWA/DOSEN.
5. Snapshot borrower, buku, kategori, inventory, harga, admin, faculty/prodi/cohort.
6. Hitung `dueDate`: mahasiswa `borrowedLocalDate + 14 calendar days`; dosen `null`.
7. Buat Loan dan ubah BookCopy menjadi BORROWED.
8. Tulis AuditLog dalam transaction yang sama.
9. Commit.

### Return transaction
1. Lock Loan dan BookCopy.
2. Pastikan loan belum RETURNED.
3. Ambil local return date dari APP_TIMEZONE; hitung late days dan late fine hanya untuk mahasiswa.
4. Validasi return condition dan lost resolution.
5. Hitung damage rate/fine dari `bookPriceAtCheckout`, bukan harga katalog terkini.
6. Update Loan + BookCopy + AuditLog atomik.
7. Commit.

### Dispensation transaction
1. Lock Loan.
2. Pastikan Loan RETURNED dan denda kerusakan positif.
3. Pastikan nominal waiver tidak melebihi denda kerusakan tersisa/sebelum dispensasi sesuai kebijakan keputusan final.
4. Insert Dispensation dan AuditLog.
5. Recalculate effective `damageFineAmount = max(0, damageFineBeforeDispensation - totalApprovedAmount)` dan `totalFineAmount = lateFineAmount + damageFineAmount`.
6. Jangan mengubah `lateFineAmount`.
7. Commit.

## Acceptance criteria

- Semua model dan enum tersedia di Prisma schema serta ter-migrate ke MySQL.
- Unique constraints dan indexes terpasang.
- Seed master data dan bootstrap admin aman/idempotent.
- Decimal tidak menggunakan Float.
- Tanggal operasional bertipe DATE dan tidak bergeser akibat timezone.
- Test membuktikan transaksi checkout concurrent pada copy yang sama hanya satu berhasil.
- Test memastikan histori Loan stabil meskipun data master/anggota/buku kemudian berubah.
- Open decision terkait StudyProgram code, Loan category snapshot dan Dispensation history tercatat.
