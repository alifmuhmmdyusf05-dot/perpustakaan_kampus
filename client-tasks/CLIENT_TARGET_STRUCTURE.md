# Client Target Structure

Target struktur client terpisah dari server. Contoh ini bersifat target; file dapat ditambahkan sesuai kebutuhan task, tetapi tanggung jawab folder harus tetap jelas.

```text
client/
├── public/
│   ├── fonts/                    # font self-hosted bila lisensi/aset tersedia
│   └── images/                   # aset statis brand/fallback cover
├── src/
│   ├── app/
│   │   ├── App.tsx
│   │   ├── router.tsx
│   │   └── providers/
│   ├── components/
│   │   ├── ui/                   # Button, Input, Dialog, Badge, Skeleton...
│   │   ├── layout/               # PublicLayout, MemberLayout, AdminLayout
│   │   ├── feedback/             # toast, inline notice, error state
│   │   └── navigation/
│   ├── features/
│   │   ├── auth/
│   │   ├── profile/
│   │   ├── catalog/
│   │   ├── books/
│   │   ├── member-loans/
│   │   ├── admin/
│   │   ├── admin-dashboard/
│   │   ├── admin-members/
│   │   ├── admin-books/
│   │   ├── admin-categories/
│   │   ├── admin-inventory/
│   │   ├── admin-transactions/
│   │   ├── admin-returns/
│   │   └── admin-history/
│   ├── lib/
│   │   ├── api/                  # request wrapper, ApiError, token memory
│   │   ├── query/                # QueryClient, query key factory
│   │   ├── format/               # date, currency, text formatters
│   │   └── utils/
│   ├── styles/
│   │   ├── tokens.css
│   │   ├── global.css
│   │   └── motion.css
│   ├── tests/
│   │   ├── mocks/
│   │   ├── setup.ts
│   │   └── a11y/
│   ├── main.tsx
│   └── vite-env.d.ts
├── e2e/
├── index.html
├── .env.example
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
└── playwright.config.ts
```

## Pola folder feature

```text
feature-name/
├── api/                 # request function dan DTO feature
├── components/          # komponen khusus feature
├── hooks/               # query, mutation, URL state
├── pages/               # route-level page
├── schemas/              # Zod form/request schemas
└── types.ts              # tipe internal bila diperlukan
```

Tidak semua feature harus mempunyai seluruh subfolder. Hindari folder kosong dan jangan memaksa abstraksi yang belum dipakai.

## Prinsip penempatan

- Komponen yang memahami aturan satu domain berada di `features/<domain>/components`.
- Komponen visual generik berada di `components/ui`.
- API calls ditempatkan pada feature, transport wrapper pada `lib/api`.
- Format tanggal/rupiah generik pada `lib/format`; jangan menduplikasi formatter.
- Provider global di `app/providers`, bukan di tiap page.
