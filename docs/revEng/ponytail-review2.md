# Ponytail Review 2 — SUAKA (thesis-repo)

> Scope: over-engineering & complexity only. One finding per line.
> Melanjutkan review dari `ponytail-review.md` ke seluruh sisa controller, service, route, config, scripts, dan dependensi.
> Tidak ada fix yang diaplikasikan — hanya daftar.

---

## Dead Code & Orphan Files

`src/controllers/reviewController.js:L1-825: delete:` Seluruh file (825 baris) adalah controller review queue lama yang sudah tidak terpakai (alur review disimplifikasi, lihat `adminContext.js`). Tidak ada route di `src/routes/` yang mengimpor atau memakai file ini. Hapus seluruh file.

`src/utils/validators.js:L1-149: delete:` Seluruh file (149 baris) validator Joi untuk thesis submission tidak pernah diimpor atau digunakan di mana pun di codebase (`adminThesisController.js` memakai validasi manual sendiri). Hapus seluruh file.

`src/routes/dashboard.js:L1-11: delete:` Seluruh file hanya berisi redirect 3 baris dari `/dashboard` ke `/admin/dashboard`. Pindahkan sebagai 1 baris route di `src/routes/admin.js` atau `src/app.js`, hapus file `dashboard.js`.

`src/middleware/adminContext.js:L1-8: delete:` Seluruh file hanya berisi middleware untuk men-set `res.locals.pendingReviewCount = 0` peninggalan fitur review lama yang sudah dihapus. Hapus file dan hapus pemanggilannya di `src/routes/admin.js:141`.

---

## Controllers

### `src/controllers/adminThesisController.js`

`L46-52: shrink:` `setFlashMessage` lokal menduplikasi pola flash yang sama di 10 controller lain. Ganti dengan middleware global `req.flash(type, msg)`, 1 baris.

`L160-198: shrink:` `buildThesisFormData` dan `mapThesisToFormData` (38 baris) memetakan 18 field satu per satu dengan `sanitize()`. Cukup `Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : '']))`, ~4 baris.

`L200-367: shrink:` `validateThesisForm` 168 baris validasi imperative manual dengan pengecekan regex, tanggal, dan duplikasi array bertingkat. Ganti dengan Zod schema (`z.object({...}).safeParse()`, Zod sudah ada di `package.json`), ~35 baris.

`L370: yagni:` `const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);` — defensive check untuk stub/test. Karena `layout.js` selalu dimount di Express, panggil `res.renderWithLayout(...)` langsung. (Pola ini diulang di baris 513, 856, dll).

---

### `src/controllers/publicThesisController.js`

`L19-20: delete:` `isTransactionUnavailable` — helper pendeteksi stub prisma `$transaction`. Hapus.

`L25-47: stdlib:` `formatDate` dengan fallback try-catch dan konstruksi `Intl.DateTimeFormat` manual per pemanggilan. Gunakan helper date formatter bersama atau standard `date.toLocaleDateString('en-GB')`.

`L70-82: delete:` `createSlug` — duplikasi persis dari `bibtexExporter.js:L6` dan `submissionController.js:L22`. Ekstrak ke satu fungsi helper atau gunakan string replace 1 baris.

`L110-121: delete:` `sanitizeFilename` — duplikasi dari `src/utils/inputSanitizer.js:189`. Hapus, impor dari `inputSanitizer.js`.

`L123-138: shrink:` `renderErrorResponse` — blok pengecekan `typeof res.render === 'function'`. Cukup `res.status(code).render('errors/' + code, { ... })`.

---

### `src/controllers/publicController.js`

`L17-23: yagni:` Objek in-memory cache lokal (`caches.faculties`, `caches.years`, `caches.methods`, dll) dengan TTL manual berdampingan dengan `cacheService.js` (Redis/Memory). Hapus dual-caching lokal, gunakan `cacheService` langsung.

`L36-82: shrink:` `contactPage` dan `aboutPage` masing-masing memiliki 25 baris try-catch khusus untuk mengecek `isPrismaUnavailable` dan mengoper flag `offline: true` (fitur sandbox offline). Ganti dengan controller standar 5 baris yang melemparkan error ke Express errorHandler.

`L84-96: delete:` `getCachedValue` dan `setCachedValue` helper manual cache lokal. Hapus bersama in-memory cache lokal di atas.

