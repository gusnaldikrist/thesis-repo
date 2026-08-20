# Execution Plan — Safe Code Cleanup untuk SUAKA Production

> **Konteks**: Sistem sudah live di VPS dengan **500 judul thesis + softfile** yang sudah diinput.
> **Prinsip utama**: Semua perbaikan **zero schema change, zero data impact**. Data dan file upload tidak tersentuh.

---

## Keputusan yang Sudah Disepakati

| # | Keputusan | Pilihan |
|---|-----------|---------|
| 1 | Safety net | Full Backup via SUAKA UI + VPS Snapshot |
| 2 | Staging | Lokal PC — clone repo + `pg_dump` + copy `uploads/` |
| 3 | Scope | Pure code cleanup — zero behavior change, zero schema change |
| 4 | Deployment | Maintenance window malam hari (~30 menit) |
| 5 | Smoke test | 9 item checklist post-deploy |
| 6 | Rollback trigger | 5 menit — kalau smoke test gagal, VPS snapshot rollback |
| 7 | Git strategy | Branch `fix/code-cleanup` dari `main` |

---

## Fase 1: Persiapan (Sebelum Coding)

### 1.1 — Backup Production
```
1. Login ke SUAKA admin → /admin/backups → Create Full Backup
2. Verifikasi backup completed + download file backup ke lokal sebagai cadangan
3. Buat VPS snapshot dari provider hosting (DigitalOcean/Linode/dll)
4. Catat timestamp snapshot untuk referensi rollback
```

### 1.2 — Setup Staging Lokal
```
1. git pull latest dari repo
2. SSH ke VPS:
   - pg_dump -U <user> -d <db> -F c -f suaka_production.dump
   - tar -czf uploads_backup.tar.gz public/uploads/
3. Download ke lokal:
   - scp user@vps:suaka_production.dump .
   - scp user@vps:uploads_backup.tar.gz .
4. Restore di lokal:
   - pg_restore -U postgres -d suaka_local suaka_production.dump
   - tar -xzf uploads_backup.tar.gz -C ./public/
5. Update .env lokal → DATABASE_URL ke lokal, REDIS_URL ke lokal
6. npm install && npm run dev
7. Verifikasi 500 thesis muncul di dashboard + portal publik lokal
```

---

## Fase 2: Fix di Branch (Staging Lokal)

### 2.1 — Buat Branch
```bash
git checkout -b fix/code-cleanup main
```

### 2.2 — Daftar Perbaikan (Zero Data Impact)

Berikut perbaikan yang akan dilakukan, **semuanya hanya menyentuh file kode, bukan database/uploads**:

| # | Task | File | Impact | Safe? |
|---|------|------|--------|-------|
| 1 | Hapus seluruh `src/utils/stubs/` (18 file) | `src/utils/stubs/*` | Hapus fallback sandbox — production selalu `npm install` | ✅ Zero data impact |
| 2 | Hapus `src/utils/moduleLoader.js` | `src/utils/moduleLoader.js` | Tidak diperlukan tanpa stubs | ✅ Zero data impact |
| 3 | Hapus `src/utils/http.js` wrapper | `src/utils/http.js` | Caller import express langsung | ✅ Zero data impact |
| 4 | Simplify semua `optionalDefaultImport` → `import` langsung | `src/app.js`, semua middleware | Hapus null-check boilerplate | ✅ Zero data impact |
| 5 | Hapus ~60 baris komentar deprecated (csurf lama) | `src/app.js:324-387` | Hanya hapus komentar | ✅ Zero data impact |
| 6 | Deduplicate `isPlaceholderSecret` → shared util | `src/config/session.js`, `src/middleware/csrfProtection.js` | Extract ke 1 file | ✅ Zero data impact |
| 7 | Hapus duplikasi `max` + `limit` di rate limiters | `src/middleware/rateLimit.js` | Hapus field deprecated `max` | ✅ Zero data impact |
| 8 | Simplify `typeof next === 'function'` checks → `next()` | `src/middleware/methodOverride.js`, `src/middleware/rateLimit.js` | Express selalu provide next | ✅ Zero data impact |

### Yang TIDAK dilakukan di iterasi ini (butuh testing lebih mendalam):
- ❌ Enable CSP/HSTS → bisa break CDN asset (Tailwind, Alpine.js, Chart.js)
- ❌ Ganti custom RedisStore → `connect-redis` → risiko session continuity
- ❌ Hapus dependency dari `package.json` (choices.js, csurf, node-schedule) → bisa break jika ada reference tersembunyi
- ❌ Refactor service layer → terlalu besar, bukan scope cleanup
- ❌ Apapun yang melibatkan `prisma migrate` → zero schema change

