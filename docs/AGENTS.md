# Repository Guidelines

## Project Structure & Module Organization
- `server.js` bootstraps Express, sessions, Passport, localization, and routes.
- `src/` contains actual logic: controllers (admin/review/statistics), middleware, services, config, and job runners (embargo cron). Treat `src/utils/stubs/` as offline fallbacks only.
- `views/` holds EJS templates split into `admin/` and `public/`; `views/public/statistics.ejs` embeds the frontend logic for analytics.
- `prisma/` hosts the schema and migrations; run `npx prisma generate` after schema edits.
- Static assets plus thesis uploads live under `public/`.
- QA scripts and generated reports sit at repo root (e.g., `test-loading-state.cjs`, `TEST_REPORT_*.md`).

## Build, Test, and Development Commands
- `npm install` – fetch dependencies (required for real Prisma/Express; stubs are only for sandbox use).
- `npm run dev` – start the server with nodemon (ports default to 3000).
- `npm start` – production server without auto-reload.
- `npm run seed` – execute Prisma seed; ensure enum values (`ThesisStatus`) match the current schema before running.
- Tests are individual scripts: e.g., `node test-loading-state.cjs` or `node test-keyword-lifecycle.js`. Reference each script’s README snippet before running.

## Coding Style & Naming Conventions
- JavaScript/TypeScript files use 2-space indentation, `const/let` over `var`, and ES modules (`import/export`).
- Keep strings single-quoted unless template literals are needed. Localization uses `data-i18n` keys—add translations when introducing UI text.
- Run `npm run format` (Prettier) before submitting patches; avoid editing generated files (node_modules, report JSON) except when regenerating intentionally.

## Testing Guidelines
- Each analytics/UI feature has a companion script (e.g., loading state, localization, tooltip completeness). Mention which scripts were run in PRs.
- When adding logic under `views/public/statistics.ejs`, ensure CSP-safe patterns (no inline handlers) so automated tests continue to parse the DOM.
- Keep deterministic sample data for tests; if touching seeds/migrations, update any fixtures the scripts rely on (JSON summaries, README instructions).

## Commit & Pull Request Guidelines
- Commit messages follow concise imperative style (`Fix lifecycle stage ordering`). Group related changes; don’t bundle schema edits with UI tweaks unless necessary.
- Pull requests should describe intent, list key files touched, note manual/automated tests executed, and include screenshots/GIFs for UI changes.
- Link related FIXES_REQUIRED entries or test reports so reviewers can verify regression coverage quickly.
