# TASK — API Client & Server State

- **Modul:** `03-api-client-server-state`
- **Dependensi:** 00, 01.
- **Route/area:** Dipakai seluruh route.
- **Status awal:** `TODO`
- **Acuan wajib:** `client-tasks/DESIGN.md`, `docs/PRD.md`, `docs/SRS.md`, `docs/API_SPEC.md`, `docs/openapi.yaml`

## 1. Tujuan

Membuat satu jalur komunikasi typed ke REST API v1, pengelolaan access token di memory, refresh cookie, normalisasi error, query cache, dan pola form mutation. Modul ini mencegah setiap fitur membuat fetch logic sendiri-sendiri.

## 2. Batas pekerjaan

**Termasuk:** seluruh file, komponen, hook, schema, state, dan test yang tercantum di dokumen ini.

**Tidak termasuk:** mengubah aturan bisnis server, menganggap route guard sebagai authorization, atau membuat endpoint baru tanpa memperbarui API specification.

## 3. File yang dibuat atau diubah

- **`client/src/lib/api/client.ts`** — Typed fetch wrapper dan base URL.
- **`client/src/lib/api/errors.ts`** — ApiError dan pemetaan error code.
- **`client/src/lib/api/token-store.ts`** — Access token in-memory; fungsi set/get/clear.
- **`client/src/lib/api/refresh.ts`** — Refresh single-flight dan logout bila gagal.
- **`client/src/lib/query/query-client.ts`** — Konfigurasi QueryClient.
- **`client/src/lib/query/query-keys.ts`** — Factory key untuk auth, books, profile, loans, admin.
- **`client/src/app/providers/QueryProvider.tsx`** — Provider React Query.
- **`client/src/lib/api/types.ts`** — Tipe envelope sukses, error, dan pagination dari kontrak OpenAPI.

File tambahan boleh dibuat bila memang diperlukan, tetapi pertahankan pemisahan feature, UI bersama, dan API client. Jangan membuat satu file halaman raksasa.

## 4. Variabel, tipe, komponen, dan function yang harus tersedia

Implementasikan nama sesuai kebutuhan modul dan pertahankan kontrak publik berikut (nama internal boleh disesuaikan dengan pola codebase bila konsisten):

Seluruh `/api/v1/*`; fitur tetap mendefinisikan endpoint spesifik pada service masing-masing.

**Standar implementasi:**
- Komponen React hanya mengurus tampilan dan interaksi; aturan bisnis kompleks berada pada server.
- Hook mengurus query/mutation dan state server yang relevan; hindari state duplikat untuk data yang sudah dikelola React Query.
- Form schema memakai Zod dan tipe inferred; jangan menggunakan `any`.
- Query key harus stabil dan memasukkan filter/ID yang berpengaruh pada hasil.
- Props komponen diberi tipe eksplisit; callback tidak mengirim `any` event.

## 5. Task detail — atomik dan berurutan

### 1. Generate API types

Gunakan openapi-typescript dari `docs/openapi.yaml`; jangan menggandakan tipe response secara manual jika sudah tersedia.

- [ ] Selesai dan diverifikasi.
### 2. Buat ApiError

Simpan HTTP status, API code, requestId, dan field errors yang aman.

- [ ] Selesai dan diverifikasi.
### 3. Buat request wrapper

Tambahkan Accept, Content-Type saat ada body, X-Request-Id bila diperlukan, dan Authorization jika access token tersedia.

- [ ] Selesai dan diverifikasi.
### 4. Atur cookie refresh

Gunakan `credentials: "include"` pada endpoint refresh/logout; browser harus mengirim HttpOnly cookie.

- [ ] Selesai dan diverifikasi.
### 5. Buat token memory store

Access token hanya di memory; jangan localStorage/sessionStorage.

- [ ] Selesai dan diverifikasi.
### 6. Implementasikan refresh single-flight