`L134-147: delete:` `getCachedDetail` dan `setCachedDetail` map cache detail helper. Hapus.

---

### `src/controllers/searchController.js`

`L113-124: delete:` Dynamic import `@prisma/client` dalam try-catch untuk mengambil `Prisma.sql`, `Prisma.join`, `Prisma.raw` demi mendukung mode stub. Ganti dengan `import { Prisma } from '@prisma/client'` biasa di atas.

`L125-126: delete:` `isPrismaUnavailable` helper stub check. Hapus.

`L163-175: delete:` `shouldUsePostgres` 12 baris pengecekan string environment variable `DATABASE_PROVIDER` dan parsing regex `DATABASE_URL`. Dialek database aplikasi ini adalah PostgreSQL. Hapus conditional switching.

`L233-249: stdlib:` `formatNumber` dan `formatDate` — try-catch wrapper atas `toLocaleString` dan `Intl.DateTimeFormat`. Gunakan native `Number(n).toLocaleString()` dan `new Date(d).toLocaleDateString()`.

`L278-292: stdlib:` `joinConditionsWithAnd` — loop manual 15 baris untuk menggabungkan tag template Prisma SQL dengan `AND`. Gunakan `Prisma.join(conditions, ' AND ')`, 1 baris.

---

### `src/controllers/backupController.js` & `src/controllers/restoreController.js`

`backupController.js:L32: yagni:` `const prisma = new PrismaClient();` membuat instance PrismaClient baru terpisah yang menyebabkan leak pool koneksi. Ganti dengan `import prisma from '../config/database.js'`.

`backupController.js:L55-56: delete:` `await optionalDefaultImport('multer', () => import('../utils/stubs/multer.js'))`. Ganti dengan `import multer from 'multer'` langsung.

`backupController.js:L39-53: shrink:` `renderWithAdminLayout` defensive fallback wrapper. Gunakan `res.renderWithLayout(...)` langsung.

`restoreController.js:L13: yagni:` `const prisma = new PrismaClient();` instance PrismaClient baru terpisah. Ganti dengan `import prisma from '../config/database.js'`.

`restoreController.js:L21-36: shrink:` `renderWithAdminLayout` duplikat yang sama persis seperti di `backupController.js`.

---

### `src/controllers/userController.js`, `facultyController.js`, `departmentController.js`, `lecturerController.js`

`userController.js:L6-7: delete:` `await optionalImport('bcrypt', () => import('../utils/stubs/bcrypt.js'))`. Ganti dengan `import bcrypt from 'bcrypt'` biasa.

`userController.js:L34-60: yagni:` `persistFormState`, `consumeFormState`, `persistValidationErrors`, `consumeValidationErrors` (27 baris) helper manual manipulasi session object. Pola yang sama diulang di 6 controller CRUD lain (`facultyController.js:12-25`, `departmentController.js:12-25`, `lecturerController.js:17-31`). Ekstrak 1 util flash-form atau gunakan session flash biasa.

`facultyController.js:L68-95: shrink:` `ensureUniqueFacultyCode` loop `while(true)` yang menjalankan hingga 25 query database `prisma.faculty.findFirst` secara berurutan untuk mencari suffix angka unik. Ganti dengan cek duplikasi 1 kali, jika konflik gunakan nanoid/timestamp singkat, ~5 baris.

`departmentController.js:L68-95: shrink:` `ensureUniqueDepartmentCode` loop sequential DB query 27 baris yang sama. Ganti dengan pendekatan 1-query.

`lecturerController.js:L54: shrink:` `generateFallbackNidn` — `crypto.randomBytes(4).toString('hex').toUpperCase()`, 1 baris tanpa `Math.random().toString(36)`.

`adminServiceController.js:L17-25: delete:` `generateSlug` — duplikasi ke-6 fungsi slugify di codebase. Gunakan 1 shared helper `slugify()`.

`adminServiceController.js:L30-47: shrink:` `ensureUniqueSlug` loop `while(true)` query sequential. Ganti dengan 1 query check.

---

### `src/controllers/adminController.js`

`L3: delete:` `'REJECTED'` di dalam `THESIS_STATUSES = ['DRAFT', 'APPROVED', 'REJECTED']` — status `REJECTED` sudah dihapus dari enum schema database pada migrasi sebelumnya.

