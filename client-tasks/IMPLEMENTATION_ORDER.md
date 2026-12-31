# Implementation Order — Client

Urutan ini mempertimbangkan dependency teknis dan dependency pengalaman pengguna. `DONE` berarti kriteria task terpenuhi, bukan sekadar file sudah dibuat.

| Urutan | Modul | Dependensi | Alasan |
|---:|---|---|---|
| 1 | `00-client-foundation` | — | Build dan TypeScript harus siap lebih dulu. |
| 2 | `01-design-system` | 00 | Semua halaman memakai token dan primitive yang sama. |
| 3 | `02-app-shell-routing` | 00, 01 | Route dan layout menjadi kerangka fitur. |
| 4 | `03-api-client-server-state` | 00, 01 | Semua fitur memanggil API melalui satu jalur. |
| 5 | `04-auth-registration-login` | 01–03 + server auth | Identitas dan session dibutuhkan fitur privat. |
| 6 | `05-member-profile-account` | 01–04 | Fitur akun anggota. |
| 7 | `06-public-home-catalog` | 01–03 | Katalog adalah alur publik inti. |
| 8 | `07-book-detail` | 01–03, 06 | Detail bergantung pada katalog dan Book DTO. |
| 9 | `08-member-loans-history` | 01–05 | Riwayat personal memerlukan auth. |
| 10 | `09-admin-shell` | 01–04 | Layout admin sebelum subfitur admin. |
| 11 | `10-admin-dashboard-analytics` | 01–04, 09 | KPI dan chart memakai endpoint agregasi. |
| 12 | `11-admin-member-management` | 01–04, 09 | Kelola anggota. |
| 13 | `12-admin-books-categories-inventory` | 01–04, 09 | Kelola katalog, kategori, copy. |
| 14 | `13-admin-transactions-checkout` | 01–04, 09, 12 | Checkout memerlukan anggota dan inventaris. |
| 15 | `14-admin-return-dispensation` | 01–04, 09, 13 | Return melanjutkan alur loan. |
| 16 | `15-admin-loan-history-search` | 01–04, 09, 12–14 | Riwayat menggabungkan seluruh dimensi transaksi. |
| 17 | `16-feedback-accessibility-responsive` | 01–15 | Polish lintas halaman setelah fitur ada. |
| 18 | `17-client-testing-release` | 00–16 | Final acceptance dan release gate. |

## Parallel work yang aman

Setelah modul 00–04 selesai, beberapa pekerjaan dapat berjalan paralel: katalog/detail (06–07), profil/riwayat anggota (05 dan 08), serta admin shell (09). Namun jangan menggabungkan perubahan token UI atau API client secara bersamaan tanpa koordinasi.

## Gate integrasi penting

- Sebelum auth UI selesai: server harus mengembalikan bentuk response yang sesuai OpenAPI, refresh cookie berfungsi, dan CORS credentials benar.
- Sebelum katalog selesai: endpoint list/detail/category stabil dan pagination meta disepakati.
- Sebelum checkout/return UI selesai: status copy dan loan state machine sudah tersedia pada server.
- Sebelum chart selesai: bucket periode, timezone, nilai nol, dan nama faculty sudah konsisten dalam response.
