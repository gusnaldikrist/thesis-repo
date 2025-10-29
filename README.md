# Thesis Repository System

A Node.js-based repository management system for academic theses. This project provides a foundation for building features such as thesis submission, review workflows, and administrative management.

## Features

- Express.js server configured with EJS templating
- Prisma ORM with PostgreSQL datasource
- Session management and Passport.js integration scaffolding
- Structured project layout for maintainable development
- Prettier for consistent code formatting

## Getting Started

### Prerequisites

- Node.js 18 LTS or later
- npm or yarn package manager
- PostgreSQL 15 or later
- Redis 6 or later (optional, enables shared cache across instances)

### Installation

1. Install project dependencies:
   ```bash
   npm install
   ```

2. Create a `.env` file based on the provided `.env.example`:
   ```bash
   cp .env.example .env
   ```

3. Update the environment variables in `.env` with your configuration values. At minimum provide:
   - `DATABASE_URL` – PostgreSQL connection string
   - `SESSION_SECRET` – cryptographically secure string for session signing
   - `COOKIE_SECRET` – secret for signing CSRF cookies (defaults to `SESSION_SECRET` if omitted)
   - `LOGIN_MAX_ATTEMPTS` / `LOGIN_LOCKOUT_MINUTES` – optional controls for login lockout thresholds
   - `STATS_SALT` – salt used when hashing IP addresses for anonymised statistics logs
   - `REDIS_URL` – Redis connection string for distributed caching (defaults to in-memory cache if omitted)
   - `CACHE_PREFIX` – namespace prefix for cache keys (defaults to `thesis`)
   - `STATIC_CACHE_SECONDS` – override for static asset cache-control max-age (defaults to 86400 seconds)
   - `PRISMA_SLOW_QUERY_THRESHOLD` – log warning for queries taking longer than the specified milliseconds (defaults to 1000)
   - `PRISMA_LOG_QUERIES` – set to `true` to emit Prisma query logs for debugging

4. Initialize the database schema and generate the Prisma Client:
   ```bash
   npx prisma migrate dev --name init
   npx prisma generate
   ```

5. (Optional) Populate the database with sample data:
   ```bash
   npm run seed
   ```

6. Start the development server:
   ```bash
   npm run dev
   ```

### Offline development stubs

In restricted environments where npm packages cannot be downloaded, the project ships with lightweight fallbacks for Express, Passport, Prisma Client, bcrypt, and the Prisma CLI. These shims allow configuration files to load and commands such as `npx prisma format` to succeed for documentation purposes. When working in a fully connected environment you should still run `npm install` so the real packages replace the stubs.

### Available Scripts

- `npm run dev` – start the development server with hot-reload using Nodemon
- `npm start` – run the server in production mode
- `npm run format` – format code using Prettier
- `npm run seed` – execute the Prisma seed script to insert reference data

### Performance & monitoring

- **HTTP compression** – responses are compressed automatically when the `compression` package is available.
- **Static asset caching** – assets served from `public/` include cache headers (`max-age` defaults to one day, HTML stays non-cacheable).
- **Application caching** – expensive read operations (homepage stats, search results, thesis details, browse lists, and admin statistics) are cached for several minutes. Redis is used when configured, otherwise an in-memory store is utilised.
- **Prisma instrumentation** – slow queries (default >1000 ms) are logged via Winston. Enable verbose query logging by setting `PRISMA_LOG_QUERIES=true`.
- **Statistics invalidation** – view/download/metadata events flush cached aggregates so dashboards stay accurate.

### Embargo automation

- A daily embargo auto-release job runs via [`node-cron`](https://www.npmjs.com/package/node-cron) to publish files whose
  embargo date has passed. Configure the schedule with the `EMBARGO_CRON_SCHEDULE` environment variable (default `1 0 * * *`, i.e.
  00:01 server time).
- Administrators can manually trigger a release or review embargoed assets from **Admin → Thesis Management → Embargo Monitor**.
  The manual action posts to `/admin/embargo/release-expired` and returns a flash summary of released files.

### Database Migrations & Seeding

- **Create and apply migrations** – generates SQL migration files and syncs the database schema. Run this when you modify the Prisma schema.
  ```bash
  npx prisma migrate dev --name <migration_name>
  ```

- **Generate Prisma Client** – regenerates the typed client after schema updates or dependency reinstalls.
  ```bash
  npx prisma generate
  ```

- **Apply migrations in production environments** – uses the generated migration files without prompting for development extras.
  ```bash
  npx prisma migrate deploy
  ```

- **Seed the database** – fills the database with baseline faculties, departments, lecturers, users, theses, and thesis files.
  ```bash
  npm run seed
  ```

### Project Structure

```
.
├── docs/
├── package.json
├── prisma/
├── public/
├── src/
├── views/
└── server.js
```

Refer to the inline comments and placeholders throughout the codebase to extend the application with routes, controllers, services, and middleware as needed.

## License

This project is licensed under the MIT License.