### 2.3 — Verifikasi di Staging Lokal
```
Setelah semua fix applied, jalankan di staging lokal:
1. npm install
2. npm run dev
3. Jalankan full smoke test (lihat Fase 4 checklist)
4. npm test (jalankan test suite yang ada)
5. Pastikan 500 thesis tetap muncul dan file downloadable
```

---

## Fase 3: Deploy ke Production

### 3.1 — Pre-Deploy (Siang Hari)
```
1. Merge fix/code-cleanup → main (di lokal, jangan push dulu)
2. Koordinasi waktu maintenance window (malam hari)
3. Siapkan checklist smoke test (print / buka di HP)
```

### 3.2 — Maintenance Window (~30 menit, malam hari)
```
Menit 0-2:
  1. Login ke SUAKA → Create Full Backup dari UI (safety net terakhir)
  2. Verifikasi backup completed

Menit 2-5:
  3. SSH ke VPS
  4. cd /path/to/suaka
  5. git stash (jika ada perubahan lokal di VPS)
  6. git pull origin main

Menit 5-10:
  7. npm install
  8. Restart app (pm2 restart suaka / systemctl restart suaka)
  9. Cek log: pm2 logs suaka / journalctl -u suaka -f
  10. Pastikan "SUAKA server running" muncul di log tanpa error

Menit 10-15:
  11. Jalankan smoke test (Fase 4)

Menit 15-20:
  12. Jika SEMUA smoke test pass → deploy sukses, maintenance selesai
  13. Jika ADA yang gagal → ROLLBACK (lihat Fase 5)
```

---

## Fase 4: Post-Deploy Smoke Test Checklist

| # | Test | Expected Result | Pass? |
|---|------|----------------|-------|
| 1 | Login admin | Redirect ke `/admin/dashboard` | ☐ |
| 2 | Dashboard admin | Statistik muncul, jumlah thesis = 500 | ☐ |
| 3 | Buka 3 thesis dari portal publik | Halaman detail render, metadata lengkap | ☐ |
| 4 | PDF preview | PDF.js inline preview berfungsi | ☐ |
| 5 | Download 1 file | File terdownload, ukuran sesuai | ☐ |
| 6 | Search | Cari judul yang diketahui, muncul di hasil | ☐ |
| 7 | CRUD admin: create + delete test thesis | Bisa buat dan hapus thesis test | ☐ |
| 8 | Backup feature | `/admin/backups` accessible, bisa create backup | ☐ |
| 9 | Browse by faculty / year | Navigasi browse berfungsi | ☐ |

---

## Fase 5: Rollback Plan (Jika Gagal)

```
Jika smoke test gagal dalam 5 menit:

Opsi A — Git Rollback (cepat, ~2 menit):
  1. SSH ke VPS
  2. git revert HEAD --no-edit   (atau git checkout <commit-sebelumnya>)
  3. npm install
  4. Restart app
  5. Re-run smoke test

Opsi B — VPS Snapshot Rollback (jika Opsi A tidak resolve):
  1. Dari panel provider hosting, restore VPS ke snapshot yang dibuat di Fase 1.1
  2. Tunggu restore selesai (~5-10 menit tergantung provider)
  3. SSH dan verifikasi app berjalan normal
  4. Investigasi root cause besoknya di staging lokal
```

---

## Ringkasan: Yang Berubah vs Yang TIDAK Berubah

| Aspek | Berubah? | Detail |
|-------|----------|--------|
| Source code (`src/`) | ✅ Ya | Cleanup: hapus stubs, simplify imports, hapus dead comments |
| Database schema | ❌ Tidak | Zero `prisma migrate` — schema tidak disentuh |
| Database data (500 thesis) | ❌ Tidak | Tidak ada query INSERT/UPDATE/DELETE oleh perubahan ini |
| Upload files (`public/uploads/`) | ❌ Tidak | Folder tidak disentuh sama sekali |
| File path structure | ❌ Tidak | Path upload tetap `public/uploads/theses/{id}` |
| Redis sessions | ⚠️ Reset | User perlu login ulang setelah restart (minor) |
| Environment variables | ❌ Tidak | Tidak ada env baru atau perubahan |
| `package.json` dependencies | ❌ Tidak | Tidak ada dependency yang ditambah/dihapus di iterasi ini |
