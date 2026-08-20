# Architecture Overview — SUAKA

> Reverse-engineered dari kode sumber. Tidak ada docs arsitektur asli.

---

## Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Runtime | Node.js | 18 LTS |
| Framework | Express.js | 4.19 |
| Template Engine | EJS | 3.1 |
| ORM | Prisma | 5.22 |
| Database | PostgreSQL | 15+ |
| Auth | Passport.js (Local strategy) + express-session | 0.7 |
| Session Store | Redis | 6+ |
| Cache | Redis (via custom cacheService) | 6+ |
| File Upload | Multer | 1.4.5-lts |
| Background Jobs | node-cron + node-schedule | 3.x / 2.x |
| Logging | Winston | 3.13 |
| i18n | i18n | 0.15 |
| Security | Helmet, CSRF custom, express-rate-limit, xss, bcrypt | various |
| Validation | Joi + Zod | 17.x / 4.x |
| Frontend Helpers | Tailwind CSS (CDN), Alpine.js, Chart.js, Dropzone.js, PDF.js, Lucide Icons | CDN |

---

## Folder Structure

```
thesis-repo/
├── server.js               # Entry point: load dotenv, mount app, start HTTP server
├── package.json            # Dependencies & scripts
├── .env.example            # Template environment variables
├── prisma/
│   ├── schema.prisma       # Database schema (source of truth untuk semua model)
│   ├── migrations/         # Prisma migration files
│   ├── seed.js             # Seed data lengkap (untuk demo)
│   └── seed-default.js     # Minimal seed (hanya default values)
├── src/
│   ├── app.js              # Express app config: middleware stack, route mounting
│   ├── config/             # Konfigurasi modul (passport, session, multer, i18n, backup, db)
│   ├── routes/             # Route definitions (auth, admin, public, upload, backup, dashboard)
│   ├── controllers/        # Request handlers (24 files, satu per domain)
│   ├── services/           # Business logic & external integrations (cache, embargo, backup, stats)
│   ├── middleware/         # Express middleware (auth, role, CSRF, rate limit, sanitize, layout, error)
│   ├── jobs/               # Background jobs (embargoJob.js — cron untuk auto-release embargo)
│   ├── utils/              # Helpers (logger, fileHandler, validators, inputSanitizer, http abstraction)
│   ├── constants/          # Shared constants
│   └── locales/            # i18n JSON files (id.json, en.json)
├── views/
│   ├── layouts/            # EJS layout templates (public, admin)
│   ├── partials/           # Reusable EJS partials (nav, footer, csrf, flash)
│   ├── auth/               # Login page
│   ├── admin/              # Admin panel views (dashboard, theses, faculty, dept, users, dll)
│   ├── public/             # Public portal views (home, browse, search, thesis detail)
│   └── errors/             # Error pages (403, 404, 500)
├── public/
│   ├── css/                # Compiled CSS
│   ├── js/                 # Client-side JS
│   └── uploads/            # Uploaded thesis files (runtime, not in git)
├── scripts/                # One-off utility scripts (reset-admin-password.js)
├── __tests__/              # Jest tests (unit, integration, mocks, helpers)
└── docs/                   # Documentation (ini sendiri)
```

---

## Component Diagram

