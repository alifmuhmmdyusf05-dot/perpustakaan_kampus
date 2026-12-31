# Frontend ↔ API manual integration checklist

Gunakan `../examples/perpustakaan.http` dan `../server-tasks/examples/server-api.http` dari root spesifikasi untuk menguji API sebelum menghubungkan UI.

Urutan minimum:
1. Login sebagai user test dan salin access token sementara ke environment REST Client lokal.
2. Uji `GET /me` dan `PATCH /me`.
3. Uji `GET /public/books`, `GET /public/books/:bookId`, dan categories.
4. Login admin test dan uji endpoint dashboard/anggota/buku/kategori.
5. Uji checkout, return, dispensasi, dan history dengan fixture copy/loan khusus.
6. Pastikan refresh cookie diuji melalui cookie jar REST Client, bukan dengan menyalin HttpOnly cookie ke source code.

Jangan commit token, cookie, email pribadi, nomor HP, atau password ke file `.http` yang disimpan di Git. Gunakan environment lokal dan placeholder.
