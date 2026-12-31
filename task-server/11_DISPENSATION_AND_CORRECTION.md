# 11 — Dispensation & Administrative Correction

## Goal

Mencatat keputusan pengurangan denda kerusakan dan koreksi administratif dengan alasan serta audit yang dapat ditelusuri.

## Endpoints

| Method | Path | Auth |
|---|---|---|
| POST | `/api/v1/admin/loans/:loanId/dispensation` | ADMIN aktif |
| POST | `/api/v1/admin/loans/:loanId/correction` | ADMIN dengan kewenangan khusus; policy harus ditegaskan |

## Tasks

### T11.1 — Dispensation eligibility

Dispensation hanya dapat diproses jika:
- Loan berstatus RETURNED.
- Damage fine positif.
- Nilai dispensasi tidak lebih besar dari damage fine yang boleh dibebaskan.
- Alasan wajib.
- Admin actor berasal dari token; client tidak boleh memilih approverId.
- Aksi tercatat lengkap di AuditLog.

Kondisi yang boleh menghasilkan dispensasi: `LIGHT_3`, `MODERATE_1`, `MODERATE_2`, `SEVERE`, dan `LOST` bila resolution-nya FINE. Kondisi dengan damage fine 0 tidak memenuhi eligibility.

### T11.2 — Dispensation endpoint

Request API:
```json
{
  "approved": true,
  "reason": "Kerusakan terjadi karena insiden yang disetujui pengelola.",
  "waivedAmount": "25000.00"
}
```

Implementasi:
- `approved=true` -> keputusan `APPROVED`; `approved=false` -> keputusan `REJECTED`.
- `reason` non-empty dan maksimal 1000 karakter.
- `waivedAmount` nominal IDR Decimal string, tidak negatif dan tidak melebihi amount yang eligible.
- Bila rejected, jangan mengurangi damage fine; simpan requested/decision amount sesuai kontrak data yang disahkan.
- Bila approved, kurangi effective damage fine saja; lateFineAmount tetap.
- `totalFineAmount = lateFineAmount + damageFineAmount` setelah dispensasi.
- Return detail/response menampilkan `dispensationStatus` hanya APPROVED/REJECTED/null.

**Jangan menyamakan seluruh konsep `WAIVED` pada PRD dengan enum database.** API/DB menetapkan `DispensationStatus` = APPROVED/REJECTED dan nominal waived direpresentasikan melalui amount yang disetujui serta fine efektif. UI dapat melabeli kondisi bisnis sebagai dispensasi/waived tanpa mengubah kode enum.

### T11.3 — Transaction and history

- Lock Loan row dalam transaction.
- Simpan record Dispensation.
- Database spec mengizinkan satu keputusan final aktif atau model append-only untuk histori beberapa keputusan. Pilih setelah keputusan stakeholder; jika append-only, jangan overwrite decision lama.
- Hitung total approved amount dan pastikan tidak double count.
- Update Loan `dispensationStatus`, `damageFineAmount`, `totalFineAmount`.
- Insert AuditLog dalam transaction yang sama.
- Approver boleh sama dengan admin yang memeriksa return; tidak ada pemisahan wajib.

### T11.4 — Lost book resolution

Saat return condition LOST, admin harus memilih salah satu:
- `FINE`: damage rate 60% dari snapshot price.
- `REPLACEMENT`: anggota mengganti buku dengan judul/ISBN sama atau setara yang disetujui admin; fine 60% tidak dikenakan.

Replacement wajib selesai dalam 30 hari kalender sejak `returnedLocalDate`. Jika melewati 30 hari, admin mengonversi ke FINE melalui correction endpoint dengan alasan dan audit. Jangan menjalankan auto-conversion yang diam-diam.

Sumber database yang tersedia belum mendefinisikan field untuk replacement due date, replacement completion evidence/status, atau data buku pengganti. Sebelum implementasi penuh, sepakati model/endpoint/field tambahan dan catat migration yang diperlukan (lihat `17_OPEN_DECISIONS.md`).

### T11.5 — Correction endpoint

API hanya menyebut `POST /admin/loans/:loanId/correction` untuk koreksi administratif khusus yang dibatasi kepada admin berwenang, dengan alasan dan audit. Use case eksplisit yang disebut sumber adalah konversi LOST+REPLACEMENT yang melewati batas waktu menjadi FINE.

Sampai stakeholder menetapkan kontrak request/response lengkap:
- Jangan membuat endpoint generik yang dapat mengedit seluruh field Loan.
- Implementasikan hanya correction action yang sudah ditentukan secara formal.
- Wajib `reason` non-empty.
- Field perubahan dihitung server-side; client tidak boleh mengirim damage rate/fine amount final.
- Lock Loan, validasi state asal, tulis before/after AuditLog dan update transactionally.
- Batasi permission khusus jika role ADMIN umum tidak cukup; hak akses khusus ini belum didefinisikan di source.

## Audit event minimum

- `LOAN_DISPENSATION_APPROVED`
- `LOAN_DISPENSATION_REJECTED`
- `LOAN_CORRECTION_LOST_REPLACEMENT_TO_FINE`

Payload audit tidak boleh menyimpan token, password atau secret. Simpan alasan dan nominal sebelum/sesudah.

## Acceptance criteria

- Tidak dapat memberi dispensasi pada loan belum kembali atau damage fine 0.
- Reason wajib.
- Waived amount tidak dapat melebihi nominal eligible.
- Dispensasi tidak mengurangi late fine.
- Semua calculation dilakukan server-side.
- LOST+FINE dan LOST+REPLACEMENT tidak double charge.
- Koreksi replacement ke fine hanya dengan alasan, permission dan audit; tidak auto-convert tanpa keputusan admin.
- Riwayat dispensasi/koreksi tidak hilang.
