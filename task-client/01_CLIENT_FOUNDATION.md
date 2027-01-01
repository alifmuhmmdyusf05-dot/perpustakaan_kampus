# 01 — Client Foundation

## Tujuan

Membangun pondasi React yang modular, typed, mudah dites, dan siap menerima fitur tanpa membuat satu file besar yang menggabungkan routing, API, form, dan layout.

## Technology baseline

Gunakan versi package yang kompatibel dan lock di `pnpm-lock.yaml`. Baseline dari Project Structure:

**Runtime:** `react`, `react-dom`, `react-router`, `@tanstack/react-query`, `react-hook-form`, `@hookform/resolvers`, `zod`, `openapi-fetch`, `@tanstack/react-table`, `recharts`, `motion`, `lucide-react`, `sonner`, `clsx`, `tailwind-merge`, `class-variance-authority`, `date-fns`, `tailwindcss`, `@tailwindcss/vite`.

**Development/test:** `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `playwright`, `openapi-typescript`, `eslint`, `prettier`.

Gunakan Radix UI hanya untuk primitive yang memang dibutuhkan (dialog, dropdown, popover, tabs, tooltip, select). `shadcn/ui` boleh menjadi sumber primitive yang disalin lalu ditata ulang; jangan memasang semua komponennya secara default.

## Struktur folder target

```text
client/
├── public/
├── src/
│   ├── app/                       # bootstrap, providers, route config
│   ├── routes/                    # route-level composition/guards
│   ├── pages/
│   │   ├── public/                # Home, catalog, book detail
│   │   ├── auth/                  # login, register, verify, reset
│   │   ├── member/                # profile, security, loans
│   │   └── admin/                 # dashboard, members, books, loans
│   ├── features/
│   │   ├── catalog/
│   │   ├── auth/
│   │   ├── profile/
│   │   ├── loans/
│   │   ├── members/
│   │   ├── books/
│   │   ├── categories/
│   │   └── dashboard/
│   ├── components/
│   │   ├── ui/                    # buttons, fields, dialog primitives
│   │   ├── layout/                # shell, sidebar, topbar, footer
│   │   ├── feedback/              # toast, inline alert, skeleton, empty
│   │   └── data-display/          # table, status badge, charts
│   ├── hooks/
│   ├── lib/                       # formatters, date, permission helpers
│   ├── services/                  # API client, query keys, DTO helpers
│   ├── styles/                    # tokens.css, globals.css
│   └── main.tsx
├── index.html
├── vite.config.ts
└── package.json
```

Feature folder owns its query hooks, schemas, API functions, and feature-specific components. `pages/` composes features; pages must not become business-logic containers.

## Implementation tasks

### A. Bootstrap

- Set up Vite + React + TypeScript with strict type checking.
- Add path aliases and lint/format scripts.
- Set up global style entry point, font loading strategy, CSS variables, and `prefers-reduced-motion` baseline.
- Add environment validation for public `VITE_` variables only.
- Never place SMTP secret, database secret, JWT secret, or any backend credential in client environment.

### B. Application providers

- Create `AppProviders` for QueryClient, router dependencies, theme/tokens if needed, and toast host.
- Configure a single QueryClient with deliberate `staleTime`, `gcTime`, retry rules and mutation behavior. Do not retry non-idempotent transactions blindly.
- Add error boundary at application and route level with recovery actions.
- Add `Suspense`/lazy route boundaries only when loading state is visually designed; avoid blank screens during chunk load.

### C. Routing

- Implement route list from `00_PRODUCT_SCOPE_AND_EXECUTION.md`.
- Public routes must work without session.
- Member/admin routes must preserve intended destination during auth redirect.
- Use route-level lazy loading for large admin sections if beneficial.
- Implement `PublicOnly`, `RequireMember`, `RequireAdmin` as UX helpers. Do not treat them as security boundaries.
- Handle unknown route (404), unauthenticated (login redirect), forbidden role (403 page), and suspended/disabled account messaging.

### D. Shared code

- Add centralized IDR formatter using `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` for user-facing whole-rupiah amounts. Preserve decimal strings in DTO layer.
- Add date display helpers that interpret date-only values as campus calendar dates, not as UTC timestamps that may shift a day.
- Add enum label maps for roles, account statuses, loan statuses, copy statuses, return conditions, and lost resolution. Keep raw enum values in application state; localize only at display boundary.
- Add query-key factories by feature. Every query key containing user-specific data must include a user/session identity or be fully cleared on logout/account switch.
- Avoid generic helpers that hide endpoint-specific behavior.

## Environment contract

- `VITE_API_BASE_URL` — public base URL to backend API origin/base; append `/api/v1` in one designated place only.
- Optional public app title/analytics flags only if agreed by implementation.
- No secret in `VITE_` variables.

## Acceptance criteria

- `pnpm --filter client dev`, `build`, `lint`, `typecheck`, and `test` work.
- Route smoke tests cover public, member, admin, unknown, and forbidden routes.
- Refresh token never enters JavaScript storage.
- Feature modules can be developed independently without circular imports.
- Shared layout and component primitives follow the design task documents.
