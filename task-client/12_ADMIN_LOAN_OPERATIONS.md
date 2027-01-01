# 12 — Admin Loan Operations

## Endpoints

- `GET /api/v1/admin/loans/today`
- `POST /api/v1/admin/loans` — checkout
- `GET /api/v1/admin/loans` — history/search/filter
- `GET /api/v1/admin/loans/:loanId`
- `POST /api/v1/admin/loans/:loanId/return`
- `POST /api/v1/admin/loans/:loanId/dispensation`
- `POST /api/v1/admin/loans/:loanId/correction`

All routes require admin authorization. The client cannot determine stock, final due date, final fine, or final transaction state.

## 1. Today transactions

- Load date-local transactions using `GET /admin/loans/today`.
- Show active/today operational context based on API response.
- Provide clear actions to start checkout, receive return, or open transaction detail depending on row state.
- Refresh/invalidate today list after checkout/return.
- Do not infer “today” from UTC date in browser; backend defines campus local date.

## 2. Checkout workflow

### Input
- Select member (`userId`). The API Spec does not explicitly define a member-search endpoint dedicated to checkout. Reuse `/admin/members` only if its query/response contract supports member search adequately; otherwise register a contract gap.
- Select an available physical copy (`copyId`). The API Spec includes copy listing per book. Only allow `AVAILABLE` copies in UI, but server remains authoritative.
- Optional notes.

Payload:

```json
{
  "userId": "usr_01",
  "copyId": "copy_01",
  "notes": "Peminjaman di loket utama."
}
```

### Rules
- Server derives borrower role, due date, price snapshot, checkout time, admin identity.
- Client must not send these server-derived fields.
- On unavailable copy (`409 BOOK_COPY_UNAVAILABLE`), keep workflow context, refresh copy state, explain that another transaction may have claimed it, and ask admin to choose another available copy.
- Use `Idempotency-Key` for checkout. One key per intended submission; reuse same key for network retry of that same intent. Do not create a new key for an automatic retry of the same action.

### Review/confirm
- Before final submit, show borrower identity, book title, inventory code, and notes.
- Do not calculate authoritative due date client-side for confirmation. For member/lecturer, text can explain “server will apply borrowing rules”; once response comes, show returned due date.
- Button enters busy state and prevents double click.

## 3. Return workflow

### Input
- Find/open active loan.
- Admin selects condition after physical inspection.
- `conditionNotes` optional/required per API validation.
- For non-LOST conditions, send `copyNextStatus` only from allowed values (typically AVAILABLE/REPAIR per backend rules).
- For `LOST`, select `lostResolution` `FINE` or `REPLACEMENT`; never send `copyNextStatus`.

Payload non-LOST example:

```json
{
  "condition": "MODERATE_2",
  "conditionNotes": "Sampul sobek dan beberapa halaman terlepas.",
  "copyNextStatus": "REPAIR"
}
```

Payload LOST example:

```json
{
  "condition": "LOST",
  "conditionNotes": "Eksemplar tidak dapat ditemukan saat pengembalian.",
  "lostResolution": "FINE"
}
```

### Condition table and rates

| Label | Enum | Damage rate |
|---|---|---:|
| Baik | `GOOD` | 0% |
| Rusak ringan 1 | `LIGHT_1` | 0% |
| Rusak ringan 2 | `LIGHT_2` | 0% |
| Rusak ringan 3 | `LIGHT_3` | 5% |
| Rusak sedang 1 | `MODERATE_1` | 10% |
| Rusak sedang 2 | `MODERATE_2` | 20% |
| Rusak berat | `SEVERE` | 50% |
| Hilang | `LOST` | 60% if `FINE`, or replacement route |

UI may show an **estimate** based on the snapshot price only if that snapshot is exposed in the response. Label the estimate clearly and state final amount is calculated by server. There is no separate quote/preview endpoint. Never use catalog's current price as substitute for `bookPriceAtCheckout` if the snapshot isn't available.

