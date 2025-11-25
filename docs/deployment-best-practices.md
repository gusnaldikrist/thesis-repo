# Deployment Best Practices - Ubuntu VPS

> Panduan lengkap berdasarkan pengalaman deployment nyata dengan trial & error yang telah diselesaikan.

## Daftar Isi

- [Critical Issues & Solutions](#critical-issues--solutions)
- [Pre-Deployment Checklist](#pre-deployment-checklist)
- [Environment-Specific Configuration](#environment-specific-configuration)
- [Common Pitfalls](#common-pitfalls)
- [Troubleshooting Workflow](#troubleshooting-workflow)
- [Security Considerations](#security-considerations)
- [Performance Optimization](#performance-optimization)

---

## Critical Issues & Solutions

Berdasarkan pengalaman deployment, berikut adalah issue kritis yang **pasti** akan Anda hadapi dan solusinya:

### 1. ⚠️ Native Module Compilation (bcrypt, sharp, dll)

**Problem:**
```
Error: bcrypt_lib.node: invalid ELF header
ERR_DLOPEN_FAILED
```

**Root Cause:**
- Native modules (bcrypt, sharp, sqlite3, dll) dikompilasi untuk OS tertentu
- File `.node` dari Windows tidak compatible dengan Linux
- `node_modules` dari development machine tidak boleh di-deploy

**Solution:**

```bash
# ✅ BENAR - Install di server
cd /var/www/your-app
rm -rf node_modules package-lock.json
npm install

# ❌ SALAH - Copy dari local
# scp -r node_modules/ user@server:/path  # JANGAN!
```

**Prevention:**

1. **WAJIB**: Tambahkan ke `.gitignore`:
   ```gitignore
   node_modules/
   package-lock.json
   ```

2. **Install build tools di server**:
   ```bash
   sudo apt-get install -y build-essential python3
   ```

3. **Verify native modules**:
   ```bash
   # Harus menunjukkan "ELF 64-bit LSB shared object"
   file node_modules/bcrypt/lib/binding/napi-v3/bcrypt_lib.node

   # BUKAN "PE32+ executable" (Windows)
   ```

4. **Clear PM2 cache setelah reinstall**:
   ```bash
   pm2 delete app-name
   pm2 kill  # Kill daemon untuk clear cache
   pm2 start server.js --name app-name
   ```

---

### 2. 🔒 Session Cookies & HTTP vs HTTPS

**Problem:**
```
Login form redirect kembali ke /login tanpa error
Cookie tidak tersimpan
```

**Root Cause:**
- Session cookie dengan flag `secure: true` hanya dikirim via HTTPS
- Deployment HTTP tanpa SSL menyebabkan browser tidak mengirim cookie
- Express session default `secure: true` di production

**Solution:**

**File: `src/config/session.js`**
```javascript
export const createSessionMiddleware = async () => {
  // ...

  // ✅ BENAR: Conditional secure cookie
  const useSecureCookie = process.env.USE_HTTPS === 'true' && isProduction;

  return session({
    store: store || undefined,
    secret: sessionSecret,
    name: sessionName,
    resave: false,
    saveUninitialized: false,
    rolling: false,
    proxy: trustProxyEnabled,
    cookie: {
      maxAge: sessionLifetimeMs,
      secure: useSecureCookie,  // ← Penting!
      sameSite: 'lax',
      httpOnly: true
    }
  });
};
```

**Environment Variables:**
```bash
# .env di server
NODE_ENV=production

# Untuk HTTP deployment (tanpa SSL)
# USE_HTTPS tidak di-set atau:
USE_HTTPS=false

# Untuk HTTPS deployment (dengan SSL)
USE_HTTPS=true
```

**Test Cookie:**
```bash
# Test dari server
curl -v -c cookies.txt -b cookies.txt http://localhost:3000/login

# Check apakah cookie di-set
cat cookies.txt | grep session
```

---

### 3. 🛡️ Security Headers (HSTS, CSP)

**Problem:**
```
ERR_CONNECTION_REFUSED setelah akses homepage
Hanya homepage bisa diakses, halaman lain tidak
Browser force redirect ke HTTPS
```

**Root Cause:**
- HSTS (HTTP Strict Transport Security) memaksa browser menggunakan HTTPS
- Setelah homepage mengirim HSTS header, browser cache "always use HTTPS"
- CSP (Content Security Policy) terlalu ketat untuk development

**Solution:**

**File: `src/app.js`**
```javascript
if (helmet) {
  app.use(
    helmet({
      contentSecurityPolicy: false,  // Disable CSP
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: { policy: 'same-origin' },
      hsts: false  // ← CRITICAL untuk HTTP deployment
    })
  );

  // Comment out explicit HSTS configuration
  // HSTS disabled - Enable only when SSL is configured
  // if (typeof helmet.hsts === 'function' && process.env.NODE_ENV === 'production') {
  //   app.use(helmet.hsts({ ... }));
  // }
}
```

**Clear Browser HSTS Cache (jika sudah ter-cache):**

**Chrome:**
1. Buka: `chrome://net-internals/#hsts`
2. Di "Delete domain security policies", masukkan domain/IP
3. Klik "Delete"
4. Restart browser

**Firefox:**
1. Close semua tab
2. Hapus `SiteSecurityServiceState.txt` di profile folder
3. Restart browser

**Test:**
```bash
# Verify tidak ada HSTS header
curl -I http://localhost:3000 | grep -i strict

# Output harus kosong (no HSTS header)
```

---

### 4. 📦 ES Module Imports

**Problem:**
```
SyntaxError: The requested module 'tar' does not provide an export named 'default'
```

**Root Cause:**
- Beberapa packages (tar, archiver, dll) tidak memiliki default export
- Harus menggunakan namespace import atau named import

**Solution:**

```javascript
// ❌ SALAH
import tar from 'tar';

// ✅ BENAR
import * as tar from 'tar';

// Atau gunakan named imports
import { create, extract } from 'tar';
```

**Find & Fix All:**
```bash
# Cari semua file dengan default import untuk module tertentu
grep -r "import tar from" src/

# Replace dengan namespace import
sed -i "s/import tar from 'tar'/import * as tar from 'tar'/g" src/**/*.js
```

---

### 5. 🔑 Password Hash Issues

**Problem:**
```
Login gagal dengan "Invalid username or password"
bcrypt.compare() returns false
```

**Root Cause:**
- Password hash di database tidak cocok dengan plain password
- Hash di-generate di development dengan bcrypt Windows
- Hash corrupted saat seed atau update
- Character escaping issue (`$` di bash)

**Solution:**

**Test Password Hash:**
```bash
cd /var/www/your-app

# Test password verification
node --input-type=module -e "
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const user = await prisma.user.findUnique({
  where: { username: 'superadmin' }
});

console.log('Username:', user.username);
console.log('Hash:', user.password);

const result = await bcrypt.compare('password', user.password);
console.log('Password match:', result);

await prisma.\$disconnect();
"
```

**Reset Password (Production Safe):**
```bash
node --input-type=module -e "
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();
const salt = await bcrypt.genSalt(10);
const hash = await bcrypt.hash('your-new-password', salt);

await prisma.user.update({
  where: { username: 'superadmin' },
  data: { password: hash }
});

// Verify immediately
const user = await prisma.user.findUnique({
  where: { username: 'superadmin' }
});

const isValid = await bcrypt.compare('your-new-password', user.password);
console.log('✅ Password updated. Verification:', isValid);

await prisma.\$disconnect();
"

# Restart untuk clear lockout
pm2 restart your-app
```

**Escaping Issue di Bash:**
```bash
# ❌ SALAH - $ tidak di-escape
hash="$2b$10$abcd..."

# ✅ BENAR - Escape $ atau gunakan single quotes
hash="\$2b\$10\$abcd..."
hash='$2b$10$abcd...'
```

---

### 6. 🚫 Account Lockout

**Problem:**
```
Account temporarily locked. Please try again in 15 minute(s).
```

**Root Cause:**
- Failed login attempts ter-track di in-memory Map
- Default: 5 attempts = 15 menit lockout
- Stored di memory, bukan database/Redis

**Solution:**

**Quick Fix:**
```bash
# Restart aplikasi untuk clear in-memory lockout
pm2 restart your-app
```

**Check Lockout Service:**
```javascript
// src/services/authLockout.js
const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS || 5);
const LOCKOUT_DURATION_MINUTES = Number(process.env.LOGIN_LOCKOUT_MINUTES || 15);

const attempts = new Map();  // ← In-memory storage
```

**Configure via Environment:**
```bash
# .env
LOGIN_MAX_ATTEMPTS=10
LOGIN_LOCKOUT_MINUTES=5
```

**Manual Clear (if needed):**
```bash
# Check auth lockout implementation
cat src/services/authLockout.js

# Restart app to clear Map
pm2 restart your-app
```

---

## Pre-Deployment Checklist

### 1. Code Preparation

```bash
# ✅ Verify .gitignore
cat .gitignore | grep -E "node_modules|package-lock"

# ✅ Check no sensitive data in repo
git log --all --full-history -- .env
git log --all --full-history -- config/database.json

# ✅ Test locally
npm test
npm run build  # if applicable

# ✅ Verify package.json has all dependencies
npm outdated
npm audit

# ✅ Create production seed script
# Only admin users + essential data, no dummy data
```

### 2. Server Preparation

```bash
# ✅ Update system
sudo apt update && sudo apt upgrade -y

# ✅ Install runtime
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# ✅ Install build tools (CRITICAL)
sudo apt-get install -y build-essential python3

# ✅ Install process manager
sudo npm install -g pm2

# ✅ Install web server
sudo apt install -y nginx

# ✅ Install database client (if using PostgreSQL)
sudo apt install -y postgresql-client

# ✅ Install Redis (if using)
sudo apt install -y redis-server
sudo systemctl enable redis-server
```

### 3. Environment Configuration

**Create `.env` on server:**
```bash
# Database
DATABASE_URL="postgresql://user:pass@host:5432/dbname"

# Node Environment
NODE_ENV=production
PORT=3000

# Sessions (CRITICAL)
SESSION_SECRET="generate-secure-random-string-here"
CSRF_SECRET="generate-another-secure-random-string-here"
REDIS_URL=redis://localhost:6379

# Cookies (for HTTP deployment)
USE_HTTPS=false

# Application
APP_NAME="Your App Name"
APP_URL=http://your-ip-or-domain
UPLOAD_DIR=/var/www/your-app/uploads
MAX_FILE_SIZE=52428800

# Optional
TRUST_PROXY=true
TRUST_PROXY_HOPS=1
```

**Generate Secure Secrets:**
```bash
# Generate random secrets
openssl rand -base64 32
# atau
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

---

## Environment-Specific Configuration

### Development vs Production

| Feature | Development | Production |
|---------|------------|------------|
| `NODE_ENV` | `development` | `production` |
| Cookie Secure | `false` | `true` (jika HTTPS) |
| HSTS | Disabled | Enabled (jika HTTPS) |
| Error Stack | Shown | Hidden |
| Logging | Console | File + Service |
| Session Store | Memory OK | Redis Required |
| CSRF | Can disable | Must enable |
| Rate Limiting | Loose | Strict |

### HTTP vs HTTPS Deployment

**HTTP Only (Development/Demo):**
```javascript
// .env
USE_HTTPS=false

// app.js
helmet({
  hsts: false,  // MUST disable
  contentSecurityPolicy: false
})

// session.js
cookie: {
  secure: false  // MUST be false
}
```

**HTTPS (Production):**
```javascript
// .env
USE_HTTPS=true

// app.js
helmet({
  hsts: { maxAge: 31536000 },
  contentSecurityPolicy: { directives: {...} }
})

// session.js
cookie: {
  secure: true
}
```

---

## Common Pitfalls

### 1. ❌ Copying node_modules

```bash
# ❌ JANGAN LAKUKAN INI
scp -r node_modules/ server:/path/
rsync -av node_modules/ server:/path/
docker COPY node_modules /app/

# ✅ LAKUKAN INI
# Di server:
npm install
# atau di Dockerfile:
RUN npm ci --production
```

### 2. ❌ Git Merge Conflicts dengan node_modules

**Problem:**
```
error: Your local changes to the following files would be overwritten by merge:
  node_modules/.bin/acorn
  node_modules/.bin/bcrypt
  ... (6000+ files)
```

**Solution:**
```bash
# SEBELUM git pull
rm -rf node_modules package-lock.json
git pull origin main
npm install
```

### 3. ❌ PM2 Caching Old Code

**Problem:**
- Code sudah update tapi aplikasi masih jalankan code lama
- Native modules masih error padahal sudah reinstall

**Solution:**
```bash
# Full PM2 reset
pm2 delete app-name
pm2 kill  # Kill daemon
pm2 start server.js --name app-name
```

### 4. ❌ Database Connection String

```bash
# ❌ SALAH - Plain text password dengan special characters
DATABASE_URL=postgresql://user:p@ss!w0rd@host:5432/db

# ✅ BENAR - URL encode special characters
# @ = %40, ! = %21, : = %3A
DATABASE_URL=postgresql://user:p%40ss%21w0rd@host:5432/db
```

**Encode Password:**
```bash
# Python
python3 -c "import urllib.parse; print(urllib.parse.quote('p@ss!w0rd', safe=''))"

# Node.js
node -e "console.log(encodeURIComponent('p@ss!w0rd'))"
```

### 5. ❌ Port Already in Use

```bash
# ❌ Error: EADDRINUSE :::3000

# Check what's using port
sudo lsof -i :3000
# atau
sudo netstat -tlnp | grep 3000

# Kill process
sudo kill -9 <PID>

# Atau gunakan different port
PORT=3001 pm2 start server.js
```

---

## Troubleshooting Workflow

### Step 1: Identify the Layer

```
┌─────────────────┐
│   Browser       │ ← Client-side issues?
└────────┬────────┘
         │
┌────────▼────────┐
│   Nginx         │ ← 502 Bad Gateway? Config error?
└────────┬────────┘
         │
┌────────▼────────┐
│   Node.js/PM2   │ ← Application crash? Module error?
└────────┬────────┘
         │
┌────────▼────────┐
│   Database      │ ← Connection refused? Query error?
└─────────────────┘
```

### Step 2: Check Logs Systematically

```bash
# 1. PM2 Logs (Application)
pm2 logs your-app --lines 50
pm2 logs your-app --err --lines 50

# 2. Nginx Logs (Web Server)
sudo tail -f /var/log/nginx/error.log
sudo tail -f /var/log/nginx/access.log

# 3. System Logs
sudo journalctl -u your-app -n 50
dmesg | tail -20

# 4. Database Logs (PostgreSQL)
sudo tail -f /var/log/postgresql/postgresql-15-main.log
```

### Step 3: Test Each Component

```bash
# Test Database Connection
psql $DATABASE_URL -c "SELECT 1;"

# Test Redis
redis-cli ping

# Test Application (bypass Nginx)
curl http://localhost:3000

# Test Nginx
curl http://your-ip

# Test from outside
curl http://your-domain.com
```

### Step 4: Common Error Patterns

**Pattern 1: Module Not Found**
```bash
# Error: Cannot find module 'express'
npm install
npx prisma generate  # if using Prisma
```

**Pattern 2: Permission Denied**
```bash
# Error: EACCES: permission denied
sudo chown -R $USER:$USER /var/www/your-app
chmod 755 /var/www/your-app
```

**Pattern 3: Memory Issues**
```bash
# JavaScript heap out of memory
NODE_OPTIONS="--max-old-space-size=4096" pm2 start server.js
# atau
pm2 start server.js --max-memory-restart 800M
```

**Pattern 4: Syntax Errors After Update**
```bash
# SyntaxError: Unexpected token
# Usually module import/export issues

# Check Node version
node --version  # Should be v18+ for modern ESM

# Clear caches
npm cache clean --force
pm2 kill
```

---

## Security Considerations

### 1. Environment Variables

```bash
# ✅ Production .env security
chmod 600 .env
chown www-data:www-data .env

# Never commit .env
echo ".env" >> .gitignore
echo ".env.*" >> .gitignore
echo "!.env.example" >> .gitignore
```

### 2. File Permissions

```bash
# Application files
sudo chown -R www-data:www-data /var/www/your-app
find /var/www/your-app -type f -exec chmod 644 {} \;
find /var/www/your-app -type d -exec chmod 755 {} \;

# Executables
chmod 755 /var/www/your-app/server.js
chmod 755 /var/www/your-app/node_modules/.bin/*

# Uploads directory
chmod 755 /var/www/your-app/uploads
```

### 3. Database Security

```bash
# Use SSL for database connection
DATABASE_URL="postgresql://user:pass@host:5432/db?sslmode=require"

# Restrict database user permissions
# Only grant necessary privileges, not superuser
```

### 4. Firewall Configuration

```bash
# Enable UFW
sudo ufw enable

# Allow only necessary ports
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS

# Deny direct access to application port
sudo ufw deny 3000/tcp

# Check status
sudo ufw status verbose
```

---

## Performance Optimization

### 1. PM2 Cluster Mode

```javascript
// ecosystem.config.js
module.exports = {
  apps: [{
    name: 'your-app',
    script: './server.js',
    instances: 'max',  // Use all CPU cores
    exec_mode: 'cluster',
    max_memory_restart: '800M',
    env_production: {
      NODE_ENV: 'production'
    }
  }]
};

// Start
pm2 start ecosystem.config.js --env production
```

### 2. Nginx Caching

```nginx
# /etc/nginx/sites-available/your-app
proxy_cache_path /var/cache/nginx levels=1:2 keys_zone=my_cache:10m max_size=1g inactive=60m;

server {
    location / {
        proxy_cache my_cache;
        proxy_cache_valid 200 60m;
        proxy_cache_bypass $http_cache_control;
        add_header X-Cache-Status $upstream_cache_status;

        proxy_pass http://localhost:3000;
    }

    location ~* \.(jpg|jpeg|png|gif|ico|css|js|woff2)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

### 3. Database Connection Pooling

```javascript
// Prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// Add to connection string
DATABASE_URL="postgresql://user:pass@host:5432/db?connection_limit=20&pool_timeout=20"
```

### 4. Redis Session Store

```javascript
// MUST use Redis in production, not memory store
// Memory store = memory leak + lost sessions on restart

// config/session.js
const store = await buildRedisStore(session, sessionLifetimeMs);

if (!store && isProduction) {
  throw new Error('Redis store is required in production');
}
```

---

## Monitoring & Maintenance

### Daily Checks

```bash
# Application health
pm2 status
pm2 monit

# System resources
free -h
df -h
htop

# Error logs
pm2 logs --err --lines 20

# Nginx logs
sudo tail -20 /var/log/nginx/error.log
```

### Weekly Tasks

```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Rotate logs
pm2 flush
sudo logrotate -f /etc/logrotate.conf

# Check disk usage
du -sh /var/www/your-app
du -sh /var/log/*

# Database backup
pg_dump $DATABASE_URL > backup_$(date +%Y%m%d).sql
```

### Monthly Tasks

```bash
# Review security updates
sudo apt list --upgradable

# Check SSL certificate expiry (if using)
sudo certbot certificates

# Review and clean old backups
find /backups -name "*.sql" -mtime +30 -delete

# Database maintenance
psql $DATABASE_URL -c "VACUUM ANALYZE;"
```

---

## Emergency Recovery

### Application Won't Start

```bash
# 1. Check syntax errors
node --check server.js

# 2. Test direct run (bypass PM2)
NODE_ENV=production node server.js

# 3. If works, issue is PM2
pm2 delete all
pm2 kill
pm2 start server.js --name your-app

# 4. Check permissions
ls -la /var/www/your-app
```

### Database Connection Lost

```bash
# 1. Test connection
psql $DATABASE_URL -c "SELECT 1;"

# 2. Check if database is up
sudo systemctl status postgresql

# 3. Check connection string
echo $DATABASE_URL
# Verify: user, password, host, port, database name

# 4. Check network
telnet db-host 5432
ping db-host
```

### Out of Memory

```bash
# 1. Check memory usage
free -h
pm2 monit

# 2. Restart with limit
pm2 delete your-app
pm2 start server.js --name your-app --max-memory-restart 800M

# 3. Add swap (temporary fix)
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile

# 4. Make permanent
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### Rollback Deployment

```bash
# 1. Git rollback
git log --oneline -10
git reset --hard <commit-hash>

# 2. Reinstall dependencies
rm -rf node_modules
npm install

# 3. Restart
pm2 restart your-app

# 4. Or restore from backup
tar -xzf backup_20250125.tar.gz
pm2 restart your-app
```

---

## Checklist Template

Copy this checklist untuk setiap deployment:

### Pre-Deployment
- [ ] `.gitignore` includes `node_modules/` and `package-lock.json`
- [ ] All secrets in `.env.example` documented
- [ ] No sensitive data in git history
- [ ] Tests passing locally
- [ ] Build tools installed on server (`build-essential`, `python3`)
- [ ] Database migrations tested
- [ ] Backup of production database created

### Deployment
- [ ] `git pull` on server
- [ ] Remove `node_modules` and `package-lock.json` before `npm install`
- [ ] `npm install` completes without errors
- [ ] Native modules verified (bcrypt, etc.) with `file` command
- [ ] `.env` configured for production
- [ ] `USE_HTTPS` set correctly (false for HTTP, true for HTTPS)
- [ ] Database migrations applied
- [ ] Seeds run (production seed only)

### Post-Deployment
- [ ] PM2 restart (with `pm2 kill` for native modules)
- [ ] Application starts without errors in logs
- [ ] Homepage accessible
- [ ] Login works
- [ ] Database queries work
- [ ] File uploads work
- [ ] Session persists across requests
- [ ] No errors in `pm2 logs`
- [ ] No errors in Nginx logs
- [ ] PM2 startup script configured
- [ ] PM2 config saved

### Verification
- [ ] Test from external network (not localhost)
- [ ] Test on different browsers
- [ ] Test on mobile devices
- [ ] Check SSL certificate (if HTTPS)
- [ ] Verify database backup
- [ ] Monitor memory usage for 1 hour
- [ ] Check error logs after 24 hours

---

## Quick Reference Commands

```bash
# Deployment
git pull && rm -rf node_modules package-lock.json && npm install && pm2 restart app

# Troubleshooting
pm2 logs app --err --lines 50
sudo tail -f /var/log/nginx/error.log
pm2 monit

# Emergency restart
pm2 delete app && pm2 kill && pm2 start server.js --name app

# Check native modules
file node_modules/bcrypt/lib/binding/napi-v3/bcrypt_lib.node

# Reset password
node --input-type=module -e "/* reset script */"

# Clear lockout
pm2 restart app

# Database
psql $DATABASE_URL
pg_dump $DATABASE_URL > backup.sql

# Logs
pm2 logs app --lines 100
pm2 flush  # Clear old logs
journalctl -u app -f

# Performance
pm2 monit
htop
free -h
df -h
```

---

## Lessons Learned

Berdasarkan trial & error deployment ini:

1. **Native modules HARUS dikompilasi di target OS** - Tidak ada cara pintas. Delete `node_modules`, install ulang di server.

2. **Session cookies perlu konfigurasi berbeda untuk HTTP vs HTTPS** - `secure: true` hanya untuk HTTPS. Check environment dengan teliti.

3. **HSTS dapat "poison" browser cache** - Sekali browser terima HSTS header, dia akan selalu force HTTPS sampai di-clear manual.

4. **PM2 cache modules di memory** - Setelah update native modules, `pm2 restart` tidak cukup. Harus `pm2 kill` untuk clear cache.

5. **ES Module imports berbeda antar packages** - Beberapa package tidak punya default export. Gunakan `import * as` atau named imports.

6. **Password hash sensitive terhadap environment** - bcrypt hash di Windows mungkin tidak cocok di Linux. Always generate di target environment.

7. **Account lockout stored in-memory** - Restart aplikasi untuk clear. Consider Redis-based lockout untuk multi-instance deployment.

8. **`.gitignore` is critical** - `node_modules` dalam git = disaster. Platform-specific binaries akan conflict.

9. **Old logs can be misleading** - Error di PM2 logs bisa dari session sebelumnya. Always `pm2 flush` setelah fix.

10. **Documentation is essential** - Troubleshooting guide mencegah repeat mistakes. Document EVERYTHING yang berhasil dan gagal.

---

## Resources

- [PM2 Documentation](https://pm2.keymetrics.io/docs/usage/quick-start/)
- [Nginx Configuration Guide](https://nginx.org/en/docs/)
- [Express Production Best Practices](https://expressjs.com/en/advanced/best-practice-performance.html)
- [Node.js Security Checklist](https://cheatsheetseries.owasp.org/cheatsheets/Nodejs_Security_Cheat_Sheet.html)
- [Prisma Deployment Guide](https://www.prisma.io/docs/guides/deployment/deployment-guides)

---

**Document Version:** 1.0
**Last Updated:** 2025-11-25
**Based On:** Actual deployment experience with full trial & error resolution
**Server:** Ubuntu 22.04 LTS on AWS EC2 t3.micro
