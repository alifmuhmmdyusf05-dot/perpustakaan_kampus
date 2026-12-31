# 15 — Infrastructure: Database, Email & Scheduled Jobs

## Goal

Menyediakan adapter infrastructure untuk MySQL/Prisma, SMTP, dan pekerjaan terjadwal. Business rule tetap milik module service.

## Tasks

### T15.1 — Database infrastructure

- Sediakan Prisma client singleton/factory yang dapat diinjeksi pada test.
- Gunakan Prisma ORM 7 + `@prisma/adapter-mariadb` + `mariadb` baseline.
- Sediakan transaction helper dengan timeout/isolation sesuai concurrency testing.
- Sediakan cara aman mengeksekusi row lock (`SELECT ... FOR UPDATE`) yang kompatibel dengan adapter terpilih.
- Uji secara nyata pada MySQL 8.0/8.4 InnoDB; jangan menganggap SQLite test setara untuk locking.
- Pastikan graceful shutdown menutup koneksi DB.

### T15.2 — Email adapter

SMTP melalui `nodemailer`.
Email MVP hanya:
- Email verifikasi pendaftaran.
- Email reset password dari forgot-password dan inisiasi admin.

Persyaratan:
- Template email berisi link/token one-time yang aman.
- Base URL aplikasi client dikonfigurasi; jangan hardcode host production.
- Token plain hanya ada di URL email yang dikirim; token hash yang tersimpan di DB.
- Jangan log token atau query parameter token.
- Failure SMTP ditangani dengan error/retry policy yang tidak mengaktifkan akun tanpa verifikasi.
- Jangan implementasi WhatsApp/SMS/payment gateway.

### T15.3 — Overdue reconciliation job

- Job terjadwal memperbarui Loan `BORROWED -> OVERDUE` untuk borrower role `MAHASISWA` bila localDate sekarang > dueDate.
- Jangan menyentuh DOSEN, RETURNED, atau loan yang dueDate null.
- Gunakan APP_TIMEZONE untuk tanggal lokal.
- Perubahan status ditulis sebagai AuditLog `actorType=SYSTEM` jika job mengubah record.
- Job idempotent dan aman berjalan lebih dari sekali.
- Loan queries juga mengevaluasi status efektif, sehingga akurasi tidak hanya tergantung jadwal.
- Frekuensi job tidak ditentukan sumber; buat configurable dan catat default operasional setelah disepakati.

### T15.4 — Expired token cleanup

- Hapus/expire token password reset dan email verification yang sudah expired/used sesuai retention policy.
- Jangan menghapus token yang masih valid.
- Job aman diulang.
- Retention durasi token sendiri belum ditentukan; cleanup hanya mengandalkan expiry di records.

### T15.5 — Idempotency cleanup

- Hapus `IdempotencyKey` saat `expiresAt` lewat.
- TTL tetap 24 jam.
- Cleanup batch supaya tidak mengunci tabel terlalu lama.

### T15.6 — Visitor retention job

- Hapus VisitEvent yang `localDate` lebih tua dari 13 bulan berdasarkan retention rule.
- Jangan membuat aggregate permanen di luar MVP.
- Pastikan timezone/DATE tidak salah dihitung oleh UTC conversion.

### T15.7 — LOST replacement expiry handling

Persyaratan produk: penggantian buku hilang harus selesai dalam 30 hari kalender sejak return; setelah lewat admin mengonversi ke FINE melalui correction dengan reason dan audit.

Schema saat ini tidak mempunyai `replacementDueDate` / `replacementCompletedAt` / replacement item record dan endpoint correction detail belum ditentukan. Jangan membuat job yang otomatis mengenakan fine. Setelah stakeholder menyepakati field/flow, job paling jauh dapat menandai/list replacement yang lewat tenggat untuk tindakan admin; konversi fine tetap melalui koreksi admin beralasan sebagaimana PRD/API.

### T15.8 — Job runtime

- Scheduler tidak boleh berjalan saat test import `app.ts`.
- Pisahkan worker process atau bootstrap eksplisit pada `server.ts`.
- Job mempunyai logging terstruktur, request/correlation ID sistem, retry policy, dan audit event untuk mutasi.
- Cegah double-run lintas instance bila produksi multi-instance (distributed lock atau worker tunggal); infrastruktur aktual perlu diputuskan.

## Acceptance criteria

- Prisma adapter dan transaction/row lock teruji pada MySQL.
- SMTP email verification/reset dapat diuji dengan mail test sink.
- Job overdue tidak memproses dosen/returned dan menggunakan timezone kampus.
- Token/idempotency/visitor retention jobs bekerja idempotently.
- Job tidak dijalankan dari app import saat test.
- LOST replacement tidak auto-convert tanpa aksi admin.