`L6-20: shrink:` `createCountMap` dan `normalizeCounts` (15 baris) dua tahap reducer untuk rekap grouping count. Ganti dengan `Object.fromEntries(groups.map(g => [g.status, g._count.status]))`, 1 baris.

---

## Services & Business Logic

### `src/services/backup/` & `src/services/restore/`

`src/services/backup/encryption.js:L227-279: delete:` `isFileEncrypted` dan `calculateEntropy` (53 baris) — algoritma kalkulasi Shannon Entropy membaca 16 byte untuk menebak file terenkripsi atau bukan. Format file backup SUAKA sudah tercatat dalam metadata `encrypted: true` atau ekstensi `.enc`.

`src/services/backup/encryption.js:L287-328: delete:` `testEncryptionRoundtrip` (42 baris) — fungsi uji coba roundtrip hardcoded ke `/tmp/encryption-test` di dalam file production service.

`src/services/backup/encryption.js:L210-220: stdlib:` `deriveKeyFromPassword` 11 baris membungkus callback `crypto.pbkdf2` ke `new Promise`. Gunakan `util.promisify(crypto.pbkdf2)` atau `crypto.pbkdf2Sync`, 1 baris.

`src/services/backup/databaseBackup.js:L325-390: delete:` `getDatabaseSize` (66 baris) — spawn CLI subprocess `psql` / `docker exec` untuk menjalankan query `SELECT pg_database_size(...)`. Ganti dengan `(await prisma.$queryRaw\`SELECT pg_database_size(current_database())\`)[0].pg_database_size`, 1 baris tanpa subprocess.

`src/services/restore/databaseRestore.js:L383-463: delete:` `checkDatabaseConnectivity` (81 baris) — spawn CLI `psql` / `docker` untuk query `SELECT 1`. Ganti dengan `prisma.$queryRaw\`SELECT 1\``, 1 baris.

`src/services/restore/databaseRestore.js:L469-563: delete:` `getDatabaseInfo` (95 baris) — spawn CLI subprocess dan parsing stdout text pipe untuk menghitung jumlah baris/tabel. Ganti dengan query Prisma `$queryRaw` biasa, ~5 baris.

`src/services/restore/databaseRestore.js:L830-903: delete:` `verifyDatabaseIntegrity` (74 baris) — spawn CLI subprocess `psql` untuk cek foreign key constraints. Ganti dengan `prisma.$queryRaw`, ~4 baris.

`src/services/restore/databaseRestore.js:L337-375: delete:` `validateDumpFile` (39 baris) — duplikasi persis dari `validateDatabaseDump` di `src/services/backup/databaseBackup.js:265-319`.

`src/services/restore/databaseRestore.js:L98-154: delete:` `detectDockerContainer`, `isPgRestoreAvailable`, `isPgDumpAvailable`, `isPsqlAvailable` (57 baris) — fungsi deteksi environment CLI yang di-copy-paste antar file databaseBackup dan databaseRestore.

`src/services/backup/fileBackup.js:L340-385 & src/services/backup/databaseBackup.js:L426-474: delete:` `calculateFileChecksum` didefinisikan 2 kali terpisah (dan di `src/utils/fileHandler.js:32-46` ada `calculateChecksum`). `backupService.js` bahkan memanggil `await import('./databaseBackup.js')` 4 kali hanya untuk fungsi ini. Gunakan 1 util checksum bersama.

---

### `src/services/aboutService.js`, `brandingService.js`, `contactService.js` (~480 baris total)

`aboutService.js:L45-116: yagni:` `aboutService`, `brandingService`, dan `contactService` masing-masing memiliki 130-190 baris kode boilerplate yang sama persis: objek konstanta key, cache in-memory module-level, `ensureCache`, `refreshSettings`, dan fungsi manual `upsertSetting` yang melakukan `findFirst` lalu `update` atau `create`. Ganti ketiga service ini dengan 1 generic service `systemSettingsService.js` (~40 baris).

`aboutService.js:L92-116 & brandingService.js:L101-125 & contactService.js:L61-85: stdlib:` Hand-rolled `upsertSetting` (25 baris per file). `prisma.systemSetting.upsert({ where: { settingKey }, update: { settingValue }, create: { ... } })` sudah ada bawaan Prisma.

---

### `src/services/publicStatsService.js` & `src/services/statsService.js`

