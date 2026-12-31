# Project Structure & Engineering Guide

## 1. Bentuk repository

Disarankan menggunakan monorepo berbasis `pnpm workspaces`, tetapi source client dan server tetap terpisah secara fisik, konfigurasi, dependency, proses build, dan deployment. `packages/contracts` hanya menyimpan kontrak/schema yang aman dibagi.

```text
perpustakaan-kampus/
├── client/                         # React + TypeScript + Vite
│   ├── public/
│   ├── src/
│   │   ├── app/                    # router, providers, app shell
│   │   ├── routes/                 # route-level composition
│   │   ├── pages/
│   │   │   ├── public/             # Home, katalog, detail buku
│   │   │   ├── auth/               # login, registrasi, verifikasi, reset
│   │   │   ├── member/             # profil, riwayat pinjaman
│   │   │   └── admin/              # dashboard, anggota, buku, transaksi
│   │   ├── features/
│   │   │   ├── catalog/
│   │   │   ├── auth/
│   │   │   ├── profile/
│   │   │   ├── loans/
│   │   │   ├── members/
│   │   │   ├── books/
│   │   │   ├── categories/
│   │   │   └── dashboard/
│   │   ├── components/
│   │   │   ├── ui/                 # primitives reusable
│   │   │   ├── layout/             # sidebar, header, footer
│   │   │   ├── feedback/           # toast, empty/error/loading states
│   │   │   └── data-display/       # table, badge, charts wrappers
│   │   ├── hooks/
│   │   ├── lib/                    # formatters, permissions, utils
│   │   ├── services/               # api client, query keys
│   │   ├── styles/                 # tokens.css, globals.css
│   │   └── main.tsx
│   ├── index.html
│   ├── vite.config.ts
│   └── package.json
│
├── server/                         # Express + TypeScript
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts
│   ├── src/
│   │   ├── app.ts                  # Express app; no listen()
│   │   ├── server.ts               # process bootstrap/listen
│   │   ├── config/                 # env schema, cors, logger
│   │   ├── common/
│   │   │   ├── errors/
│   │   │   ├── http/
│   │   │   ├── security/
│   │   │   └── utils/
│   │   ├── middleware/             # auth, role, validation, request-id
│   │   ├── infrastructure/
│   │   │   ├── database/           # Prisma client + transaction helpers
│   │   │   ├── email/              # SMTP adapter
│   │   │   └── jobs/               # scheduler/worker
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── users/
│   │   │   ├── members/
│   │   │   ├── catalog/
│   │   │   ├── categories/
│   │   │   ├── books/
│   │   │   ├── loans/
│   │   │   ├── dashboard/
│   │   │   ├── analytics/
│   │   │   └── audit/
│   │   └── tests/
│   ├── prisma.config.ts            # konfigurasi Prisma 7
│   ├── tsconfig.json
│   └── package.json
│
├── packages/
│   └── contracts/                  # Zod schemas, enums, API DTO types
│       ├── src/
│       │   ├── enums/
│       │   ├── auth/
│       │   ├── books/
│       │   ├── loans/
│       │   └── index.ts
│       └── package.json
│
├── docs/                           # PRD, SRS, API, database
├── examples/                       # REST Client .http files
├── .vscode/
│   └── settings.json
├── .env.example
├── .gitignore
├── package.json                    # workspace scripts
├── pnpm-workspace.yaml
└── README.md
```

## 2. Dependency yang direkomendasikan

Pilih versi yang kompatibel dan kunci versi exact di lockfile. Jangan memasang dua library yang menyelesaikan masalah sama tanpa alasan.

### 2.1 Server — runtime

