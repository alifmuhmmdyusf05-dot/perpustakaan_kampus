# 17 — Open Decisions / Specification Gaps

Dokumen ini penting agar implementer tidak mengisi celah spesifikasi dengan aturan buatan sendiri. Item di bawah berasal dari bagian yang belum lengkap atau belum sepenuhnya konsisten dalam empat dokumen sumber.

| ID | Topik | Yang sudah jelas dari sumber | Yang belum diputuskan / tindakan |
|---|---|---|---|
| OD-01 | Zona waktu kampus | APP_TIMEZONE dipakai; timestamp UTC; tanggal operasional DATE. API sample dashboard memakai Asia/Jakarta. | Konfirmasi timezone IANA resmi kampus. Jangan hardcode `Asia/Jakarta` hanya karena sample. |
| OD-02 | Domain email kampus | Registrasi memerlukan verifikasi email kampus. | Domain allowlist resmi belum ditulis. Stakeholder harus memberi daftar domain. |
| OD-03 | Data master faculty/prodi | Master data di-seed dan tidak punya CRUD admin MVP. | File/data resmi fakultas/prodi belum disertakan. Jangan mengarang isi seed. |
| OD-04 | StudyProgram code uniqueness | Database spec menyebut unique global atau unique dalam fakultas; contoh index menyatakan unique code. | **Diputuskan (implementasi awal):** `StudyProgram.code` unique global (`@@unique`), migration `20261231070608_init`. Validasi API harus mengikuti. Ubah ke unique per fakultas hanya bila stakeholder meminta. |
| OD-05 | Token lifetime | Access JWT 15 menit; token verify/reset punya expiry dan disimpan hash. | Durasi expiry verify/reset, refresh session, dan cookie expiry belum ditentukan. Buat config, minta nilai resmi. |
| OD-06 | Refresh token reuse detection | Refresh rotation diwajibkan. | Policy ketika refresh lama dipakai ulang (revoke family, account alert, dll.) tidak detail. Tetapkan security decision. |
| OD-07 | Cookie details | HttpOnly, Secure production, SameSite=Lax. | Cookie name/path/domain/maxAge dan CSRF strategy belum dirinci. Centralize config dan sepakati sebelum production. |
| OD-08 | Member status transitions | Status PENDING/ACTIVE/SUSPENDED/DISABLED. PRD admin dapat aktifkan/tangguhkan. | Allowed transitions endpoint status belum didefinisikan lengkap (mis. DISABLED -> ACTIVE). Buat transition matrix. |
| OD-09 | Admin bootstrap | Admin via seed awal atau undangan admin terautentikasi; mustChangePassword tersedia di DB. | Flow enforce mustChangePassword dan undangan admin belum ada API detail. Jangan membuka register publik admin. |
| OD-10 | Member detail DTO | Detail harus berisi profil + ringkasan loans. | Bentuk detail/summary response belum ada contoh/schema rinci. Tentukan response contract. |
| OD-11 | Admin books/categories queries | Endpoint CRUD didaftarkan. | Query/search/pagination/sort fields untuk admin books/categories belum lengkap. Definisikan allowlist. |
| OD-12 | Public catalog faculty filter | PRD menyebut filter fakultas/koleksi bila relevan; API query publik hanya menetapkan categoryId dan availability. | Jangan tambahkan faculty filter sampai diputuskan dan dimasukkan API contract. |
| OD-13 | `borrowCount` semantics | Public catalog sort menerima `borrowCount`. | Tidak ditentukan apakah lifetime count atau periode tertentu. Baseline implementasi harus dikonfirmasi; rekomendasi teknis total historical count, bukan aturan final. |
| OD-14 | Availability for zero copies | Availability status publik memakai copy AVAILABLE/UNAVAILABLE/ALL. | Apakah buku tanpa copy masuk UNAVAILABLE perlu ditegaskan. |
| OD-15 | Category snapshot on Loan | DB Loan punya singular `bookCategoryIdSnapshot` dan name; Book mendukung banyak category. | **Diputuskan (implementasi awal):** snapshot menyimpan satu kategori utama (kategori pertama yang dipilih saat checkout) pada `bookCategoryIdSnapshot`/`bookCategoryNameSnapshot`; FK ke `Category` dengan `onDelete: Restrict`. Perlu konfirmasi produk bila buku multi-kategori. |
| OD-16 | Dispensation model | API request punya approved, reason, waivedAmount; DB punya requestedAmount, approvedAmount, status enum APPROVED/REJECTED; PRD menyebut WAIVED. | **Diputuskan (implementasi awal):** `Dispensation` append-only (Loan 1:N), setiap keputusan disimpan sebagai record; `approvedAmount` = 0 untuk REJECTED; effective `damageFineAmount = max(0, damageFineBeforeDispensation - totalApprovedAmount)`. Perlu konfirmasi produk untuk pengajuan terpisah. |
| OD-17 | LOST replacement persistence | Replacement harus selesai dalam 30 hari; lewat jatuh tempo admin mengonversi ke fine via correction + reason + audit. | DB belum mempunyai replacementDueDate/completedAt/evidence/book replacement fields. Definisikan schema dan endpoint/flow completion. Jangan auto-convert tanpa admin. |
| OD-18 | Correction API contract | Route POST correction disebut; digunakan untuk admin correction dan lost replacement -> fine. | **Diputuskan (implementasi awal):** body `{ type: "LOST_REPLACEMENT_TO_FINE", reason }` saja (strict, tanpa field nominal); permission khusus = allowlist env `CORRECTION_ADMIN_IDS` (deny-by-default, 403 di luar allowlist). Konversi hanya setelah > 30 hari kalender sejak `returnedLocalDate`. Body/response final & daftar correction type lain menunggu stakeholder. |
| OD-19 | Dispensation semantics | Admin yang return boleh menjadi approver; fine late tidak boleh dihapus. | Apakah waivedAmount adalah nominal yang diminta atau disetujui, partial waiver, multiple approval records, dan response schema final perlu ditentukan. |
| OD-20 | Copy transition policy | Return mapping disebut; copy update admin endpoint ada. | Rules perubahan manual dari REPAIR/LOST/ARCHIVED ke AVAILABLE dan archive saat copy masih borrowed belum lengkap. Buat transition matrix. |
| OD-21 | `/admin/loans/today` definition | Endpoint disebut transaksi hari ini. | Apakah daftar checkout hari ini saja atau transaksi aktif pada hari ini, perlu dipastikan. |
| OD-22 | Loan history category search | Search kategori diminta; API menerima category name/id. | Satu loan snapshot saat ini menyimpan satu category sedangkan Book M:N. Ikuti OD-15. |
| OD-23 | Null faculty loans in dashboard | Group by borrower faculty snapshot at checkout. | **Diputuskan (implementasi awal):** borrower tanpa `facultyIdSnapshot` dikeluarkan dari `series[]` (tidak ada series "unknown"); total per bucket bisa lebih kecil dari total loan. Series "unknown" hanya ditambah bila stakeholder meminta. |
| OD-24 | Faculty with zero loans | Buckets kosong harus count 0. | **Diputuskan (implementasi awal):** semua fakultas aktif (`Faculty.isActive=true`) selalu muncul dengan seluruh bucket count 0, ditambah fakultas historis/nonaktif yang punya loan pada rentang (memakai `facultyNameSnapshot`). Series diurutkan `facultyName asc`, lalu `facultyId asc`. |
| OD-25 | Visitor path mapping | Body menerima path dan storage memakai pathGroup. | **Diputuskan (implementasi awal):** allowlist path → `HOME` (`/`), `CATALOG` (`/katalog`), `DETAIL` (`/buku/:id`), `AUTH` (`/login`, `/registrasi`), selain itu `OTHER`. Query string, fragment, dan origin absolut dibuang sebelum mapping; URL mentah tidak pernah disimpan. |
| OD-26 | Rate limit values | Login/register/reset/public analytics harus rate-limited. | **Diputuskan (implementasi awal):** `POST /analytics/visits` memakai bucket `analyticsVisit` = `RATE_LIMIT_PUBLIC_MAX` per `RATE_LIMIT_WINDOW_SECONDS` (default 120/60s, in-memory store). Nilai final menunggu threat/traffic review; pindah ke Redis store bila multi-instance. |
| OD-27 | Job cadence | Overdue reconciliation dan cleanup jobs diperlukan. | **Diputuskan (implementasi awal):** worker terpisah `pnpm worker` (`src/worker.ts`, bootstrap eksplisit, tidak di-import app.ts) menjalankan overdue reconciliation, auth token cleanup, idempotency cleanup (batch 500), dan visitor retention (cutoff bulan kalender `today - VISITOR_RETENTION_MONTHS`, hari di-clamp). Interval `JOB_INTERVAL_MINUTES` default 15 menit, `JOB_MAX_ATTEMPTS` 3, `JOB_ENABLED` default false; lock in-process cegah overlap di satu proses. Multi-instance butuh lock DB/worker tunggal (belum ditetapkan). Script one-shot `pnpm job:visitor-retention` / `pnpm job:idempotency-cleanup` tetap tersedia untuk cron eksternal. |
| OD-28 | Fine debt payment | Denda dicatat sebagai tagihan. | MVP tidak memiliki payment status, settlement, atau bukti pembayaran. Jangan buat modul pelunasan. |
| OD-29 | Soft delete/anonymization | User `deletedAt` opsional; anonymization hanya sesuai kewajiban transaksi/kebijakan kampus. | Retention and deletion policy kampus belum disediakan. Jangan hapus historical Loan. |
| OD-30 | Audit read endpoint | Audit wajib dicatat; matrix menyebut admin read dashboard/audit. | **Diputuskan (implementasi awal):** tidak ada endpoint read (kontrak API belum ada); tersedia `AuditStore` internal (`src/common/audit/audit.repository.ts`) dengan filter action/entityType/entityId/actorUserId/from-to + pagination, siap dibungkus endpoint setelah kontrak ditetapkan. |
| OD-31 | User profile allowed fields | PATCH `/me` mengizinkan phone, avatarUrl (future upload), dan display preferences. | Preferensi belum memiliki model DB/schema detail; jangan menambahkan kolom tanpa keputusan. |
| OD-33 | Suspend/disable vs refresh session | Suspend/disable berdampak ke sesi refresh akun. | **Diputuskan (implementasi awal):** perubahan status ke SUSPENDED/DISABLED mencabut seluruh RefreshSession milik akun (revokedAt diisi); access token yang masih berlaku tetap ditolak oleh `requireActiveAccount` karena status dimuat ulang dari DB tiap request. Perlu konfirmasi apakah PENDING juga harus mencabut sesi (dianggap belum punya sesi). |
| OD-32 | Faculty filter for public books | PRD menyebut faculty/koleksi bila relevan. | API belum memodelkan relation book-faculty/koleksi. Tidak ada schema tersebut di Database Spec. Perlu keputusan sebelum implement. |

## Decision workflow

Untuk setiap OD:
1. Minta keputusan stakeholder/owner produk.
2. Catat keputusan, tanggal, dan dampak ke API/schema/test.
3. Update file task module dan kontrak API/database terkait.
4. Tambahkan migration bila bentuk database berubah.
5. Jangan mengubah perilaku yang sudah berjalan di produksi tanpa migration plan.

## Rule for AI agents

Bila task yang sedang dikerjakan menyentuh OD yang belum resolved, agent boleh menyelesaikan bagian independen yang sudah jelas, tetapi **tidak boleh mengarang keputusan**. Agent harus menulis pertanyaan singkat atau menambahkan blocker ke PR/issue, bukan memilih sendiri business rule.
