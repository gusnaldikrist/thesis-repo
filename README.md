# Thesis Repository System

**System Name:** SUAKA: Sistem Unggah-Akses Karya Akademik  
**Author:** Gusnaldi Kristiadi Syah  
**Email:** gusnaldikrist@gmail.com  
**LinkedIn:** https://id.linkedin.com/in/tristiadis

A production-ready repository platform for managing undergraduate theses. The system supports student submissions, librarian review workflows, public discovery, and analytics while remaining deployable on commodity infrastructure.

## Features

- 🔐 Authentication with Passport.js, role-based access control, and login lockout protection.
- 🧾 End-to-end thesis submission wizard with auto-save drafts, advisor assignment, and embargo-aware file uploads.
- 🗃️ Comprehensive admin dashboard for managing faculties, departments, lecturers, student accounts, and review queues.
- 📊 Embedded statistics tracking for views, downloads, and metadata exports plus interactive admin analytics.
- 🌐 Public discovery portal featuring search (full-text enabled), browse by faculty/year/department, and SEO friendly thesis pages with PDF preview and RIS export.
- 🗂️ Scheduled embargo auto-release job, manual override controls, and access-level enforcement on downloads.
- 🌍 Indonesian/English localisation with language switcher across public and authenticated interfaces.
- ⚙️ Redis-backed caching + session persistence, HTTP compression, and Prisma query monitoring for high-traffic deployments.

## Technology Stack

- **Runtime:** Node.js 18 LTS
- **Framework:** Express.js 4 + EJS templating
- **ORM:** Prisma 5 with PostgreSQL 15+
- **Authentication:** Passport.js (Local strategy) & express-session
- **Upload Handling:** Multer + custom file pipeline with checksum validation
- **Front-end Helpers:** Tailwind CSS, Alpine.js, Chart.js, Dropzone.js, PDF.js, Lucide Icons
- **Background Tasks:** node-cron for embargo automation
- **Caching & Metrics:** Redis (sessions + cache), Winston logging, Prisma instrumentation

## Prerequisites

- Node.js **18.x** or later
- npm (bundled with Node.js) or Yarn
- PostgreSQL **15+**
- Redis **6+** (required for session store and recommended caching)
- Recommended: ClamAV or similar for virus scanning uploaded PDFs (optional)

## Installation

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Create environment configuration**
   ```bash
   cp .env.example .env
   ```
3. **Set environment variables** (see [Environment Variables](#environment-variables)).
4. **Prepare the database**
   ```bash
   npx prisma migrate dev --name init
   npx prisma generate
   ```
5. **Seed reference data** (optional but recommended for demos)
   ```bash
   npm run seed
   ```
6. **Start the development server**
   ```bash
   npm run dev
   ```

> **Offline mode** – The repository bundles lightweight stubs for critical dependencies (Express, Prisma Client, bcrypt, etc.) so the codebase remains importable in sandboxed environments. In production, always run `npm install` to use the official packages.

## Environment Variables

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (required). |
| `SESSION_SECRET` | Strong random string for signing sessions (required). |
| `COOKIE_SECRET` | CSRF cookie signing secret (defaults to `SESSION_SECRET`). |
| `PORT` | HTTP port (default: `3000`). |
| `NODE_ENV` | `development` or `production` (affects logging and security defaults). |
| `LOGIN_MAX_ATTEMPTS` | Maximum login attempts before lockout (default: `5`). |
| `LOGIN_LOCKOUT_MINUTES` | Lockout duration in minutes (default: `15`). |
| `STATS_SALT` | Salt used when hashing IP addresses for anonymised statistics (required for GDPR compliance). |
| `REDIS_URL` | Redis connection string (`redis://`…), required for session store and shared cache. |
| `CSRF_SECRET` | Strong secret pepper combined with per-session tokens (required). |
| `CACHE_PREFIX` | Cache namespace prefix (default: `thesis`). |
| `STATIC_CACHE_SECONDS` | Cache-Control max-age for static assets (default: `86400`). |
| `EMBARGO_CRON_SCHEDULE` | Cron expression for embargo release job (default: `1 0 * * *`). |
| `UNIVERSITY_NAME` | Displayed in metadata exports and public pages (default: `University Thesis Repository`). |
| `PRISMA_SLOW_QUERY_THRESHOLD` | Milliseconds before a query is logged as slow (default: `1000`). |
| `PRISMA_LOG_QUERIES` | Set to `true` to log all Prisma queries (verbose). |
| `CSRF_COOKIE_NAME` | Override CSRF cookie key (default: `_csrf`). |
| `TRUST_PROXY` | Set to `true` when running behind a reverse proxy (default: auto-enabled in production). |
| `TRUST_PROXY_HOPS` | Number of proxy hops to trust when `TRUST_PROXY` is enabled (default: `1`). |

Review `.env.example` for the complete list, including optional performance and security toggles.

## Running Locally

```bash
npm run dev
```

The command starts the Express server with Nodemon, compiles Tailwind via CDN, and auto-loads locale/i18n resources. Access http://localhost:3000 and log in with seeded credentials (`admin` / `admin123`).

### Scripts

- `npm start` – production server without Nodemon
- `npm run dev` – development server with auto-reload
- `npm run seed` – run the Prisma seed script
- `npm run format` – format the codebase with Prettier
- `npm test` – reserved for future automated tests

## Testing

Unit/integration tests are pending. Until then, manual smoke tests include:

1. Student login, thesis submission across all five steps, and final submission for review.
2. Admin review approval, request changes, and rejection flows.
3. Public search, browse, PDF preview, download, and RIS export.
4. Statistics dashboard refresh after view/download/export activity.

Add automated suites under `tests/` and wire them into `npm test` as the project evolves.

## Deployment Guide

High-level deployment guidance is provided in [`docs/deployment.md`](docs/deployment.md). It covers:

- Railway/Render quick start
- VPS setup (Ubuntu on DigitalOcean/Linode)
- AWS/GCP production considerations
- Database provisioning and migrations
- SSL, reverse proxies, and monitoring hooks

## Troubleshooting

| Issue | Resolution |
| --- | --- |
| Cannot connect to PostgreSQL | Verify `DATABASE_URL`, ensure the DB accepts remote connections, and run `npx prisma migrate deploy`. |
| Login lockout triggered unexpectedly | Adjust `LOGIN_MAX_ATTEMPTS` / `LOGIN_LOCKOUT_MINUTES` and clear the `auth_lockouts` table if necessary. |
| Redis unavailable | Sessions and cache require Redis. Verify the service is reachable at `REDIS_URL` and restart the app once the connection succeeds. |
| PDF preview fails | Confirm files are valid PDFs and accessible in `public/uploads/theses/{id}`; check server logs for Multer errors. |
| Embargo job not running | Ensure `EMBARGO_CRON_SCHEDULE` is valid and the server imports `src/jobs/embargoJob.js` (done in `server.js`). |
| CSRF token mismatch | Include `<%- include('partials/csrf') %>` within forms and clear stale cookies during development. |

## Project Structure

```
.
├── docs/                # Extended documentation
├── prisma/              # Prisma schema & migrations
├── public/              # Static assets (CSS, JS, uploads)
├── src/                 # Application code (config, controllers, services, middleware)
├── views/               # EJS templates
├── server.js            # Entry point
├── package.json         # Scripts and dependencies
└── README.md            # This file
```

## License

This project is released under the [MIT License](LICENSE).
