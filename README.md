# SUAKA: Sistem Unggah-Akses Karya Akademik

**Author:** Gusnaldi Kristiadi Syah  
**Email:** gusnaldikrist@gmail.com  
**LinkedIn:** https://id.linkedin.com/in/tristiadis  

SUAKA is an institutional repository platform for managing, preserving, and publishing undergraduate theses. Built with Node.js, Express, and PostgreSQL, the application provides an administrative workspace for library staff to review and catalogue research works, alongside a public discovery portal for open access research.

## Features

- Public discovery portal: Full-text search, multi-criteria filtering (faculty, department, year, research method), bilingual abstract display (Indonesian and English), inline PDF preview, and citation export in APA 7th and BibTeX formats.
- Guest access by design: Public visitors access repository records anonymously without user registration. Restricted or embargoed files redirect access requests directly to library staff.
- Thesis management workflow: Internal review queue for librarians (Draft to Approved), metadata cataloguing, and file attachments.
- Access control and embargo: Timed embargo scheduling with node-cron, automatic release tasks, and permission checks on file downloads.
- Institutional master data: Management interfaces for faculties, departments, supervisors, examiners, research methods, FAQs, and library service pages.
- Backup and recovery: Multi-mode backups (full archives, database-only dumps, and physical file packages) with optional encryption, path traversal guards, and live restore monitoring.
- Security controls: Passport.js authentication, rate-limited login endpoints, configurable login paths, session management with Redis, CSRF token validation, and Helmet headers.
- Analytics and reporting: Usage metrics for views and file downloads, anonymized IP tracking, and administrative statistics charts.

## Technology stack

- **Runtime:** Node.js 18+ (tested on Node 24 LTS and Node 25)
- **Application framework:** Express.js 4 and EJS templates
- **Database and ORM:** PostgreSQL 15+ with Prisma 5
- **Authentication:** Passport.js (Local strategy) with express-session
- **CSS and styling:** Tailwind CSS v3 compiled locally via CLI, self-hosted Inter fonts
- **Client helpers:** Alpine.js, Chart.js, PDF.js, Choices.js
- **Caching and sessions:** Redis 6+
- **Background jobs:** node-cron
- **Logging:** Winston
- **Test suite:** Jest with 35 test suites and 587 automated tests (100% pass)

## Prerequisites

- Node.js 18.x or newer (Node 20 or 24 LTS recommended)
- npm (bundled with Node.js)
- PostgreSQL 15 or newer
- Redis 6 or newer (used for sessions and caching)

## Installation

1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```

2. Configure environment settings:
   ```bash
   cp .env.example .env
   ```
   Open `.env` and fill in your database credentials and secret keys. Both `SESSION_SECRET` and `CSRF_SECRET` must contain at least 12 characters and avoid placeholder text.

3. Run database migrations:
   ```bash
   npx prisma migrate deploy
   npx prisma generate
   ```

4. Seed default reference data:
   ```bash
   npm run seed
   ```
   This command provisions default research methods and creates the initial administrator account (`superadmin`).

5. Compile frontend styles:
   ```bash
   npm run build:css
   ```

6. Start the application:
   ```bash
   # Development mode with Nodemon
   npm run dev

   # Production mode
   npm start
   ```

Open http://localhost:3000 in your browser. Library administrators can log in at `/login` (or at the custom path set in `ADMIN_LOGIN_PATH`) using username `superadmin` and the default password `ChangeMe123!SuperSecure`. Change this password immediately after your first sign in.

## Environment variables

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection URL (required). |
| `SESSION_SECRET` | Secret key for signing sessions. Must be at least 12 characters (required). |
| `CSRF_SECRET` | Pepper string for generating CSRF tokens. Must be at least 12 characters (required). |
| `COOKIE_SECRET` | CSRF cookie signing secret (defaults to `SESSION_SECRET`). |
| `PORT` | HTTP port for the web server (default: `3000`). |
| `NODE_ENV` | Environment mode (`development` or `production`). |
| `ADMIN_LOGIN_PATH` | Custom path for the administrative login form (default: `/login`). |
| `REDIS_URL` | Redis connection URL for session storage and cache. |
| `STATS_SALT` | Random salt used to hash visitor IP addresses for privacy-friendly analytics. |
| `LOGIN_MAX_ATTEMPTS` | Allowed login failures before a temporary lockout (default: `5`). |
| `LOGIN_LOCKOUT_MINUTES` | Lockout duration in minutes after failed attempts (default: `15`). |
| `EMBARGO_CRON_SCHEDULE` | Cron expression for the daily embargo release task (default: `1 0 * * *`). |
| `UNIVERSITY_NAME` | Default institution name used across metadata and views. |
| `STATIC_CACHE_SECONDS` | Cache duration in seconds for static assets. |
| `TRUST_PROXY` | Set to `true` when the application runs behind a reverse proxy such as Nginx. |

See `.env.example` for the full list of configuration options.

## Testing

The test suite runs with Jest under Node.js ES module support:

```bash
# Run all automated tests
npm test

# Run unit tests only
npm run test:unit

# Run integration tests only
npm run test:integration

# Run backup and restore test suites
npm run test:backup
npm run test:restore

# Run tests with code coverage
npm run test:coverage
```

## Troubleshooting

| Issue | Resolution |
| --- | --- |
| Cannot connect to PostgreSQL | Check `DATABASE_URL` in `.env`, verify database service status, and run `npx prisma migrate deploy`. |
| Login lockout triggered | Adjust `LOGIN_MAX_ATTEMPTS` or `LOGIN_LOCKOUT_MINUTES` in `.env`, or clear rows from the `auth_lockouts` table. |
| Redis unavailable | Verify that Redis is running and accessible at `REDIS_URL`. Redis is required for session persistence and caching. |
| File uploads fail | Verify directory write permissions on `public/uploads/` and confirm files match accepted MIME types and size limits. |
| Embargo release not running | Check `EMBARGO_CRON_SCHEDULE` in `.env` and verify PM2 or Node logs for `src/jobs/embargoJob.js` execution records. |
| CSRF validation errors | Ensure form submissions include the `_csrf` token field and requests carry valid session cookies. |

## Project structure

```
.
├── docs/                # Architecture, guides, and security documentation
├── prisma/              # Prisma schema, migrations, and seed scripts
├── public/              # Static files (compiled CSS, local fonts, vendor scripts)
├── src/                 # Application source code
│   ├── config/          # Environment, passport, session, and path configurations
│   ├── controllers/     # Route controllers for public and admin features
│   ├── middleware/      # Authentication, rate limiting, and security filters
│   ├── routes/          # Express route definitions
│   ├── services/        # Business logic for theses, backups, and metrics
│   └── utils/           # Helpers and Winston logger
├── views/               # EJS layout and page templates
├── server.js            # HTTP server entry point
├── package.json         # Package dependencies and task scripts
└── README.md            # System documentation
```

## License

This project is licensed under the [MIT License](LICENSE).
