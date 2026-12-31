# TASK — Client Foundation

- **Modul:** `00-client-foundation`
- **Dependensi:** Tidak ada. Modul pertama.
- **Route/area:** Semua route (fondasi saja).
- **Status awal:** `TODO`
- **Acuan wajib:** `client-tasks/DESIGN.md`, `docs/PRD.md`, `docs/SRS.md`, `docs/API_SPEC.md`, `docs/openapi.yaml`

## 1. Tujuan

Membuat aplikasi React + TypeScript yang dapat dijalankan, diuji, dan dibangun secara konsisten. Modul ini menyiapkan Vite, path alias, strict TypeScript, scripts, serta konfigurasi environment publik tanpa menanam rahasia server ke browser.

## 2. Batas pekerjaan

**Termasuk:** seluruh file, komponen, hook, schema, state, dan test yang tercantum di dokumen ini.

**Tidak termasuk:** mengubah aturan bisnis server, menganggap route guard sebagai authorization, atau membuat endpoint baru tanpa memperbarui API specification.

## 3. File yang dibuat atau diubah

- **`client/package.json`** — Scripts dev, build, preview, lint, typecheck, test. Pin dependency melalui lockfile.
- **`client/vite.config.ts`** — Plugin React, alias `@` ke `src`, konfigurasi test jika memakai Vitest.
- **`client/tsconfig.json`** — Aktifkan `strict`, `noUncheckedIndexedAccess` bila kompatibel, dan konfigurasi path alias.
- **`client/src/main.tsx`** — Entry point; mount React dan import global CSS.
- **`client/src/app/App.tsx`** — Root UI minimal; jangan letakkan seluruh fitur di sini.
- **`client/src/vite-env.d.ts`** — Tipe environment Vite.
- **`client/.env.example`** — Contoh `VITE_API_BASE_URL`; hanya nilai yang aman untuk browser.
- **`client/.gitignore`** — Build output, env lokal, cache, test artifacts.

File tambahan boleh dibuat bila memang diperlukan, tetapi pertahankan pemisahan feature, UI bersama, dan API client. Jangan membuat satu file halaman raksasa.

## 4. Variabel, tipe, komponen, dan function yang harus tersedia

Implementasikan nama sesuai kebutuhan modul dan pertahankan kontrak publik berikut (nama internal boleh disesuaikan dengan pola codebase bila konsisten):

Tidak memanggil endpoint bisnis pada modul ini.

**Standar implementasi:**
- Komponen React hanya mengurus tampilan dan interaksi; aturan bisnis kompleks berada pada server.
- Hook mengurus query/mutation dan state server yang relevan; hindari state duplikat untuk data yang sudah dikelola React Query.
- Form schema memakai Zod dan tipe inferred; jangan menggunakan `any`.
- Query key harus stabil dan memasukkan filter/ID yang berpengaruh pada hasil.
- Props komponen diberi tipe eksplisit; callback tidak mengirim `any` event.

## 5. Task detail — atomik dan berurutan

### 1. Buat workspace client

Buat folder `client/` terpisah dari `server/`. Pastikan root tidak mencampur dependency server dan browser.

- [ ] Selesai dan diverifikasi.
### 2. Pasang dependency dasar

Pasang React, React DOM, Vite, TypeScript, plugin React, ESLint, Prettier, Vitest, dan Testing Library sesuai versi yang kompatibel.

- [ ] Selesai dan diverifikasi.
### 3. Atur TypeScript strict

Aktifkan `strict: true`; jangan menyelesaikan error dengan `any` global atau mematikan strict.

- [ ] Selesai dan diverifikasi.
### 4. Atur alias import

Buat alias `@/` yang sama di Vite dan tsconfig. Coba import lintas folder.

- [ ] Selesai dan diverifikasi.
### 5. Pisahkan environment

Baca hanya `VITE_API_BASE_URL` dari client. Jangan pernah menaruh database URL, JWT secret, SMTP password, atau credential di `VITE_*`.

- [ ] Selesai dan diverifikasi.
### 6. Buat entry point

Render `<App />` dalam `React.StrictMode`; pastikan tidak ada request bisnis yang dibuat langsung saat import module.

- [ ] Selesai dan diverifikasi.
### 7. Tambahkan scripts

Sediakan `dev`, `build`, `preview`, `lint`, `typecheck`, dan `test`.

- [ ] Selesai dan diverifikasi.
### 8. Buat halaman sementara

Render halaman sederhana dengan judul produk agar keberhasilan bootstrap mudah dikenali.

- [ ] Selesai dan diverifikasi.
### 9. Buat smoke test

Pastikan test dapat merender App dan menemukan judul sementara.

- [ ] Selesai dan diverifikasi.
### 10. Validasi build bersih

Jalankan install dari lockfile, lint, typecheck, test, dan build.

- [ ] Selesai dan diverifikasi.

## 6. Bagian rawan bug dan contoh implementasi

Vite memasukkan semua variabel `VITE_*` ke bundle browser. Jangan beri prefix tersebut pada secret. Contoh validasi environment client:

```tsx
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL;
if (!apiBaseUrl) {
  throw new Error("VITE_API_BASE_URL wajib diisi untuk client.");
}

export const env = { apiBaseUrl };
```

Contoh di atas adalah pola minimum. Sesuaikan dengan tipe API aktual dan jangan menyalin tanpa test untuk edge case terkait.

## 7. Security & data handling

Jangan commit `.env.local`. Anggap seluruh nilai `VITE_*` dapat dibaca pengguna melalui DevTools. Jangan menyimpan secret server atau token default di source.

Tambahan wajib untuk semua modul:
- Jangan masukkan data pribadi, password, token, cookie, atau credential ke console/log/analytics.
- Jangan memakai `dangerouslySetInnerHTML` untuk data API.
- Jangan menyimpulkan bahwa tombol/menu tersembunyi berarti endpoint aman; server tetap sumber authorization.
- Jangan menyimpan state sensitif di localStorage, sessionStorage, atau persistent query cache.

## 8. Skenario pengujian minimum

Boot Vite; App tampil; alias `@/` bekerja; `npm/pnpm run typecheck`, lint, test, dan build sukses dari folder client.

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