Jika beberapa request menerima 401 serentak, jalankan satu refresh dan tunggu hasil yang sama.

- [ ] Selesai dan diverifikasi.
### 7. Hindari refresh loop

Jangan mencoba refresh ulang request `/auth/refresh`, `/auth/login`, `/auth/logout`, atau request yang sudah di-retry.

- [ ] Selesai dan diverifikasi.
### 8. Retry request sekali

Setelah refresh sukses, ulangi request awal maksimal satu kali; jika masih 401, bersihkan auth state.

- [ ] Selesai dan diverifikasi.
### 9. Normalisasi error

Ubah network error, timeout, 4xx, 5xx ke pesan aman dan konsisten.

- [ ] Selesai dan diverifikasi.
### 10. Konfigurasi query cache

Atur staleTime/retry untuk query read; mutation hanya invalidasi key yang relevan.

- [ ] Selesai dan diverifikasi.
### 11. Buat query key factory

Gunakan key terstruktur termasuk filter/search/page agar cache tidak tertukar.

- [ ] Selesai dan diverifikasi.
### 12. Uji race condition

Simulasikan tiga request yang mendapat 401 bersamaan; pastikan hanya satu refresh dilakukan.

- [ ] Selesai dan diverifikasi.

## 6. Bagian rawan bug dan contoh implementasi

Refresh request yang dipanggil serentak dapat menyebabkan refresh-token rotation saling membatalkan. Gunakan satu Promise bersama dan jangan retry refresh itu sendiri.

```tsx
let refreshPromise: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = performRefresh()
      .then(({ accessToken }) => { tokenStore.set(accessToken); return accessToken; })
      .finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}
```

Contoh di atas adalah pola minimum. Sesuaikan dengan tipe API aktual dan jangan menyalin tanpa test untuk edge case terkait.

## 7. Security & data handling

Refresh token hanya cookie HttpOnly; jangan baca cookie dengan JS. Access token jangan dicetak ke console, error tracker, URL, atau persisted query cache. Validasi redirect/URL eksternal sebelum navigasi.

Tambahan wajib untuk semua modul:
- Jangan masukkan data pribadi, password, token, cookie, atau credential ke console/log/analytics.
- Jangan memakai `dangerouslySetInnerHTML` untuk data API.
- Jangan menyimpulkan bahwa tombol/menu tersembunyi berarti endpoint aman; server tetap sumber authorization.
- Jangan menyimpan state sensitif di localStorage, sessionStorage, atau persistent query cache.

## 8. Skenario pengujian minimum

API wrapper headers, JSON/no-content, parsing error shape, refresh cookie, refresh single-flight, retry sekali, logout on refresh failure, query key uniqueness.

## 9. Syarat task selesai (Definition of Done)

- [ ] Semua task atomik pada Bagian 5 sudah selesai dan dicentang.
- [ ] Semua file/komponen/hook/schema utama tersedia dan tidak menumpuk banyak tanggung jawab dalam satu file.
- [ ] TypeScript strict lolos tanpa `any` yang tidak beralasan.
- [ ] Loading, empty, error, disabled, dan success state yang relevan sudah ditangani.
- [ ] Security/data handling pada Bagian 7 dipenuhi.
- [ ] Skenario pengujian minimum lulus.
- [ ] Tidak ada error console, React key warning, atau request berulang akibat render yang tidak terkendali.
- [ ] Layout diuji minimal pada mobile 390 px dan desktop 1440 px; halaman admin juga diuji tablet.
- [ ] Hasil visual ditinjau terhadap `client-tasks/DESIGN.md`.
- [ ] `pnpm lint`, `pnpm typecheck`, test terkait, dan `pnpm build` lulus.

**Kriteria modul dapat di-review:** developer dapat mendemokan alur end-to-end modul ini, menjelaskan state loading/error/success, dan menunjukkan test yang membuktikan perilaku utamanya.
