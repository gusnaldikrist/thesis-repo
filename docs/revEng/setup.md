# Setup & Deployment Guide — SUAKA

---

## Prerequisites

- **Node.js** 18.x LTS atau lebih baru
- **npm** (bundled dengan Node.js)
- **PostgreSQL** 15 atau lebih baru
- **Redis** 6 atau lebih baru (wajib untuk session store dan cache)
- *(Opsional)* ClamAV untuk virus scanning file PDF

---

## Environment Variables

Salin `.env.example` ke `.env` dan isi semua value yang diperlukan.

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | Yes | — | PostgreSQL connection string. Format: `postgresql://USER:PASS@HOST:PORT/DB?schema=public` |
| `SESSION_SECRET` | Yes | — | String acak kuat untuk signing session |
| `COOKIE_SECRET` | Yes | — | Secret tambahan untuk cookie (default ke SESSION_SECRET) |
| `CSRF_SECRET` | Yes | — | Min 12 karakter, untuk CSRF token pepper |
| `REDIS_URL` | Yes | — | Connection string Redis, contoh: `redis://localhost:6379` |
| `STATS_SALT` | Yes | — | Salt untuk hashing IP address (GDPR compliance) |
| `PORT` | No | 3000 | HTTP port |
| `HOST` | No | 0.0.0.0 | Bind address |
| `NODE_ENV` | No | development | `development` atau `production` |
| `TRUST_PROXY` | No | false | Set `true` di production dengan reverse proxy |
| `TRUST_PROXY_HOPS` | No | 1 | Jumlah hop proxy yang dipercaya |
| `LOGIN_MAX_ATTEMPTS` | No | 5 | Max login gagal sebelum lockout |
| `LOGIN_LOCKOUT_MINUTES` | No | 15 | Durasi lockout (menit) |
| `UPLOAD_MAX_SIZE` | No | 52428800 | Max ukuran file upload (bytes; default 50MB) |
| `SESSION_NAME` | No | thesis_session | Nama cookie session |
| `SESSION_LIFETIME` | No | 7200000 | Durasi session (ms; default 2 jam) |
| `EMBARGO_CRON_SCHEDULE` | No | `1 0 * * *` | Cron schedule untuk auto-release embargo |
| `UNIVERSITY_NAME` | No | Universitas Suaka | Nama institusi untuk metadata export |
| `REPOSITORY_NAME` | No | Repositori Institusi Universitas Suaka | Nama repositori |
| `CACHE_PREFIX` | No | thesis | Prefix namespace cache Redis |
| `STATIC_CACHE_SECONDS` | No | 86400 | Cache-Control max-age untuk static assets (detik) |
| `PRISMA_SLOW_QUERY_THRESHOLD` | No | 1000 | Threshold (ms) sebelum query di-log sebagai slow |
| `PRISMA_LOG_QUERIES` | No | false | Set `true` untuk log semua query Prisma |
| `BACKUP_ENABLED` | No | true | Enable/disable backup system |
| `BACKUP_DIR` | No | ./backups | Path folder penyimpanan backup |
| `BACKUP_RETENTION_DAYS` | No | 30 | Retensi backup (hari) |
| `BACKUP_ENCRYPTION_ENABLED` | No | true | Enkripsi backup |
| `BACKUP_ENCRYPTION_KEY` | Jika enkripsi enabled | — | 32-byte key untuk enkripsi backup |
| `BACKUP_SCHEDULE_CRON` | No | `0 2 * * *` | Cron jadwal backup otomatis |
| `BACKUP_MAX_SIZE_GB` | No | 50 | Max total ukuran backup (GB) |
| `BACKUP_MIN_RETENTION_COUNT` | No | 2 | Minimal jumlah backup yang dipertahankan |
| `PASSPORT_STRATEGY` | No | local | Selalu `local` (hanya strategy yang tersedia) |

---

## Local Development

```bash
# 1. Clone repo
git clone <repo-url>
cd thesis-repo

# 2. Install dependencies
npm install

# 3. Salin dan isi environment variables
cp .env.example .env
# Edit .env — isi minimal: DATABASE_URL, SESSION_SECRET, CSRF_SECRET, REDIS_URL, STATS_SALT

# 4. Setup database
npx prisma migrate dev --name init
npx prisma generate

# 5. (Opsional) Seed data demo
npm run seed           # Data lengkap untuk demo
# atau
npm run seed:basic     # Hanya data minimal

# 6. Jalankan dev server
npm run dev

# Akses di: http://localhost:3000
# Default credentials (jika seed): admin / admin123
```

### Utility Scripts

```bash
npm run admin:reset        # Reset password admin via interactive CLI
npm run format             # Format kode dengan Prettier
npm test                   # Jalankan semua tests
npm run test:coverage      # Tests dengan coverage report
npm run test:unit          # Unit tests saja
npm run test:integration   # Integration tests saja
```

---

## Deployment

Deployment tersedia dengan beberapa opsi. Lihat dokumen detail di `docs/`:

| Opsi | Dokumen |
|------|---------|
| Railway / Render (PaaS) | `docs/deployment.md` |
| VPS Ubuntu (DigitalOcean / Linode) | `docs/HOSTING_WSL_UBUNTU.md` |
| AWS (EC2 + RDS + ElastiCache) | `docs/aws-deployment.md` |
| Google Cloud | `docs/gcloud.md` |

### Checklist Deployment Production

1. **Set `NODE_ENV=production`** — mengaktifkan trust proxy dan security defaults
2. **Set `TRUST_PROXY=true`** jika ada reverse proxy (Nginx, Caddy, Railway, dll)
3. **Ganti semua placeholder secrets** — `SESSION_SECRET`, `COOKIE_SECRET`, `CSRF_SECRET`, `STATS_SALT`, `BACKUP_ENCRYPTION_KEY`
4. **Konfigurasi Redis** yang reliable (bukan localhost)
5. **Jalankan migration**: `npx prisma migrate deploy`
6. **Setup reverse proxy** untuk HTTPS (Nginx / Caddy)
7. **Enable CSP dan HSTS** di `src/app.js` (ada komentar TODO di baris 80-96)
8. **Set process manager** (PM2 atau systemd) dengan `npm start`

### Dockerfile / Docker Compose

Tidak ditemukan Dockerfile atau docker-compose.yml di repo. Deployment saat ini menggunakan Node.js langsung di server.

### CI/CD

Tidak ada file `.github/workflows/`, `Jenkinsfile`, atau `.gitlab-ci.yml` di repo.
