# TASK — Client Testing & Release Acceptance

- **Modul:** `17-client-testing-release`
- **Dependensi:** 00–16.
- **Route/area:** Smoke test seluruh route.
- **Status awal:** `TODO`
- **Acuan wajib:** `client-tasks/DESIGN.md`, `docs/PRD.md`, `docs/SRS.md`, `docs/API_SPEC.md`, `docs/openapi.yaml`

## 1. Tujuan

Memastikan client lolos pemeriksaan otomatis dan manual sebelum digabungkan dengan server: unit/component, integration mock, Playwright E2E, build, accessibility, dan review desain.

## 2. Batas pekerjaan

**Termasuk:** seluruh file, komponen, hook, schema, state, dan test yang tercantum di dokumen ini.

**Tidak termasuk:** mengubah aturan bisnis server, menganggap route guard sebagai authorization, atau membuat endpoint baru tanpa memperbarui API specification.

## 3. File yang dibuat atau diubah

- **`client/vitest.config.ts`** — Vitest environment and setup.
- **`client/src/tests/setup.ts`** — Testing Library setup.
- **`client/src/tests/mocks/handlers.ts`** — API mock handlers.
- **`client/e2e/auth.spec.ts`** — Authentication flows.
- **`client/e2e/catalog.spec.ts`** — Public catalog flows.
- **`client/e2e/member.spec.ts`** — Member profile/loan flows.
- **`client/e2e/admin.spec.ts`** — Admin workflows.
- **`client/playwright.config.ts`** — Base URL, projects, trace/screenshot on failure.
- **`client/README.md`** — Local run, env, scripts, test commands.

File tambahan boleh dibuat bila memang diperlukan, tetapi pertahankan pemisahan feature, UI bersama, dan API client. Jangan membuat satu file halaman raksasa.

## 4. Variabel, tipe, komponen, dan function yang harus tersedia

Implementasikan nama sesuai kebutuhan modul dan pertahankan kontrak publik berikut (nama internal boleh disesuaikan dengan pola codebase bila konsisten):

Gunakan mock API untuk UI test; gunakan server integration/staging untuk contract E2E. Jangan menguji business rule hanya dengan mock client.

**Standar implementasi:**
- Komponen React hanya mengurus tampilan dan interaksi; aturan bisnis kompleks berada pada server.
- Hook mengurus query/mutation dan state server yang relevan; hindari state duplikat untuk data yang sudah dikelola React Query.
- Form schema memakai Zod dan tipe inferred; jangan menggunakan `any`.
- Query key harus stabil dan memasukkan filter/ID yang berpengaruh pada hasil.
- Props komponen diberi tipe eksplisit; callback tidak mengirim `any` event.

## 5. Task detail — atomik dan berurutan

### 1. Unit test formatters

Tanggal kampus, label status, rupiah, fallback cover, URL param parser.

- [ ] Selesai dan diverifikasi.
### 2. Component test forms

Validation, disabled/loading, server error mapping, keyboard interactions.

- [ ] Selesai dan diverifikasi.
### 3. Component test tables

Loading, empty, data, pagination, filter state.

- [ ] Selesai dan diverifikasi.
### 4. Contract test API client

Envelope sukses/error dan response fields sesuai OpenAPI.

- [ ] Selesai dan diverifikasi.
### 5. E2E public flow

Buka homepage, cari buku, filter kategori, pagination, buka detail.

- [ ] Selesai dan diverifikasi.
### 6. E2E auth flow

Register/login/forgot/reset/verification sesuai data test.

- [ ] Selesai dan diverifikasi.
### 7. E2E member flow

Profil update, ganti password, lihat pinjaman.

- [ ] Selesai dan diverifikasi.
### 8. E2E admin flow

Dashboard, anggota, buku, kategori, eksemplar, checkout, return, dispensation, history filters.

- [ ] Selesai dan diverifikasi.
### 9. Role access UI test

Mahasiswa tidak melihat workspace admin; server tetap diuji terpisah untuk 403.

- [ ] Selesai dan diverifikasi.
### 10. Accessibility smoke

Label, keyboard nav, dialog, heading, contrast scan otomatis bila tersedia.

- [ ] Selesai dan diverifikasi.
### 11. Visual review

Bandingkan tiap halaman dengan DESIGN.md; pastikan tidak kembali jadi kumpulan card simetris.

- [ ] Selesai dan diverifikasi.
### 12. Build final

Install dari lockfile, lint, typecheck, unit, E2E, build.

- [ ] Selesai dan diverifikasi.
### 13. Write runbook

Dokumentasikan env client, port, API base URL, command test, troubleshooting.

- [ ] Selesai dan diverifikasi.

## 6. Bagian rawan bug dan contoh implementasi

E2E test tidak boleh bergantung pada urutan data dari test sebelumnya. Seed/fixture setiap skenario agar hasil stabil dan dapat dijalankan ulang.

```tsx
test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  // Gunakan akun fixture yang dibuat khusus untuk test, bukan akun produksi.
});
```

Contoh di atas adalah pola minimum. Sesuaikan dengan tipe API aktual dan jangan menyalin tanpa test untuk edge case terkait.

## 7. Security & data handling

Jangan pernah memakai data atau credential produksi di test. Simpan Playwright storage state hanya pada workspace lokal/CI secret dan jangan commit token/cookie.

Tambahan wajib untuk semua modul:
- Jangan masukkan data pribadi, password, token, cookie, atau credential ke console/log/analytics.
- Jangan memakai `dangerouslySetInnerHTML` untuk data API.
- Jangan menyimpulkan bahwa tombol/menu tersembunyi berarti endpoint aman; server tetap sumber authorization.
- Jangan menyimpan state sensitif di localStorage, sessionStorage, atau persistent query cache.

## 8. Skenario pengujian minimum

Seluruh test scripts berjalan pada environment bersih; semua alur kritis punya E2E; tidak ada secret/data produksi di fixture atau artifact.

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
