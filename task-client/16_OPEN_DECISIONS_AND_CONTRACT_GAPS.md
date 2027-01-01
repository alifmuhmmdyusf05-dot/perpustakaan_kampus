# 16 — Open Decisions & Contract Gaps

> Jangan isi kekosongan berikut dengan tebakan. Ini daftar hal yang perlu konfirmasi API/backend/stakeholder sebelum frontend mengunci behavior.

## 1. Response schema yang belum dicontohkan rinci

API Spec mencantumkan endpoint anggota admin, admin buku, kategori, daftar/detail loan, tetapi tidak selalu menyertakan JSON response lengkap untuk setiap endpoint.

**Instruksi:** frontend boleh membangun layout dari field yang secara eksplisit disebut PRD/Database Spec, tetapi implementasi final harus memakai DTO response backend. Jangan membuat fixture palsu sebagai production contract. Bila field minimum UI tidak tersedia, buat contract issue.

## 2. Checkout candidate lookup

Checkout membutuhkan memilih anggota (`userId`) dan eksemplar (`copyId`). API mencantumkan `/admin/members` dan copy listing, tetapi belum menjelaskan secara rinci endpoint/search contract khusus untuk picker checkout.

**Instruksi:** gunakan `/admin/members` hanya jika API aktual mendukung pencarian dan hasil ringkas yang memadai. Jika tidak, minta endpoint/query schema khusus. Jangan menebak endpoint baru.

## 3. Correction payload

`POST /admin/loans/:loanId/correction` ada dalam daftar endpoint; detail lengkap payload dan response belum ditetapkan pada materi yang terlihat. Use case yang dinyatakan: konversi LOST + REPLACEMENT menjadi FINE setelah batas 30 hari dengan alasan dan audit.

**Instruksi:** jangan membuat free-form correction form atau mengirim field buatan. Bangun setelah request/response schema backend disepakati.

## 4. Email verification token transport

Endpoint `POST /auth/verify-email` ada, tetapi format request token dan masa berlaku token perlu mengikuti schema backend; jangan menebak bentuk query/path atau expiry duration.

**Instruksi:** route client dapat menyiapkan halaman `/verifikasi-email`, namun integrasi token final harus mengikuti kontrak aktual.

## 5. Resend verification

Belum ada endpoint resend verification pada daftar API.

**Instruksi:** jangan menampilkan tombol “Kirim ulang email” aktif sampai endpoint tersedia. Boleh tampilkan petunjuk menghubungi admin bila sesuai copy produk yang disetujui.

## 6. Homepage featured/recent collection

PRD menyebut buku terbaru/unggulan “bila data tersedia”; API publik hanya memastikan `GET /public/books` dengan sorting yang didukung.

**Instruksi:** tampilkan konten tersebut hanya jika dapat dibentuk dari response/parameter yang tersedia. Jangan mengarang ranking atau featured flag.

## 7. Book list admin filters and response

API Spec mencantumkan daftar endpoint admin buku tetapi tidak merinci seluruh query filter/sort/response dalam bagian yang tersedia.

**Instruksi:** ikuti OpenAPI/DTO server aktual; jika belum ada, minta kontrak. Jangan menggunakan arbitrary field untuk sort.

## 8. Admin audit log UI

Audit log ada di backend/database requirements, tetapi API list audit log tidak dicantumkan pada contract endpoint yang tersedia.

**Instruksi:** audit log harus tetap ditulis oleh backend. Jangan membuat halaman audit log frontend yang tidak punya endpoint. Dapat ditambahkan pada fase berikutnya setelah endpoint dan izin dibakukan.

## 9. Visitor analytics identifier lifetime

API meminta `visitorSessionId` UUID dan server melakukan deduplikasi per tanggal. Retensi event 13 bulan. Rincian masa hidup session identifier browser belum eksplisit.

**Instruksi:** implementasi default yang konservatif adalah first-party session-scoped random identifier; hindari fingerprinting dan pengumpulan data personal. Konfirmasi bila institusi menetapkan consent/retention khusus.

## 10. Theme preferences and avatar upload

PATCH `/me` mengizinkan phone, avatarUrl bila upload avatar kelak tersedia, dan preferensi tampilan. Detail upload provider dan field preference belum dirinci.

**Instruksi:** MVP fokus nomor HP. Jangan membangun upload avatar atau persist theme preference ke backend tanpa kontrak.

## 11. Copy return state transitions

API menjelaskan allowed `copyNextStatus` untuk return non-LOST, tetapi pilihan final perlu mengikuti allowlist backend. Sumber menyatakan kondisi GOOD/LIGHT_1/LIGHT_2 kembali AVAILABLE kecuali pemeriksaan; kondisi lebih berat default REPAIR.

**Instruksi:** gunakan schema/response server dan aturan PRD; jangan mengizinkan status arbitrary.

## 12. General rule

Jika UI memerlukan data yang tidak disediakan:
1. Jangan hardcode data seolah data riil.
2. Jangan menurunkan atau mengarang status dari asumsi.
3. Tandai feature sebagai blocked by API contract.
4. Ajukan satu contract change yang eksplisit ke backend.
5. Setelah kontrak disetujui, update typed API client dan task page terkait.
