# 14 — Audit Log & Idempotency

## Goal

Membuat seluruh perubahan administratif dan transaksi kritis dapat ditelusuri, serta mencegah request checkout/return menghasilkan duplikasi saat terjadi retry jaringan.

## AuditLog schema

- `id VARCHAR(30)` PK
- `actorUserId VARCHAR(30)` FK User nullable untuk aksi system
- `actorType`: `USER` / `SYSTEM`
- `actorRole`: UserRole nullable untuk SYSTEM; wajib ketika actorType USER
- `action VARCHAR(80)` action code stabil
- `entityType VARCHAR(60)` contoh Loan/User/Book
- `entityId VARCHAR(30)` target ID
- `beforeJson JSON?`
- `afterJson JSON?`
- `reason VARCHAR(1000)?`
- `requestId VARCHAR(80)` correlation ID
- `createdAt DATETIME(3)` UTC

Indexes: `(entityType, entityId, createdAt)`, `(actorUserId, createdAt)`, `(action, createdAt)`.
Audit append-only dari aplikasi.

## Tasks

### T14.1 — Audit writer

- Buat reusable `AuditService`/writer agar module tidak mengimplementasikan insert berbeda-beda.
- Simpan actor dari `request.user` atau SYSTEM untuk job.
- Simpan before/after snapshot yang sudah di-redact.
- Reason wajib untuk koreksi/dispensasi dan aksi lain yang ditentukan policy.
- RequestId harus sama dengan request HTTP yang memicu aksi.
- Insert audit dalam transaction yang sama dengan perubahan data untuk checkout, return, status member, arsip buku/kategori, dispensasi, correction, dan perubahan inventaris.
- Jangan menyimpan password, passwordHash, access/refresh token, reset/verification token, secret atau cookie.
- Hindari menyimpan PII berlebih dalam beforeJson/afterJson.

### T14.2 — Stable audit actions

Gunakan set action code konsisten, minimal:
- `MEMBER_STATUS_CHANGED`
- `MEMBER_PASSWORD_RESET_REQUESTED`
- `BOOK_CREATED`, `BOOK_UPDATED`, `BOOK_ARCHIVED`
- `BOOK_COPY_CREATED`, `BOOK_COPY_UPDATED`
- `CATEGORY_CREATED`, `CATEGORY_UPDATED`, `CATEGORY_ARCHIVED`
- `LOAN_CHECKOUT`, `LOAN_RETURN`
- `LOAN_DISPENSATION_APPROVED`, `LOAN_DISPENSATION_REJECTED`
- `LOAN_CORRECTION_LOST_REPLACEMENT_TO_FINE`
- `SYSTEM_OVERDUE_RECONCILIATION` jika job mengubah status

Action naming boleh distandarkan namun tidak boleh berubah-ubah antar module. Audit log bukan event untuk setiap read request.

### T14.3 — Idempotency contract

`Idempotency-Key` didukung pada operasi checkout dan return.
- Client mengirim header `Idempotency-Key`.
- Scope: kombinasi admin ID + endpoint; contoh `checkout:<adminId>` atau `return:<adminId>:<loanId>` yang konsisten.
- TTL response: 24 jam (`IDEMPOTENCY_TTL_HOURS=24`).
- Simpan `key`, `scope`, `requestHash`, `responsePayload JSON`, `expiresAt`, `createdAt`.
- Unique `(scope, key)`.

### T14.4 — Idempotency algorithm

1. Validasi key format/panjang.
2. Buat canonical hash request body + method/path identity yang relevan.
3. Dalam transaction/locking strategy yang aman, lookup `(scope,key)`.
4. Jika ada dan hash sama serta belum expired: replay response payload/status yang tersimpan; jangan menjalankan service lagi.
5. Jika ada dan hash berbeda: `409 CONFLICT`.
6. Jika belum ada: proses domain transaction; simpan result response dan expiry dalam koordinasi transaction yang mencegah duplicate execution.
7. Tangani dua request concurrent dengan key sama agar hanya satu yang melakukan perubahan.
8. Job cleanup menghapus records expired.

Jangan mengklaim idempotency berhasil bila hanya melakukan lookup lalu insert tanpa menangani race condition unique constraint.

### T14.5 — Audit query

PRD meminta admin mengelola transaksi dan seluruh aksi tercatat; API matrix menandai dashboard dan audit sebagai read admin tetapi tidak memberikan endpoint audit read eksplisit. Siapkan repository/query internal; jangan membuat endpoint baru sebelum ada keputusan kontrak API.

## Acceptance criteria

- Setiap admin mutating action menghasilkan audit record.
- Audit before/after ter-redact dan append-only.
- Audit insert atomic dengan domain mutation pada aksi kritis.
- RequestId/actor/action/entity/reason bisa ditelusuri.
- Idempotency same key + same payload replay response.
- Same key + different payload menghasilkan 409.
- Dua request concurrent dengan key/copy sama tidak menggandakan checkout/return.
- Expired idempotency records terhapus job cleanup.