### Return result
After success, show response fields where available:
- status `RETURNED`
- `returnedAt`
- condition
- `lateDays`
- `lateFineAmount`
- `damageRate`
- `damageFineBeforeDispensation`
- `damageFineAmount`
- `totalFineAmount`
- `dispensationStatus`

Separate late fine and damage fine. For lecturer late fine is zero/no charge. Use server response as final value.

### Lost replacement
- If `lostResolution=REPLACEMENT`, member must replace book by 30 calendar days from return date.
- No 60% fine plus replacement simultaneously.
- If replacement is not completed within 30 days, conversion to FINE happens through correction endpoint with reason/audit.
- Show this deadline only if return/detail response exposes sufficient trusted dates/state. Do not invent a new replacement tracking UI without response contract.

## 4. Dispensation workflow

`POST /admin/loans/:loanId/dispensation`

Payload:

```json
{
  "approved": true,
  "reason": "Kerusakan terjadi karena insiden yang disetujui pengelola.",
  "waivedAmount": "25000.00"
}
```

- Only applicable when loan is RETURNED and damage fine is positive.
- `waivedAmount` cannot exceed remaining damage fine.
- Dispensation never reduces late fine.
- Admin reason required.
- Admin reviewing return may also approve dispensation; UI must not force a second approver.
- Show previous and effective damage fine and total after response.
- `dispensationStatus` can be `APPROVED`, `REJECTED`, or null. Do not display a made-up `NOT_REQUESTED` value.
- Denda is recorded as a bill only; no payment workflow.

## 5. Correction

`POST /admin/loans/:loanId/correction`

- Restricted administrative endpoint for exceptional correction.
- Reason required and action must be confirmable/auditable.
- Most explicit use case: conversion of LOST + REPLACEMENT to FINE after 30 days.
- The full correction payload/field list is not present in the visible endpoint contract; see `16_OPEN_DECISIONS_AND_CONTRACT_GAPS.md`. Do not create free-form correction controls until backend payload schema is confirmed.

## 6. History `/admin/transaksi/riwayat`

Search parameters:
- `q` general search across borrower name, book title, category, admin name.
- `category`
- `bookName`
- `borrowerName`
- `adminName`
- `cohortYear`

Filters:
- `facultyId`
- `studyProgramId`
- `borrowerRole=MAHASISWA|DOSEN`
- `status=BORROWED|OVERDUE|RETURNED`
- `from`, `to` based on local checkout date.
- `page`, `limit`, `sort`, `order`.

All search/filter params may be combined. Query params are reflected in URL. Search fields can be composed into a compact advanced-filter drawer so the toolbar is not overloaded. Keep active filters visible as removable chips or summary text.

## 7. Fine and status copy

- IDR formatted with `id-ID`; final server fine string must not be parsed into inaccurate floating number.
- Late fine and damage fine stay separate in detail.
- No “paid/unpaid” because payment tracking is out of scope.
- `BORROWED`, `OVERDUE`, `RETURNED` labels are explicit.
- `AVAILABLE`, `BORROWED`, `REPAIR`, `LOST`, `ARCHIVED` copy status is different from loan status. Do not conflate them.

## 8. Critical feedback

- Checkout/return submit uses progress state and no optimistic fake success.
- Network timeout: retain form and idempotency key for safe retry of same intent.
- Duplicate or state-conflict errors should explain the next action.
- Return success is a persistent result panel/transaction detail, not only a short toast.
- Dispensasi/correction require explicit review of amount, reason, and impact before submit.

## 9. Acceptance criteria

- Checkout only offers active member and available copy candidates; server remains authority.
- Checkout payload contains only permitted fields.
- Idempotency key used correctly on checkout/return.
- Return condition and LOST payload variants are mutually exclusive/correct.
- Final fine is server-derived and displayed accurately.
- Dispensation changes damage fine only, not late fine.
- History search and all filters combine and persist in URL.
- Correction is not fabricated beyond available contract.