`publicStatsService.js:L69-99: shrink:` 31 baris inisialisasi object buckets 5 key, loop `normalized === ...`, dan assign ke objek result yang identik. Cukup `Object.fromEntries(data.map(d => [d.researchMethodCode || 'OTHER', d._count._all]))`, 2 baris.

`publicStatsService.js:L135-160: native:` `findMany({ select: { keywords: true } })` menarik seluruh tesis di database ke memori Node.js hanya untuk di-split string dan dimasukkan ke `new Set()`. Jika ada ribuan data ini menghabiskan memori; delegasikan agregasi ke database atau relasi keyword.

`statsService.js:L27: stdlib:` `const clone = (value) => JSON.parse(JSON.stringify(value));` — gunakan native built-in Node 17+ `structuredClone(value)`.

`statsService.js:L40-47: shrink:` `getClientIp` rantai fallback 7 tingkat (`req.headers['x-forwarded-for']`, `req.connection.remoteAddress`, `req.socket...`). Express sudah menormalkan IP di `req.ip`. Cukup `req.ip || ''`.

---

### `src/services/bibtexExporter.js`

`L3-4: delete:` `isPrismaUnavailable` helper stub check yang tidak dipakai di production.

`L67-84: shrink:` `escapeBibtex` memanggil 10 rantai `.replace()` berurutan. Ganti dengan 1 regex replace map: `str.replace(/[\\&%$#_{}~^]/g, c => ({ '\\': '\\textbackslash{}', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}' }[c] ?? '\\' + c))`, 2 baris.

---

### `src/services/embargoService.js`

`L12: delete:` `const getClient = () => prisma;` — fungsi wrapper 1 baris yang hanya mengembalikan import `prisma`. Hapus, pakai `prisma` langsung.

`L4-5: delete:` `isPrismaUnavailable` stub check. Hapus.

`L138-155: shrink:` `releaseEmbargoForFile` menjalankan `findUnique`, lalu `update`, lalu `findUnique` lagi hanya untuk membaca data yang baru diupdate. Prisma `update` langsung mengembalikan record yang telah diperbarui.

---

### `src/jobs/embargoJob.js`

`L1: delete:` `import { optionalDefaultImport } from '../utils/moduleLoader.js';`. Ganti dengan `import cron from 'node-cron'`.

`L4-5: delete:` `optionalDefaultImport('node-cron', ...)` fallback stub pattern.

`L14-33: shrink:` `toDate` 20 baris helper type-checking (`.toDate()`, `.toJSDate()`, `instanceof Date`). `node-cron` v3 `nextDates()` mengembalikan objek `Luxon` / `Date` standar.

---

## Utilities & Middleware

### `src/utils/fileHandler.js`

`L32-46: stdlib:` `calculateChecksum` membuat read stream manual dengan event listener `on('data')`, `on('end')`, dan `new Promise`. Node.js `crypto.createHash('sha256').update(await fs.promises.readFile(path)).digest('hex')` adalah 1 baris (atau pakai `stream/promises` pipeline).

`L131-146: shrink:` Double-check path traversal manual (`!safeTempPath.startsWith` dan `relativePath.includes('..')`). Cukup `path.resolve(safeTempPath).startsWith(uploadsBase)`.

---

### `src/middleware/role.js`

`L43-44: delete:` `export const requireAny = requireRole(['SUPER_ADMIN', 'ADMIN']);` adalah alias duplikat yang 100% identik dengan `export const requireAdmin = requireRole(['ADMIN', 'SUPER_ADMIN']);`. Hapus `requireAny`, gunakan `requireAdmin`.

`L16, 26, 29, 37: delete:` 4 baris `console.log`/`console.error` verbose authentication logging yang dieksekusi di setiap incoming request.

---

### `src/middleware/auth.js`

`L1-16: shrink:` Seluruh file 17 baris hanya berisi 1 fungsi `isAuthenticated` yang memeriksa `req.isAuthenticated()`. Bisa dijadikan 4 baris helper di `role.js` atau route.

---

## Configuration & Dependencies

### `src/config/database.js`

`L1-6: delete:` `optionalImport('@prisma/client', ...)` dan fallback ke stubs. Ganti dengan `import { PrismaClient } from '@prisma/client'` langsung.

`L49-57: delete:` `optionalDefaultImport('@prisma/instrumentation', () => ({}))` — package `@prisma/instrumentation` tidak ada di dependencies dan tidak digunakan. Hapus seluruh blok try-catch ini.

