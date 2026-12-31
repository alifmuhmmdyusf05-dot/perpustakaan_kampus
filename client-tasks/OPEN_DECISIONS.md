# Open Decisions — Client/API Alignment (DIPUTUSKAN 30 Desember 2026)

Semua keputusan di bawah final untuk MVP. Detail lengkap ada di `server-tasks/OPEN_DECISIONS.md`.

1. **Identitas anggota dosen:** registrasi dosen meminta `employeeNumber` (NIDN/NIP sesuai kampus), opsional; tidak ada field kepegawaian lain di MVP.
2. **Approval registrasi:** tidak ada approval admin. Registrasi menghasilkan `PENDING`; verifikasi email kampus mengubah ke `ACTIVE` otomatis. Client menampilkan state `PENDING` menunggu verifikasi, bukan menunggu admin.
3. **Daftar fakultas/prodi:** endpoint `GET /public/faculties` dan `GET /public/study-programs?facultyId=`; prodi selalu bergantung fakultas. Master dari file resmi kampus, tanpa CRUD admin.
4. **Kategori multi-select di katalog:** MVP hanya satu `categoryId`. UI tidak menyediakan multi-select.
5. **Upload cover:** hanya `coverUrl` di MVP; tidak ada upload file.
6. **Preview denda pengembalian:** tidak ada endpoint quote terpisah. Client boleh menampilkan estimasi berlabel "estimasi"; angka final dari response return.
7. **Dispensasi:** admin yang memeriksa return boleh menjadi approver. Tidak wajib admin lain. UI tidak memblokir admin pemeriksa.
8. **Dosen dan denda kerusakan:** dosen bebas denda keterlambatan saja; denda kerusakan tetap berlaku untuk dosen.
9. **Pembayaran denda:** client hanya menampilkan denda tercatat. Tidak ada status lunas/belum lunas, bukti bayar, atau payment gateway di MVP.
10. **Visitor tracking:** client menyimpan `visitorSessionId` first-party (UUID) di client sesuai kontrak `POST /analytics/visits`; tanpa fingerprint/PII. Server menyimpan HMAC + tanggal lokal, retensi 13 bulan.
11. **Brand asset dan font:** gunakan fallback netral sesuai `DESIGN.md` bila kampus tidak menyediakan logo/foto/font berlisensi.
12. **Timezone kampus:** `Asia/Jakarta` (WIB). Client memformat timestamp sesuai `APP_TIMEZONE`/`timezone` dari response server.
