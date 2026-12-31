# 13 — Visitor Analytics Module

## Goal

Menghitung pengunjung unik per tanggal berdasarkan visitor session identifier pihak pertama, dengan pengumpulan data minimal dan tanpa fingerprinting/PII.

## Endpoints

| Method | Path | Auth |
|---|---|---|
| POST | `/api/v1/analytics/visits` | Public, rate-limited |
| GET | `/api/v1/admin/dashboard/visitors?range=1w|1m` | ADMIN aktif |

## Tasks

### T13.1 — Visit event request

Request body:
```json
{
  "visitorSessionId": "2ed39914-0f9a-42ec-a3bc-7c845bbb8fc0",
  "path": "/katalog",
  "referrerHost": "kampus.example.ac.id"
}
```

- `visitorSessionId` adalah random first-party session identifier yang dibuat/dikelola client. Server tidak boleh mengandalkan raw session ID untuk penyimpanan.
- `path` harus dinormalisasi menjadi path group yang disepakati (contoh HOME/CATALOG/DETAIL). Jangan menyimpan full URL/query string sensitif.
- `referrerHost` optional, simpan hanya host jika memang dibutuhkan.
- Tolak/abaikan input nama, email, fingerprint, nomor identitas, IP-derived fingerprint atau PII lain.

### T13.2 — Privacy-preserving storage

- Hash visitorSessionId sebelum simpan; field `visitorSessionHash CHAR(64)`.
- Simpan `localDate` tanggal kampus, `pathGroup`, `createdAt` UTC.
- Unique constraint `(visitorSessionHash, localDate)` mencegah sesi yang sama dihitung lebih dari sekali pada tanggal lokal yang sama.
- Jika duplicate unique key, endpoint tetap dapat mengembalikan 202 sebagai accepted/deduplicated.
- Jangan menyimpan raw session ID.
- Rate limit endpoint.

### T13.3 — Visitor dashboard query

`GET /admin/dashboard/visitors?range=1w|1m`
- `1w`: 7 bucket daily.
- `1m`: 30 bucket daily.
- timezone dari `APP_TIMEZONE`.
- Return `range`, `bucket=DAY`, `timezone`, `points[]` berisi `{ date, uniqueVisitors }`.
- Hari tanpa visitor harus memiliki point dengan `uniqueVisitors: 0`.
- Unique visitor berdasarkan distinct session hash per localDate.
- Hanya admin aktif.

### T13.4 — Retention

Raw VisitEvent disimpan maksimal 13 bulan (`VISITOR_RETENTION_MONTHS=13`), lalu dihapus melalui retention job. MVP tidak menyimpan agregat jangka panjang setelah raw events dihapus. Data ini bukan audit user; jangan memasukkan data identitas anggota.

## Acceptance criteria

- POST public visit merespons 202.
- Satu session hanya dihitung sekali per local date.
- Visitor id di-hash sebelum disimpan.
- Tidak ada nama/email/fingerprint di event.
- Dashboard range 1w/1m menghasilkan 7/30 titik dengan zero-filled dates.
- Akses dashboard visitors admin-only.
- Retention job menghapus event lebih dari 13 bulan.