---

### `src/config/passport.js`

`L1-9: delete:` 4 dynamic stub loader (`passport`, `passport-local`, `bcrypt`). Ganti dengan import static ES module langsung.

`L66, 69, 73, 77, 80: delete:` 5 baris `console.log`/`console.error` verbose di setiap session deserialize request.

---

### `src/config/backup.js`

`L194: delete:` `const fs = await import('fs/promises')` dynamic import di dalam fungsi `ensureBackupDirectoriesExist`. Pindahkan ke top-level import.

---

### `package.json`

`L53: delete:` `"node-schedule": "^2.1.1"` — dependensi tidak digunakan sama sekali di codebase (scheduler menggunakan `node-cron`).

`L42: delete:` `"csurf": "^1.11.0"` — dependensi deprecated, proteksi CSRF di codebase sudah diganti dengan custom CSRF (`csrf`).

`L50: delete:` `"joi": "^17.12.1"` — dependensi hanya dipakai di file `validators.js` yang merupakan dead code (validasi form lain menggunakan Zod).

`L71-74: delete:` `"optionalDependencies": { "@prisma/client": "^5.22.0", "@prisma/instrumentation": "^5.13.0" }` — pindahkan `@prisma/client` ke `dependencies` utama dan hapus `@prisma/instrumentation` untuk mengeliminasi alasan adanya ratusan baris stub-fallback loader di seluruh codebase.

---

## Scripts (`scripts/`)

`scripts/L1-27-files: shrink:` 10 file `.cjs`/`.js` custom performance test harness (`test-chart-rendering.cjs`, `test-department-filter-efficiency.cjs`, `test-insight-accuracy.cjs`, dll, ~220 KB total) menulis test framework mandiri dengan runner custom daripada memakai Jest yang sudah terpasang di project.

`scripts/test-*-report.json: delete:` 9 file laporan JSON hasil eksekusi script testing yang ter-commit ke repository. Tambahkan `scripts/*-report.json` ke `.gitignore`.

---

## Global Redundancies & Repetitive Patterns

`* (20+ controllers): yagni:` `typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res)` ditulis di setiap controller file untuk mengantisipasi `layout.js` middleware tidak aktif. Hapus ternari ini di seluruh controller.

`* (10 controllers): shrink:` Helper `applyFlash(req, type, msg)` / `setFlash` ditulis ulang dari nol di 10 controller file terpisah. Pindahkan menjadi 1 middleware Express `req.flash = (t, m) => { ... }`.

`* (6 files): shrink:` Fungsi pembuatan slug (`createSlug`, `generateSlug`, `slugify`, `slugifyCode`) ditulis ulang di 6 file terpisah (`bibtexExporter.js`, `publicThesisController.js`, `submissionController.js`, `facultyController.js`, `departmentController.js`, `adminServiceController.js`). Gunakan 1 util bersama di `src/utils/inputSanitizer.js`.

`* (12+ files): delete:` `isPrismaUnavailable(error)` helper stub check yang di-copy-paste di hampir setiap controller dan service file. Hapus di semua file.

---

## Scoring

| Kategori | File / Area | Baris yang Dapat Dipangkas |
|---|---|---|
| `delete:` | `reviewController.js` (dead orphan controller) | -825 |
| `delete:` | `validators.js` (dead orphan Joi validator) | -149 |
| `delete:` | `dashboard.js` & `adminContext.js` (dead wrappers) | -19 |
| `delete:` | `encryption.js` (entropy heuristic & test function) | -95 |
| `delete:` | `databaseBackup.js` & `databaseRestore.js` (subprocess query bloat & duplicates) | -410 |
| `yagni:` | `aboutService`, `brandingService`, `contactService` (unify into 1 service) | -340 |
| `yagni:` | `publicController.js` (manual in-memory multi-cache layer) | -80 |
| `yagni:` | `res.renderWithLayout` defensive checks (20+ controllers) | -40 |
| `shrink:` | `adminThesisController.js` (Zod migration + form mapper) | -160 |
| `shrink:` | Shared helpers (flash, slugify, checksum, formatters, etc.) | -120 |
| `delete:` | Package deps (`node-schedule`, `csurf`, `joi`, `@prisma/instrumentation`) | -4 deps |
| `delete:` | Report JSON artifacts di `scripts/` | -9 files |

**net: -2200 lines possible**
