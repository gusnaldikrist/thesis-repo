# Fix 403 Forbidden - Deployment Update Guide

## Masalah

Admin yang dibuat oleh Super Admin mengalami error **403 Forbidden** saat login atau saat mengakses halaman admin, padahal Super Admin bisa login dengan normal.

## Root Cause

**Route order issue**: `backupRoutes` di-register dengan prefix `/admin` dan middleware `requireSuperAdmin` SEBELUM `adminRoutes`. Ini menyebabkan semua request ke `/admin/*` (termasuk `/admin/dashboard`) harus melewati middleware `requireSuperAdmin` terlebih dahulu, yang memblokir user dengan role ADMIN.

**Secondary issue** (sudah di-fix sebelumnya): Session save race condition - session tidak tersimpan dengan benar sebelum redirect.

## Solusi

1. **Fix route order** (PRIMARY FIX): Pindahkan `adminRoutes` SEBELUM `backupRoutes` di `src/app.js` sehingga route `/admin/dashboard` dan route admin lainnya bisa diakses oleh user ADMIN tanpa harus melewati middleware `requireSuperAdmin`.

2. **Add session.save()** (SECONDARY FIX): Menambahkan `session.save()` sebelum redirect untuk memastikan session tersimpan ke store sebelum user di-redirect ke dashboard.

## Update ke Server Production (AWS EC2)

### 1. SSH ke EC2 Instance

```bash
# Windows (PuTTY):
# - Host: ubuntu@<your-elastic-ip>
# - Load private key: thesis-repo-key.ppk
# - Click Open

# Mac/Linux:
ssh -i ~/.ssh/thesis-repo-key.pem ubuntu@<your-elastic-ip>
```

### 2. Pull Latest Code

```bash
# Navigate ke aplikasi
cd /var/www/thesis-repo

# Pull latest changes
git pull origin main
```

Expected output:
```
remote: Enumerating objects: 15, done.
remote: Counting objects: 100% (15/15), done.
...
Updating abc1234..def5678
Fast-forward
 src/routes/auth.js          | 25 +++++++++++++++++++------
 src/middleware/role.js      | 10 +++++++++-
 src/config/passport.js      | 12 ++++++++++--
 3 files changed, 38 insertions(+), 9 deletions(-)
```

### 3. Reload Aplikasi (Zero Downtime)

```bash
# Reload PM2 process
pm2 reload thesis-repo

# Check status
pm2 status
```

Expected output:
```
┌────┬────────────────┬─────────┬─────────┬──────────┬────────┐
│ id │ name           │ mode    │ ↺      │ status   │ cpu    │
├────┼────────────────┼─────────┼─────────┼──────────┼────────┤
│ 0  │ thesis-repo    │ fork    │ 0       │ online   │ 0%     │
└────┴────────────────┴─────────┴─────────┴──────────┴────────┘
```

### 4. Monitor Logs

```bash
# Watch logs in real-time
pm2 logs thesis-repo
```

Sekarang Anda akan melihat log baru untuk debugging:
```
[Auth] Login successful for user: admin role: ADMIN
[Passport] Deserializing user with ID: cuid2...
[Passport] User deserialized successfully. Username: admin Role: ADMIN
[Auth] Checking role access. User: admin Role: ADMIN Required roles: [ 'ADMIN', 'SUPER_ADMIN' ]
[Auth] Access granted for user: admin Path: /admin/dashboard
```

### 5. Test Login Admin

1. **Buka aplikasi di browser**: `http://<your-domain-or-ip>`
2. **Login sebagai admin** yang sebelumnya error 403
3. **Verifikasi**:
   - ✅ Login berhasil (redirect ke dashboard)
   - ✅ Tidak ada error 403
   - ✅ Bisa akses semua halaman admin

### 6. Monitor Logs untuk Memastikan Fix Bekerja

Saat admin login, cek logs:

```bash
pm2 logs thesis-repo --lines 50
```

**Yang HARUS muncul** (login berhasil):
```
[Auth] Login successful for user: admin role: ADMIN
[Passport] Deserializing user with ID: xxxxx
[Passport] User deserialized successfully. Username: admin Role: ADMIN
[Auth] Access granted for user: admin Path: /admin/dashboard
```

**Jika masih error** (akan muncul di logs):
```
[Auth] 403 Forbidden - User role: undefined Required roles: [ 'ADMIN', 'SUPER_ADMIN' ]
[Passport] User is inactive. Username: admin
```

## Troubleshooting

### Jika Masih Ada Error 403 Setelah Update

#### 1. Cek User Status di Database

```bash
cd /var/www/thesis-repo

# Check user status
node --input-type=module -e "
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const users = await prisma.user.findMany({
  where: { role: 'ADMIN' },
  select: { username: true, role: true, isActive: true }
});
console.table(users);
await prisma.\$disconnect();
"
```

Expected output:
```
┌─────────┬──────────┬─────────┬──────────┐
│ (index) │ username │ role    │ isActive │
├─────────┼──────────┼─────────┼──────────┤
│    0    │ 'admin'  │ 'ADMIN' │  true    │
└─────────┴──────────┴─────────┴──────────┘
```

