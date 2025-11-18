# Thesis Repository System — Context

## High-Level Overview
- Production-ready platform for managing undergraduate theses end to end: submissions, admin review, public catalog, analytics.
- Backend is Node.js 18 with Express 4, EJS templates, Prisma 5 for PostgreSQL (15+). Optional Redis for caching; cron jobs handle embargo release.
- Front-end uses Tailwind, Alpine.js, Chart.js, Dropzone.js, PDF.js, Lucide icons. Localization is ID/EN via data-i18n attributes and JSON bundles.
- Authentication via Passport local strategy with express-session; RBAC currently models `SUPER_ADMIN` and `ADMIN`. Student-facing flows exist but repo is configured for admin-only uploads.

## Key Entry Points
- `server.js` bootstraps Express, sessions, Passport, static assets, and routes.
- `src/controllers` holds route handlers; e.g. `adminThesisController` for CRUD, `reviewController` for admin review workflow, `statisticsController` for analytics feeds.
- Views live under `views/` (EJS). `views/public/statistics.ejs` is especially large and implements the multi-tab statistics/lifecycle UI entirely client-side.
- Prisma schema: `prisma/schema.prisma`, migrations under `prisma/migrations/`. Current enum `ThesisStatus` only has `DRAFT` and `APPROVED`. Older artifacts (docs/seeds/stubs) still reference `PENDING/REJECTED`—keep this discrepancy in mind when touching review logic or seeds.

## Project Structure Highlights
- `src/config`: database, auth, caching.
- `src/middleware`: auth guards, CSRF, validation.
- `src/services`: domain logic (embargo jobs, statistics aggregation, email stubs).
- `views/admin` / `views/public`: server-rendered UI. Admin dashboard is in `views/admin/dashboard.ejs`; review UI in `views/admin/review`.
- `public/`: static assets + uploaded thesis files (under `public/uploads/theses/{id}`).
- `prisma/seed*.js`: scripts for populating demo data. `seed-enhanced` still creates `PENDING` theses; adjust before running against the trimmed enum.
- `docs/` + numerous `TEST_REPORT_*.md` files capture QA findings per feature.
- Utility/testing scripts (.cjs/.js) at repo root generate automated audit reports (loading state, localization, chart rendering, etc.). They rely on headless parsing of rendered HTML, not a browser.

## Data & Workflow Notes
- Theses reference departments, advisors, examiners via Prisma relations. `ResearchMethod` enum is stored upper-case (`QUALITATIVE`, etc.).
- Statistik publik memakai data agregat yang disisipkan server (mis. `allThesesForTrend`) untuk menghitung tren dan rekomendasi langsung di sisi klien.
- Review workflow historically: `DRAFT → PENDING → APPROVED/REJECTED`. Latest migration removed `PENDING/REJECTED`, but controllers/UI still expect them. If you work on review features, align business logic, views, and seeds with the simplified two-state model or reintroduce missing states intentionally.
- Embargo automation is handled via `src/jobs/embargoJob.js`, scheduled by cron expression `EMBARGO_CRON_SCHEDULE` (default `1 0 * * *`).
- Offline mode: repo includes stub modules (`src/utils/stubs`) so code can run without installing heavy dependencies. When relying on stubs, confirm behavior matches real Prisma/bcrypt/etc.

## Environment & Scripts
- Copy `.env.example` to `.env`. Required vars include `DATABASE_URL`, `SESSION_SECRET`, `STATS_SALT`. Optional ones control Redis, caching, slow-query logging, etc.
- Scripts (`package.json`):
  - `npm run dev`: nodemon server.
  - `npm start`: production run.
  - `npm run seed`: runs Prisma seed (adjust for enum mismatch).
  - `npm run format`: Prettier.
- Tests aren’t wired into `npm test`. Instead, discrete scripts such as `test-loading-state.cjs`, `test-tooltip-completeness.cjs`, `test-keyword-lifecycle.js`, etc., produce Markdown/JSON reports. Consult existing `TEST_REPORT_*.md` before modifying features they cover.

## Frequent References
- `README.md`: setup, architecture, troubleshooting.
- `MIGRATION_GUIDE.md`: describes removal of `PENDING` status (still mentions `REJECTED`—outdated).
- `IMPLEMENTATION_REPORT.md`: documents recent change dropping `REJECTED` from Prisma schema but not yet from controllers/views.
- `FIXES_REQUIRED.md`: backlog of outstanding bugs (e.g., keyword lifecycle stage ordering).
- QA reports (`TEST_REPORT_*`) document expectations per feature—review when changing corresponding UI logic.

## Gotchas for Contributors
- Git repo may contain large generated files and a populated `node_modules/`; avoid editing those directly.
- Some scripts expect Indonesian localization; when adding UI strings, update `data-i18n` catalogs and tests.
- Statistics page JS is lengthy (~4k lines). When editing, keep CSP-safe patterns (no inline event handlers) and re-run relevant test scripts.
- Seed scripts and stubs lag behind schema changes; keep them in sync to avoid confusing future agents.
- When adjusting Prisma schema, regenerate client (`npx prisma generate`) and update stubs/mocks/docs simultaneously.

## When in Doubt
- For UX/business questions, inspect the related TEST_REPORT and FIXES_REQUIRED entries—they usually explain intended behavior.
- Before running destructive migrations or seeds, check `backups/` for snapshots (e.g., `backup_before_remove_pending_*.sql`).
- If review workflow is touched, ensure admin dashboard stats, review controller, and EJS views agree on available statuses and actions.
