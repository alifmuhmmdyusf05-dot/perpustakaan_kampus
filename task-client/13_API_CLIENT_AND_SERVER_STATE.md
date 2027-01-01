# 13 — API Client & Server State

## Goal

One typed integration layer for base URL, request ID, bearer token, refresh cookie, error mapping, query keys, and common serialization. Components must not call `fetch` directly except a documented exceptional case.

## 1. Base request rules

- Base path: `/api/v1`.
- JSON request/response unless endpoint documents otherwise.
- Send `Accept: application/json` and `Content-Type: application/json` for JSON body.
- Attach `Authorization: Bearer <accessToken>` for private calls.
- Support `X-Request-Id` for correlation if the client generates one.
- Include cookies on login/refresh/logout where required using `credentials: 'include'`.
- Do not send Authorization for public endpoints unnecessarily.

## 2. Success response handling

Single resource envelope:

```json
{ "data": {}, "meta": { "requestId": "req_..." } }
```

List envelope:

```json
{ "data": [], "meta": { "page": 1, "limit": 20, "totalItems": 125, "totalPages": 7, "requestId": "req_..." } }
```

Create service functions that return typed `data` plus pagination metadata; do not force every feature to unwrap generic unknown JSON.

## 3. Error response

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Periksa kembali data yang dikirim.",
    "details": [{ "field": "phone", "message": "Nomor HP tidak valid." }],
    "requestId": "req_..."
  }
}
```

Map at least:
- `VALIDATION_ERROR`
- `UNAUTHENTICATED`
- `FORBIDDEN`
- `NOT_FOUND`
- `CONFLICT`
- `ACCOUNT_NOT_ACTIVE`
- `BOOK_COPY_UNAVAILABLE`
- `LOAN_ALREADY_RETURNED`
- `INVALID_STATE`
- `RATE_LIMITED`
- `INTERNAL_ERROR`

Provide safe user messages; preserve `requestId` for support/debugging. Do not show SQL, stack traces, raw server response, or token in UI.

## 4. Token/session lifecycle

- Access token expires in 900 seconds baseline.
- Store access token in memory only.
- Refresh token is HttpOnly cookie, Secure in production, SameSite=Lax; it is not readable by JS.
- On 401, attempt at most one refresh for concurrent pending requests (single-flight); then retry original request once.
- Avoid infinite refresh loops. If refresh fails, clear memory token, user state, and user-scoped query cache, then require login.
- Handle `403 ACCOUNT_NOT_ACTIVE` separately from generic 403.
- On logout, call backend logout and clear client session regardless of network result.
- Do not persist refresh token or access token in localStorage/sessionStorage.

## 5. Query cache

- Query keys grouped by `catalog`, `auth/me`, `member/loans`, `admin/dashboard`, `admin/members`, `admin/books`, `admin/categories`, `admin/loans`.
- Query keys include filters/page/range and user identity when query is user-specific.
- Invalidate narrowly after mutations; avoid unnecessary full-app refetch.
- On account switch/logout, remove member/admin caches before rendering next user.
- Do not retry unsafe mutation automatically. Checkout/return use idempotency support.

## 6. Pagination/filter conventions

- page starts at 1; default limit 20, max 100.
- Sorting allowlist based on endpoint schema.
- Never accept arbitrary client SQL sort values.
- Use URL search params for catalog/loan history/member list/book list filters when applicable.
- Search across fields is OR; independent filters are AND per contract.

## 7. Date and number conventions

- API timestamps are UTC instants; display in campus/local timezone convention.
- Date-only values such as `dueDate` must remain calendar dates; avoid `new Date('YYYY-MM-DD')` timezone shifting display to previous date.
- Dashboard API sample timezone is `Asia/Jakarta`; use server-reported timezone where present.
- Display currency as IDR with `id-ID` formatting.
- Keep monetary values as decimal strings in transport/domain layer. Avoid JS floating point for final fine or price calculations.

## 8. Idempotency

- Checkout and return must include `Idempotency-Key` according to API contract.
- One key for one user-intended submission.
- On retry after network ambiguity, reuse same key and exact request body.
- If user changes the payload or starts a new transaction intent, generate a new key.
- Key reused with different payload can yield `409 CONFLICT`; explain this rather than retrying with same key blindly.

## 9. Analytics visits

`POST /api/v1/analytics/visits` body:

```json
{
  "visitorSessionId": "uuid",
  "path": "/katalog",
  "referrerHost": "kampus.example.ac.id"
}
```

- Create a first-party session-scoped random identifier; do not fingerprint.
- Never submit email, name, user ID, or other personal data for visitor analytics.
- Record minimal route path/referrer host only.
- Avoid duplicate calls from React StrictMode or route rerender; use deduped effect/service guard per session/day where practical, while server handles canonical daily dedupe.
- Analytics failure must never block page render or navigation.

## 10. Acceptance criteria

- API base path and headers are centralized.
- Token lifecycle follows security rules.
- Error body is parsed and field-level details mapped.
- Query cache is invalidated/cleared safely.
- URL filters can be restored.
- Monetary/date formatting is safe.
- Checkout/return idempotency works.
- Visits remain minimal and non-blocking.