**Jika `isActive: false`**, aktifkan user:
```bash
node --input-type=module -e "
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
await prisma.user.update({
  where: { username: 'admin' },
  data: { isActive: true }
});
console.log('✅ User activated');
await prisma.\$disconnect();
"

# Restart aplikasi
pm2 restart thesis-repo
```

#### 2. Cek Session Store (Redis atau Memory)

**Jika menggunakan Redis:**
```bash
# Test Redis connection
redis-cli ping
# Should return: PONG

# Check Redis sessions
redis-cli KEYS "session:*"

# Cek .env REDIS_URL
grep REDIS_URL /var/www/thesis-repo/.env
```

**Jika Redis error**, pastikan di `.env`:
```bash
# Jika tidak pakai Redis (development)
# Comment atau hapus baris REDIS_URL
# REDIS_URL=redis://localhost:6379

# Atau install Redis jika production:
sudo apt install -y redis-server
sudo systemctl start redis
sudo systemctl enable redis
```

#### 3. Cek Environment Variables

```bash
# Verify .env configuration
cat /var/www/thesis-repo/.env
```

**Yang PENTING**:
```bash
# Session secret harus ada (min 32 chars)
SESSION_SECRET=your-super-secret-session-key-min-32-chars

# Untuk HTTP deployment (tanpa SSL), pastikan:
USE_HTTPS=false
# atau tidak ada baris USE_HTTPS sama sekali

# Untuk HTTPS deployment (dengan SSL):
USE_HTTPS=true
TRUST_PROXY=true
```

#### 4. Clear All Sessions dan Restart

```bash
# Jika pakai Redis
redis-cli FLUSHDB

# Restart aplikasi
pm2 restart thesis-repo

# Test login lagi
```

#### 5. Regenerate Prisma Client (jika ada schema changes)

```bash
cd /var/www/thesis-repo

# Regenerate Prisma Client
npx prisma generate

# Restart
pm2 restart thesis-repo
```

## Verifikasi Fix Berhasil

Checklist untuk memastikan fix bekerja:

- [ ] Code ter-pull dari git (`git pull` berhasil)
- [ ] PM2 reload berhasil (`pm2 status` shows "online")
- [ ] Logs menunjukkan `[Auth] Login successful` saat login
- [ ] Logs menunjukkan `[Passport] User deserialized successfully`
- [ ] Logs menunjukkan `[Auth] Access granted`
- [ ] Admin bisa login tanpa error 403
- [ ] Admin bisa akses semua halaman admin panel
- [ ] Halaman `/login` auto-redirect ke dashboard jika sudah login

## Logging untuk Debugging

Setelah fix di-deploy, Anda bisa monitor authentication flow secara real-time:

```bash
# Watch all auth-related logs
pm2 logs thesis-repo | grep -E '\[Auth\]|\[Passport\]'
```

**Log yang normal** (login berhasil):
```
[Auth] Login successful for user: admin role: ADMIN
[Passport] Deserializing user with ID: cm3xxxxxx
[Passport] User deserialized successfully. Username: admin Role: ADMIN
[Auth] Checking role access. User: admin Role: ADMIN Required roles: [ 'ADMIN', 'SUPER_ADMIN' ]
[Auth] Access granted for user: admin Path: /admin/dashboard
```

**Log yang menunjukkan masalah**:
```
# User tidak aktif
[Passport] User is inactive. Username: admin ID: cm3xxx

# User tidak ditemukan
[Passport] User not found in database. ID: cm3xxx

# Role tidak cocok
[Auth] 403 Forbidden - User role: undefined Required roles: [ 'ADMIN', 'SUPER_ADMIN' ]

# Session regeneration error
[Auth] Session regeneration failed: Error message

# Session save error
[Auth] Session save failed: Error message
```

## Menghapus Logging (Production Cleanup)

Setelah confirmed fix bekerja dengan baik, Anda bisa mengurangi logging untuk production:

1. Comment atau hapus `console.log()` di:
   - `src/routes/auth.js`
   - `src/middleware/role.js`
   - `src/config/passport.js`

2. Biarkan `console.error()` untuk error tracking

3. Push changes dan reload:
   ```bash
   git pull
   pm2 reload thesis-repo
   ```

## Rollback (Jika Diperlukan)

Jika update menyebabkan masalah:

```bash
cd /var/www/thesis-repo

# Cek commit history
git log --oneline -n 5

# Rollback ke commit sebelumnya
git reset --hard <previous-commit-hash>

# Restart
pm2 restart thesis-repo
```

## Contact Support

Jika masalah masih berlanjut setelah mengikuti panduan ini:

1. Export logs: `pm2 logs thesis-repo --lines 200 > /tmp/thesis-logs.txt`
2. Cek user status di database
3. Share logs dan output dari troubleshooting steps di atas

---

**Last Updated**: 2025-01-26
**Version**: 1.0