| Package | Fungsi |
|---|---|
| `express@5` | HTTP framework; pilih Express 5, bukan memulai proyek baru dengan Express 4. |
| `cors` | CORS allowlist untuk origin frontend. |
| `helmet` | HTTP security headers. |
| `express-rate-limit` | Rate limit login, register, reset password, dan endpoint publik. |
| `cookie-parser` | Membaca refresh cookie. |
| `zod` | Validasi runtime request/environment dan inferensi tipe. |
| `argon2` | Password hashing Argon2id. |
| `jose` | Membuat/verifikasi JWT access token dengan API modern. |
| `pino`, `pino-http` | Structured logging dan request correlation. |
| `@prisma/client@7` | Prisma Client runtime. |
| `@prisma/adapter-mariadb` + `mariadb` | Adapter/driver untuk koneksi MySQL-compatible pada Prisma 7; validasi transaksi dan locking di integration test. |
| `date-fns`, `date-fns-tz` | Perhitungan tanggal kalender dan zona waktu; aturan due date tetap diuji dengan unit test. |
| `nodemailer` | Pengiriman email SMTP untuk verifikasi dan reset password. |

### 2.2 Server — development/test

`prisma@7`, `typescript`, `tsx`, `@types/node`, `@types/express`, `@types/cors`, `@types/cookie-parser`, `vitest`, `supertest`, `@types/supertest`, `eslint`, `prettier`.

Opsional produksi: `rate-limit-redis` + Redis untuk rate limit lintas instance; `swagger-ui-express` untuk menyajikan dokumentasi OpenAPI; APM/error tracker sesuai infrastruktur kampus.

### 2.3 Client — runtime

| Package | Fungsi |
|---|---|
| `react`, `react-dom` | UI React. |
| `react-router` | Routing SPA dan route guards. |
| `@tanstack/react-query` | Cache server state, retry, invalidation, loading/error state. |
| `react-hook-form`, `@hookform/resolvers`, `zod` | Form performant, validasi konsisten dengan kontrak. |
| `openapi-fetch` | API client typed yang dapat memakai tipe hasil generate OpenAPI. |
| `@tanstack/react-table` | Tabel data dengan sorting/filter/pagination terkontrol server. |
| `recharts` | Line chart multi-series dan bar chart. |
| `motion` | Animasi layout/transisi/micro-interaction; gunakan seperlunya. |
| `lucide-react` | Ikon konsisten dan ringan. |
| `sonner` | Toast feedback yang ringkas. |
| `clsx`, `tailwind-merge`, `class-variance-authority` | Pengelolaan class dan variants komponen. |
| `tailwindcss`, `@tailwindcss/vite` | Utility styling dan design token via CSS variables. |
| `@radix-ui/*` | Primitive accessible (dialog, dropdown, popover, tabs, tooltip, select) sesuai komponen yang dipakai. |

`shadcn/ui` dapat digunakan sebagai sumber komponen yang disalin dan disesuaikan, bukan sebagai alasan memakai seluruh komponen tanpa perubahan. Hindari template dashboard default yang membuat semua halaman tampak seragam.

### 2.4 Client — development/test

`vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `playwright`, `openapi-typescript`, `eslint`, `prettier`.

### 2.5 Prisma version pinning

Baseline dokumen ini adalah Prisma 7.x untuk MySQL. Dokumentasi resmi per 30 Desember 2026 menyatakan Prisma ORM 8 adalah versi terkini, tetapi MySQL pada Prisma ORM 8 masih Early Access. Karena `npm install prisma` dapat memasang major terbaru, gunakan pin eksplisit `prisma@7` dan `@prisma/client@7`, lalu lakukan upgrade hanya setelah dukungan MySQL dan migration strategy diuji.

### 2.6 Contoh perintah instalasi

Server runtime:

```bash
cd server
pnpm add express@5 cors helmet express-rate-limit cookie-parser zod argon2 jose pino pino-http @prisma/client@7 @prisma/adapter-mariadb mariadb date-fns date-fns-tz nodemailer
pnpm add -D prisma@7 typescript tsx @types/node @types/express @types/cors @types/cookie-parser vitest supertest @types/supertest eslint prettier
```

Client runtime:

```bash
cd client
pnpm add react react-dom react-router @tanstack/react-query react-hook-form @hookform/resolvers zod openapi-fetch @tanstack/react-table recharts motion lucide-react sonner clsx tailwind-merge class-variance-authority date-fns
pnpm add -D vite @vitejs/plugin-react typescript tailwindcss @tailwindcss/vite vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom playwright openapi-typescript eslint prettier
```

Tambahkan hanya primitive Radix yang benar-benar digunakan. Perintah di atas adalah daftar baseline, bukan lockfile teruji; sesuaikan dengan Node LTS dan versi package yang tersedia saat mulai implementasi.

## 3. Pola arsitektur server

Setiap module menggunakan pola:

```text
module-name/
├── module-name.routes.ts       # deklarasi route dan middleware
├── module-name.controller.ts   # HTTP -> service -> HTTP
├── module-name.service.ts      # business rules
├── module-name.repository.ts   # query Prisma bila query kompleks
├── module-name.schema.ts       # Zod request/response schema
└── module-name.types.ts        # tipe internal bila diperlukan
```

Aturan:
- Controller tidak menghitung denda, tanggal jatuh tempo, atau mengubah stok sendiri.
- Service menjadi satu-satunya tempat aturan domain dan transaksi multi-tabel.
- Repository mengisolasi query rumit, bukan membuat lapisan abstraksi untuk setiap query CRUD sederhana.
- Middleware auth mengisi `request.user`; middleware role tidak boleh hanya menyembunyikan menu di UI.
- Semua error dilempar sebagai application error dan dipetakan oleh satu error handler.
- `app.ts` dapat di-import oleh Supertest; `server.ts` hanya bertugas bootstrap dan listen.

## 4. Pola arsitektur client

- Gunakan route-level pages dan feature modules; jangan membuat satu file raksasa untuk dashboard/admin.
- React Query untuk server state; state lokal untuk dialog, tab, dan input sementara.
- Filter katalog/riwayat diserialisasi di URL search params.
- Form menggunakan React Hook Form + Zod; schema request yang aman dapat dibagikan dari `packages/contracts`.
- API client memiliki satu tempat untuk base URL, bearer token, refresh, error mapping, dan request ID.
- Role guard untuk UX boleh ada di router, tetapi authorization yang sesungguhnya tetap di server.
- Jangan menyimpan refresh token di localStorage. Refresh cookie harus HttpOnly; access token simpan di memory aplikasi.

## 5. Arahan desain dan UX

### 5.1 Karakter visual

- Satu keluarga font utama (Inter variable atau sans-serif sejenis). Bangun karakter melalui weight, ukuran, tracking, dan leading—bukan banyak keluarga font.
- Warna dasar: background netral hangat, surface putih/soft-neutral, teks utama charcoal, teks sekunder abu-abu, border tipis. Sediakan satu aksen brand (misalnya deep teal atau indigo gelap) untuk primary action dan fokus.
- Warna semantik sukses/warning/error dipakai hanya saat memberi makna status. Selalu sertakan teks/ikon; jangan mengandalkan warna saja.
- Elevasi lebih banyak berasal dari kontras surface, border, dan typography daripada bayangan tebal atau gradien berlebihan.

### 5.2 Komposisi non-monoton dan tidak kaku

- Katalog: hero editorial dengan headline dan search dominan di satu sisi; sisi lain dapat berisi satu visual koleksi/insight kecil. Grid hasil buku boleh tidak seragam sepenuhnya, tetapi ukuran cover dan baseline judul konsisten.
- Detail buku: layout dua kolom tidak harus 50:50; cover menjadi anchor visual, informasi dan availability berada pada kolom lebih lebar.
- Dashboard: jangan menyusun semua KPI menjadi kartu identik. Gunakan satu KPI utama lebih besar, metrik pendamping lebih kecil, lalu chart yang diberi ruang sesuai prioritas.
- Admin: sidebar navigasi stabil, header kontekstual, tabel memanfaatkan lebar ruang; filter ditempatkan sebagai toolbar yang bisa diringkas pada layar kecil.
- Gunakan whitespace sebagai alat hierarki. Asimetri adalah komposisi, bukan alignment yang sembarangan.

### 5.3 Design tokens awal

Buat CSS variables, bukan hard-coded warna di tiap komponen:

```css
:root {
  --surface-canvas: #f5f4f0;
  --surface-panel: #ffffff;
  --surface-subtle: #eeede8;
  --text-primary: #202321;
  --text-secondary: #626862;
  --border-subtle: #dedfd8;
  --brand-primary: #245b55;
  --brand-primary-hover: #1d4944;
  --state-success: #356b4d;
  --state-warning: #8a5a16;
  --state-danger: #a23d36;
  --radius-card: 18px;
  --radius-control: 10px;
  --space-unit: 4px;
}
```

Warna di atas titik awal; uji contrast ratio pada kombinasi teks/surface dan revisi sebelum final.

### 5.4 Motion dan micro-interaction

| Elemen | Perilaku |
|---|---|
| Button | Hover/focus 120–160 ms; pressed state sedikit turun/gelap; loading menonaktifkan double submit. |
| Card buku | Elevasi/border berubah ringan pada hover; tidak perlu zoom besar. |
| Search/filter | Debounce input 250–350 ms; indikator hasil diperbarui tanpa lompatan layout. |
| Dialog/drawer | Opacity + translate pendek; fokus masuk/keluar terkelola. |
| Route/page | Transisi subtle 120–180 ms bila tidak menghambat navigasi. |
| Chart | Animasi masuk singkat; matikan animasi saat `prefers-reduced-motion`. |
| Table | Skeleton untuk loading awal; update state tanpa flashing seluruh halaman. |
| Toast | Muncul pada posisi konsisten, durasi cukup, dapat ditutup, tidak menutup kontrol. |

Batasi animasi umum sekitar 120–220 ms. Hindari parallax, animasi terus-menerus, cursor custom, angka yang berputar berlebihan, dan animasi yang memperlambat alur admin.

### 5.5 Feedback state

Setiap layar harus punya state `loading`, `success`, `empty`, `error`, dan `permission denied` bila relevan.
- Validasi form: pesan spesifik di bawah field.
- Aksi sukses: toast singkat + state data langsung diperbarui.
- Aksi berisiko (arsip buku, suspend anggota, dispensasi): dialog konfirmasi berisi dampak dan alasan.
- Kegagalan jaringan: pesan yang dapat ditindaklanjuti dan tombol retry; jangan menghapus form yang sudah diisi.
- Checkout/return: tampilkan ringkasan sebelum submit dan hasil perhitungan sesudah server mengonfirmasi.

## 6. Environment dan scripts

Script root yang disarankan: `dev`, `dev:client`, `dev:server`, `build`, `lint`, `typecheck`, `test`, `test:e2e`, `db:migrate`, `db:seed`, `db:studio`.

Aturan environment:
- `client` hanya memakai variabel publik berprefix `VITE_`; jangan memasukkan secret.
- Semua secret berada di server.
- Validasi environment pada startup dengan Zod dan hentikan startup bila env wajib tidak tersedia.
- Bedakan `.env.local`, `.env.test`, staging, dan production; jangan commit file rahasia.

## 7. Pengujian dan quality gate

- Unit: domain date/fine/policy, validators, permission helper.
- Integration: Express route + MySQL test database + Prisma migrations.
- Concurrency: dua checkout bersamaan pada satu eksemplar hanya satu berhasil.
- E2E: alur katalog, registrasi, login, riwayat, checkout/return admin, dispensasi, dashboard.
- UI: keyboard navigation, reduced motion, mobile layout, empty/error/loading state.
- CI wajib menjalankan lint, typecheck, unit/integration test, migration validation, build.


## 8. Referensi dokumentasi resmi

- Express 5 API dan persyaratan Node: https://expressjs.com/en/5x/api.html dan https://expressjs.com/en/5x/starter/installing.html
- Prisma ORM release status: https://www.prisma.io/docs/orm/release-status
- Prisma ORM 7 MySQL: https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/mysql
- Zod 4: https://zod.dev/
