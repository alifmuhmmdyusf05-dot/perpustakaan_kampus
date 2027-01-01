# TASK CLIENT — Sistem Informasi Perpustakaan Kampus

> Paket task implementasi frontend React + TypeScript. Dokumen ini dirancang agar developer atau AI coding agent dapat mengerjakan client tanpa perlu membuka ulang PRD, Project Structure, API Spec, dan Database Spec.

## 1. Cara memakai paket

1. Baca `00_PRODUCT_SCOPE_AND_EXECUTION.md` terlebih dahulu.
2. Baca `DESIGN_DIRECTION.md` dan `DESIGN_SYSTEM.md` sebelum membuat komponen atau halaman. Keduanya adalah acuan visual lintas module.
3. Kerjakan task berdasarkan nomor dan dependency pada setiap dokumen. Nomor menunjukkan urutan yang disarankan, bukan keharusan menggabungkan semua fitur dalam satu PR.
4. Pastikan seluruh API memakai kontrak `/api/v1` yang dijelaskan dalam task terkait. Jangan menambah endpoint atau aturan bisnis baru dari asumsi frontend.
5. Setiap halaman wajib mempunyai state yang relevan: loading, empty, error, success, dan forbidden/unauthenticated.
6. Jalankan quality gate pada `15_TESTING_AND_RELEASE.md` sebelum menyatakan module selesai.

## 2. Isi folder

| Dokumen | Fokus |
|---|---|
| `00_PRODUCT_SCOPE_AND_EXECUTION.md` | Konteks produk, role, route client, urutan pengerjaan, batas MVP. |
| `01_CLIENT_FOUNDATION.md` | Setup React, struktur folder, routing, dependency, konfigurasi. |
| `DESIGN_DIRECTION.md` | Arah desain utama: visual balance, karakter visual, layout asimetris, anti-pattern AI slop. |
| `DESIGN_SYSTEM.md` | Design tokens, typography, spacing, grid, komponen, responsive rules. |
| `02_APP_SHELL_AND_NAVIGATION.md` | Public shell, member shell, admin shell, navigasi responsive. |
| `03_PUBLIC_HOME_AND_CATALOG.md` | Homepage, katalog, pencarian, filter, sorting, pagination. |
| `04_BOOK_DETAIL.md` | Detail buku dan availability. |
| `05_AUTHENTICATION.md` | Registrasi, verifikasi email, login, logout, forgot/reset password, session UX. |
| `06_MEMBER_PROFILE_AND_SECURITY.md` | Profil dan ganti password. |
| `07_MEMBER_LOANS.md` | Ringkasan, riwayat, detail pinjaman anggota. |
| `08_ADMIN_DASHBOARD.md` | KPI, grafik peminjaman fakultas, grafik pengunjung. |
| `09_ADMIN_MEMBERS.md` | Daftar, detail, status anggota, reset password. |
| `10_ADMIN_BOOKS_AND_COPIES.md` | CRUD metadata buku, arsip, eksemplar fisik. |
| `11_ADMIN_CATEGORIES.md` | CRUD dan arsip kategori. |
| `12_ADMIN_LOAN_OPERATIONS.md` | Transaksi hari ini, checkout, return, riwayat, denda, dispensasi, koreksi. |
| `13_API_CLIENT_AND_SERVER_STATE.md` | API client, token, query cache, error mapping, data formatting. |
| `14_FEEDBACK_MOTION_AND_ACCESSIBILITY.md` | Feedback, motion, micro-interaction, aksesibilitas, reduced motion. |
| `15_TESTING_AND_RELEASE.md` | Unit, component, E2E, responsive, accessibility, release gate. |
| `16_OPEN_DECISIONS_AND_CONTRACT_GAPS.md` | Hal yang belum dipastikan sumber dan cara menanganinya tanpa asumsi. |

## 3. Aturan otoritas spesifikasi

- Aturan produk dan bisnis bersumber dari PRD.
- Endpoint, payload, query, response envelope, status HTTP, dan error code bersumber dari API Spec.
- Struktur React dan dependency baseline bersumber dari Project Structure.
- Field/model dan snapshot historis yang perlu ditampilkan bersumber dari Database Spec.
- `DESIGN_DIRECTION.md` dan `DESIGN_SYSTEM.md` memperjelas implementasi visual sesuai arahan UX pada Project Structure dan PRD. Keduanya tidak boleh mengubah aturan bisnis.
- Jika server aktual belum menyediakan response field yang diperlukan, jangan membuat data palsu di UI. Tandai integrasi sebagai blocked/contract gap dan minta penyesuaian API.

## 4. Prinsip yang tidak boleh dilanggar

- Jangan menampilkan tombol atau alur untuk fitur di luar MVP seolah-olah sudah tersedia.
- Jangan menganggap client-side role guard sebagai authorization. Server tetap otoritatif.
- Jangan menyimpan refresh token di `localStorage` atau `sessionStorage`. Refresh cookie adalah HttpOnly; access token hanya di memory aplikasi.
- Jangan hitung atau mengubah nominal denda final di client. Hasil final berasal dari server.
- Jangan membuat dashboard dengan tumpukan kartu KPI identik, tabel tanpa hierarki, atau grid simetris sebagai pola default.
- Jangan menambahkan animasi hanya agar terlihat hidup. Setiap motion harus memberi orientasi, kontinuitas, atau feedback.
- Jangan membuat toast menghalangi aksi, menumpuk berlebihan, atau menghilangkan error penting terlalu cepat.
- Hormati `prefers-reduced-motion`, keyboard, screen reader, dan ukuran layar kecil.

## 5. Catatan versi

Dokumen sumber menyatakan PRD/API berstatus draft untuk validasi stakeholder. Paket ini merupakan task implementasi berdasarkan kontrak yang tersedia, bukan persetujuan untuk menambah keputusan produk. Lihat `16_OPEN_DECISIONS_AND_CONTRACT_GAPS.md` sebelum implementasi bagian yang belum punya detail kontrak.