```mermaid
graph TB
    Browser["Browser / Client"]
    
    subgraph Express App
        Auth["Auth Routes\n/login, /logout"]
        Public["Public Routes\n/, /browse, /search, /thesis/:id"]
        Admin["Admin Routes\n/admin/*"]
        Upload["Upload Routes\n/upload/thesis-file"]
        Backup["Backup Routes\n/admin/backups, /admin/restores"]
        
        subgraph Middleware
            Session["Session\n(Redis store)"]
            Passport["Passport.js"]
            CSRF["CSRF Protection"]
            RateLimit["Rate Limiter"]
            Sanitize["XSS Sanitizer"]
            I18n["i18n"]
        end
        
        subgraph Controllers
            PublicCtrl["publicController\npublicThesisController\nsearchController"]
            AdminCtrl["adminThesisController\nreviewController\nadminController"]
            SubmitCtrl["submissionController"]
            BackupCtrl["backupController\nrestoreController"]
            StatsCtrl["statisticsController\npublicStatisticsController"]
        end
        
        subgraph Services
            CacheService["cacheService\n(Redis)"]
            EmbargoSvc["embargoService"]
            BackupSvc["backupService\ndatabaseBackup\nfileBackup"]
            StatsSvc["statsService\npublicStatsService"]
        end
        
        Jobs["embargoJob\n(node-cron)"]
    end
    
    DB[(PostgreSQL\nvia Prisma)]
    Redis[(Redis)]
    FS[(Filesystem\nuploads/backups)]

    Browser --> Auth
    Browser --> Public
    Browser --> Admin
    Browser --> Upload

    Auth --> Passport
    Admin --> CSRF
    Admin --> AdminCtrl
    Public --> PublicCtrl
    Upload --> SubmitCtrl
    Backup --> BackupCtrl

    Passport --> Session
    Session --> Redis
    CacheService --> Redis

    PublicCtrl --> CacheService
    AdminCtrl --> CacheService
    BackupCtrl --> BackupSvc

    BackupSvc --> DB
    BackupSvc --> FS
    StatsSvc --> DB
    EmbargoSvc --> DB
    
    PublicCtrl --> DB
    AdminCtrl --> DB
    SubmitCtrl --> FS
    Jobs --> EmbargoSvc
```

---

## Request Lifecycle

Contoh flow: **GET /thesis/abc123/title-skripsi** (public thesis detail)

```
1. Browser → Express
2. Middleware stack (berurutan):
   a. Helmet → set security headers
   b. compression → gzip response
   c. Static files → skip (bukan static asset)
   d. generalRateLimiter → cek rate limit global
   e. json() + urlencoded() → parse body
   f. sanitizeMiddleware → XSS sanitize body
   g. getBrandingSettings → ambil branding dari DB/cache → res.locals.branding
   h. getActiveServices → ambil services untuk navbar → res.locals
   i. methodOverride → cek _method field (N/A untuk GET)
   j. i18n.init → set locale
   k. cookieParser → parse cookies
   l. language middleware → set req.t, res.locals.t, res.locals.locale
   m. sessionMiddleware → load session dari Redis
   n. passport.initialize() + passport.session() → restore req.user dari session
   o. csrfGenerateToken → generate CSRF token → res.locals.csrfToken
   p. flash middleware → set res.locals.flash, res.locals.currentUser
   q. layoutMiddleware → set res.locals.layout
3. Router matching → publicRoutes → publicThesisController.show()
4. Controller:
   a. Cek cache (Redis) untuk thesis data
   b. Jika cache miss: Prisma query ke PostgreSQL
   c. Log statistics event (VIEW) → StatisticsLog + increment viewCount
   d. Render EJS template views/public/thesis/show.ejs
5. EJS template → layout → partials → final HTML
6. Response → Browser
```

---

## Key Patterns

- **MVC classic**: Route → Controller → Service/Model → View (EJS). Tidak ada layer Repository terpisah; Prisma client dipakai langsung di controller atau service.
- **No service layer consistency**: Sebagian controller query Prisma langsung (misal `adminThesisController.js`), sebagian ada service layer (`statsService`, `embargoService`, `cacheService`). Tidak konsisten.
- **Redis dual-purpose**: Dipakai sekaligus sebagai session store (express-session) dan application cache (cacheService wrapper).
- **Method override**: Form HTML tidak bisa PUT/DELETE, maka ada `_method` field + middleware untuk convert POST ke PUT/DELETE.
- **Offline-safe stubs**: Ada `src/utils/stubs/` berisi stub untuk `helmet`, `compression`, `cookie-parser`, `csurf` — memungkinkan app berjalan tanpa npm install (sandbox environment). Production tetap butuh `npm install`.
- **Custom CSRF**: Migrasi dari deprecated `csurf` npm package ke implementasi custom berbasis `csrf` library dengan session-backed secret + pepper dari env.
- **EJS + layout**: View pakai `ejs` dengan sistem layout (admin layout, public layout) dan partials.
- **CSP disabled**: `contentSecurityPolicy: false` di Helmet config karena belum ada SSL. Ada komentar TODO di `app.js:80-86` untuk enable saat SSL dikonfigurasi.
- **i18n default behavior**: Default locale diset ke `en` jika tidak ada `?lang=` parameter. Cookie language disimpan tapi tidak dipakai tanpa param (lihat `app.js:237-239`).
