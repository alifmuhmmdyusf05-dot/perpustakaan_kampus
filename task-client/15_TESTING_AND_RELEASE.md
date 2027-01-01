# 15 — Testing & Release Gate

## 1. Test layers

### Unit
- Formatter IDR, tanggal date-only dan UTC timestamp.
- Query param parsing/serialization.
- Enum display labels.
- Auth redirect and role permission helpers.
- Error mapper dan idempotency key reuse behavior.

### Component
- Form fields, validation, password visibility.
- Search/filter bar and URL sync.
- Pagination and sort controls.
- Status badges.
- Confirmation dialog.
- Toast and inline alert behavior.
- Skeleton/empty/error state components.

### Integration/UI
- React Query states with mocked API responses.
- 401 refresh success/failure, no infinite refresh loop.
- Cache clear on logout/account switch.
- Mutation conflict mapping.
- Chart with zero data/one series/multiple series.

### E2E (Playwright)
1. Public homepage -> catalog search/filter -> book detail.
2. Student register -> pending confirmation -> email verification state -> login.
3. Lecturer register/login and member profile/security.
4. Member loan list filter and detail.
5. Admin login -> dashboard range changes.
6. Admin members search/filter -> suspend/activate -> reset email request.
7. Admin create/edit/archive book -> add/update copy.
8. Admin category create/edit/archive.
9. Admin checkout -> return with GOOD/REPAIR/LOST branch.
10. Dispensation and correction only when API contract supports it.

## 2. Responsive test matrix

At minimum validate:
- Wide desktop: admin shell, tables, dashboard chart.
- Laptop: full admin workflow.
- Tablet: nav collapse, filters, detail layouts.
- Mobile portrait: public catalog, book detail, auth forms, member loans, admin list/workflow.
- Narrow viewport and browser zoom: no accidental global horizontal overflow.

## 3. Accessibility checks

- Keyboard only through public nav, forms, dialogs, filters, tables/actions.
- Visible focus on all interactive controls.
- Screen reader label/error associations.
- Contrast checks for text/status/disabled/focus.
- Reduced motion mode.
- Chart accessible summary or table representation.

## 4. Visual quality review

Review all representative pages against `DESIGN_DIRECTION.md` and `DESIGN_SYSTEM.md`:
- Homepage/catalog — editorial composition, search priority, cover rhythm.
- Detail book — object-first, status proximity.
- Login/register — focus and calm.
- Member loans — status/date clarity.
- Dashboard — varied but balanced hierarchy, not KPI card wall.
- Admin tables — legibility and task efficiency.
- Checkout/return — clear review and result states.

## 5. Release gate

A task is done only when:
- TypeScript typecheck passes.
- Lint/format checks pass.
- Unit/component tests pass.
- Relevant E2E flow passes.
- Build succeeds.
- No secrets are exposed in client bundle.
- No refresh/access token persistent storage.
- No unapproved API routes/fields introduced.
- No fake chart/placeholder metric in production UI.
- Loading/error/empty/forbidden states are implemented.
- Reduced motion, keyboard, and mobile checks are recorded.

## 6. Handoff for each module

Each PR/task handoff must include:
- Routes affected.
- API endpoints consumed.
- DTO/query changes, if any.
- Screenshots or short capture for desktop/mobile.
- Test results.
- Known blockers/contract gaps.
- Confirmation of visual and motion checklist.
