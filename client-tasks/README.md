# Client Tasks — Sistem Informasi Perpustakaan Kampus

Paket ini adalah backlog implementasi frontend React + TypeScript. Struktur task mengikuti pola server task: satu folder untuk satu modul, satu `TASK.md` sebagai sumber pekerjaan modul.

## Isi paket

- `DESIGN.md` — aturan desain visual, layout, typography, warna, motion, feedback, responsive, dan accessibility.
- `modules/00` sampai `modules/17` — 18 modul client dengan task atomik.
- `IMPLEMENTATION_ORDER.md` — dependensi dan urutan pengerjaan.
- `CLIENT_TARGET_STRUCTURE.md` — target struktur folder client.
- `GLOBAL_ACCEPTANCE.md` — syarat kelulusan keseluruhan frontend.
- `OPEN_DECISIONS.md` — keputusan client/API yang sudah diputuskan (30 Desember 2026); berlaku sebagai kontrak MVP.

## Cara menggunakan

1. Selesaikan modul sesuai `IMPLEMENTATION_ORDER.md`.
2. Baca `DESIGN.md` sebelum mengerjakan halaman visual dan review ulang setelah selesai.
3. Kerjakan task checklist dari atas ke bawah; task yang punya dependency jangan dimulai sebelum dependency selesai.
4. Jangan mengubah kontrak endpoint hanya untuk mempermudah UI. Jika API kurang, catat kebutuhan dan update `docs/API_SPEC.md` serta `docs/openapi.yaml` melalui review.
5. Tandai modul `DONE` hanya jika semua kriteria Definition of Done terpenuhi dan pengujian lulus.

## Aturan arsitektur client

- `features/` untuk domain/fitur, `components/ui/` untuk primitive reusable, `app/` untuk router/provider, `lib/` untuk API/query/utilitas bersama.
- React Query untuk server state. State lokal dipakai untuk dialog, tab, input sementara, atau wizard step.
- React Hook Form + Zod untuk form.
- OpenAPI generated types untuk kontrak API jika tersedia.
- Route guard hanya untuk UX; keamanan tetap di server.
- Access token disimpan di memory; refresh token menggunakan HttpOnly cookie dari server.
- Jangan melakukan hitung ulang denda, due date, status overdue, atau status copy sebagai sumber kebenaran di client.

## Perintah umum

```bash
cd client
pnpm install
pnpm dev
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Sesuaikan command bila package manager final bukan pnpm, tetapi gunakan satu package manager dan commit lockfile.
