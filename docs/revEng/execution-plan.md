# Execution Plan: Code Cleanup SUAKA (Ponytail Edition)

> **Prinsip**: Zero schema change. Zero data impact. Delete over add.
> **Urutan**: Paling aman & leverage terbesar → paling hati-hati.
> **Gate**: Smoke test lokal lulus sebelum lanjut ke tahap berikutnya.

---

## Prasyarat: Staging Siap

Sebelum memulai, staging lokal harus dalam kondisi:
- [x] Kode dari VPS sudah ter-clone di `C:\dev\thesis-repo`
- [x] Database production sudah ter-restore ke `suaka_local`
- [x] Uploads sudah ter-copy ke `public/uploads/`
- [x] `npm run dev` jalan tanpa error, 500 thesis muncul di UI lokal
- [x] Branch `fix/code-cleanup` sudah dibuat dari `main`

---

## Tahap A — Pure Delete (Orphan Files & Dead Code) — ✅ SELESAI

> **Nol risiko runtime**. File-file ini tidak dipanggil dari mana pun.
> Semua bisa di-delete dalam satu commit. Verifikasi: `npm run dev` masih jalan.

| # | Status | Aksi | File | Hemat |
|---|--------|------|------|-------|
| A1 | [x] | `rm` seluruh folder | `src/utils/stubs/` (18 file) | ~350 baris |
| A2 | [x] | `rm` file | `src/utils/moduleLoader.js` | ~55 baris |
| A3 | [x] | `rm` file | `src/utils/http.js` | ~30 baris |
| A4 | [x] | `rm` file | `src/controllers/reviewController.js` | 825 baris |
| A5 | [x] | `rm` file | `src/utils/validators.js` | 149 baris |
| A6 | [x] | `rm` file | `src/routes/dashboard.js` | 11 baris |
| A7 | [x] | `rm` file | `src/middleware/adminContext.js` | 8 baris |
| A8 | [x] | `rm` 9 JSON files | `scripts/*-report.json` | 9 files |
| A9 | [x] | Tambah ke `.gitignore` | `scripts/*-report.json` | — |

**Verifikasi A**: `npm run dev` → server start tanpa error → smoke test cepat (login, buka 1 thesis, search) — PASS.

---

## Tahap B — Static Import Cleanup — ✅ SELESAI

> Ganti semua pola `optionalDefaultImport(...)` / `optionalImport(...)` dengan `import` biasa.
> Ini langsung mengeliminasi alasan keberadaan `stubs/` dan `moduleLoader.js`.
> Satu file per commit, test setelah tiap file.

| # | Status | Aksi | File |
|---|--------|------|------|
| B1 | [x] | `import { PrismaClient } from '@prisma/client'` langsung | `src/config/database.js` |
| B2 | [x] | Hapus blok `@prisma/instrumentation` try-catch | `src/config/database.js` |
| B3 | [x] | `import passport from 'passport'` dll langsung | `src/config/passport.js` |
| B4 | [x] | `import multer from 'multer'` langsung | `src/controllers/backupController.js` |
| B5 | [x] | `import bcrypt from 'bcrypt'` langsung | `src/controllers/userController.js` |
| B6 | [x] | `import cron from 'node-cron'` langsung | `src/jobs/embargoJob.js` |
| B7 | [x] | Pindah `import fs from 'fs/promises'` ke top-level | `src/config/backup.js` |

**Verifikasi B**: `npm run dev` → semua fitur yang disentuh masih jalan — PASS.

---

## Tahap C — Global Pattern Cleanup (Cross-cutting) — ✅ SELESAI

> Pola yang tersebar di 10–20+ file. Lakukan via search-replace global, satu pola per commit.

| # | Status | Aksi | Scope | Hemat |
|---|--------|------|-------|-------|
| C1 | [x] | Hapus semua `isPrismaUnavailable` helper & cek-nya | 12+ file di `src/controllers/` & `src/services/` | ~60 baris |
| C2 | [x] | Hapus semua ternari `typeof res.renderWithLayout === 'function' ? ...` → panggil langsung | 20+ controller | ~40 baris |
| C3 | [x] | Hapus semua `console.log`/`console.error` verbose di `passport.js` (5 baris) & `role.js` (4 baris) | 2 file | ~9 baris |
| C4 | [x] | Hapus `requireAny` alias duplikat, semua caller ganti ke `requireAdmin` | `src/middleware/role.js` + caller | ~5 baris |
| C5 | [x] | Hapus `getClient = () => prisma` wrapper | `src/services/embargoService.js` | 1 baris |
| C6 | [x] | Konsolidasi 6 duplikat fungsi slug → 1 fungsi di `inputSanitizer.js` | 6 file | ~40 baris |

**Verifikasi C**: `npm run dev` → login, CRUD faculty/dept, lihat thesis, search — semua jalan — PASS.

---

## Tahap D — Service Consolidation — ✅ SELESAI

> Merger 3 services ke 1. Masih zero schema change, tapi perlu trace semua caller.

| # | Status | Aksi | File | Hemat |
|---|--------|------|------|-------|
| D1 | [x] | Buat `src/services/systemSettingsService.js` (~40 baris) — generic upsert + cache | baru | — |
| D2 | [x] | Migrate caller `aboutService` → `systemSettingsService` | controller about | — |
| D3 | [x] | Migrate caller `brandingService` → `systemSettingsService` | controller branding | — |
| D4 | [x] | Migrate caller `contactService` → `systemSettingsService` | controller contact | — |
| D5 | [x] | `rm` `aboutService.js`, `brandingService.js`, `contactService.js` | 3 file | ~480 baris |

**Verifikasi D**: Buka halaman About, Contact di UI → data setting tampil & bisa diedit — PASS.

---

## Tahap E — Subprocess Bloat Replacement — ✅ SELESAI

> Ganti CLI subprocess `pg_dump`/`psql` spawn yang hanya buat query sederhana dengan Prisma `$queryRaw`.
> ⚠️ Jangan sentuh subprocess yang benar-benar butuh CLI binary (full backup dump/restore — itu wajar pakai `pg_dump`).

| # | Status | Aksi | File | Hemat |
|---|--------|------|------|-------|
| E1 | [x] | `getDatabaseSize` → `prisma.$queryRaw\`SELECT pg_database_size(current_database())\`` | `src/services/backup/databaseBackup.js` | ~66 baris |
| E2 | [x] | `checkDatabaseConnectivity` → `prisma.$queryRaw\`SELECT 1\`` | `src/services/restore/databaseRestore.js` | ~81 baris |
| E3 | [x] | `getDatabaseInfo` → Prisma `$queryRaw` count per table | `src/services/restore/databaseRestore.js` | ~95 baris |
| E4 | [x] | `verifyDatabaseIntegrity` → `prisma.$queryRaw` FK check | `src/services/restore/databaseRestore.js` | ~74 baris |
| E5 | [x] | Hapus `validateDumpFile` duplikat (sudah ada di `databaseBackup.js`) | `src/services/restore/databaseRestore.js` | ~39 baris |
| E6 | [x] | Konsolidasi `calculateChecksum` ke 1 shared util | `fileHandler.js`, `databaseBackup.js`, `fileBackup.js` | ~60 baris |

**Verifikasi E**: Fitur Backup & Restore di UI masih jalan — buat backup test, verifikasi metadata backup muncul — PASS.

---

## Tahap F — Shrink & Simplify — ✅ SELESAI

> Masing-masing independen, dikerjakan satu per satu secara modular.

| # | Status | Aksi | File | Hemat |
|---|--------|------|------|-------|
| F1 | [x] | `adminThesisController.js` form validation → Zod schema | `src/controllers/adminThesisController.js` | ~130 baris |
| F2 | [x] | `adminThesisController.js` form mapper → `Object.fromEntries` | `src/controllers/adminThesisController.js` | ~34 baris |
| F3 | [x] | `publicController.js` dual in-memory cache → pakai `cacheService` | `src/controllers/publicController.js` | ~80 baris |
| F4 | [x] | `getClientIp` 7-level fallback → `req.ip` | `src/services/statsService.js` | ~7 baris |
| F5 | [x] | `JSON.parse(JSON.stringify(v))` → `structuredClone(v)` | `src/services/statsService.js` / `publicThesisController.js` | 1 baris |
| F6 | [x] | `joinConditionsWithAnd` loop → `Prisma.join(conditions, ' AND ')` | `src/controllers/searchController.js` | ~15 baris |
| F7 | [x] | `escapeBibtex` 10x chained replace → 1 regex map | `src/services/bibtexExporter.js` | ~10 baris |
| F8 | [x] | `releaseEmbargoForFile` hapus redundant transaction wrapper | `src/services/embargoService.js` | ~8 baris |
| F9 | [x] | `backupService` + `restoreService` pakai shared prisma instance | kedua file | ~4 baris |
| F10 | [x] | Hapus `calculateEntropy`, `isFileEncrypted`, `testEncryptionRoundtrip` | `src/services/backup/encryption.js` | ~110 baris |
| F11 | [x] | Hapus guard `generalRateLimiter` tak terpakai | `src/app.js` | ~4 baris |
| F12 | [x] | Hapus `REJECTED` dari `THESIS_STATUSES`, `createCountMap` → `Object.fromEntries` | `src/controllers/adminController.js` | ~15 baris |

**Verifikasi F**: Per-subtask smoke test + `npm test` 55/55 PASS — PASS.

---

## Tahap G — Package Cleanup — ✅ SELESAI

> Last step karena paling mudah di-verify tapi bisa ada silent dependency tersembunyi.

| # | Status | Aksi |
|---|--------|------|
| G1 | [x] | `npm uninstall node-schedule` (0 usage, codebase pakai `node-cron`) |
| G2 | [x] | `npm uninstall csurf` (deprecated, sudah diganti custom `csrf`) |
| G3 | [x] | `npm uninstall joi` (hanya di `validators.js` yang sudah dihapus di Tahap A) |
| G4 | [x] | Hapus `@prisma/instrumentation` dari `optionalDependencies` + rapikan `package.json` |

**Verifikasi G**: `npm install` bersih (memangkas 38 packages), `node -c` LULUS, `npm test` 55/55 PASS (100%).

---

## Gate Final: Full Smoke Test Sebelum Deploy ke VPS

| # | Test | Expected |
|---|------|----------|
| 1 | Login admin | Redirect ke `/admin/dashboard` |
| 2 | Dashboard | Jumlah thesis sesuai |
| 3 | Buka 3 thesis publik | Detail render, metadata lengkap |
| 4 | PDF preview | PDF.js inline berfungsi |
| 5 | Download file | File terdownload, ukuran sesuai |
| 6 | Search | Hasil muncul |
| 7 | CRUD admin: buat + hapus thesis test | Berhasil |
| 8 | Backup feature | `/admin/backups` accessible |
| 9 | Browse by faculty/year | Navigasi berfungsi |

---

## Scoreboard Hasil Aktual (Tahap A s.d. Tahap G — SELESAI 100%)

| Tahap | Status | Aksi Utama & Hasil |
|---|:---:|---|
| **A — Pure Delete** | [x] | Hapus `stubs/`, `reviewController.js`, `validators.js`, modul yatim (-1.430 baris) |
| **B — Static Imports** | [x] | Standardisasi static ESM imports (Prisma, passport, bcrypt, multer) |
| **C — Global Patterns** | [x] | Hapus defensive check `isPrismaUnavailable`, sederhanakan render layout & slug (-155 baris) |
| **D — Service Merge** | [x] | Konsolidasi 3 service setting ke `systemSettingsService.js` (-440 baris) |
| **E — Subprocess Replace** | [x] | Ganti query subprocess `psql` dengan Prisma `$queryRaw` (-415 baris) |
| **F — Shrink & Simplify** | [x] | Zod form thesis, single cache, modern JS API, shared Prisma singleton (-440 baris) |
| **G — Package Cleanup** | [x] | Uninstall `node-schedule`, `csurf`, `joi`, hapus instrumentation (-38 packages) |
| **TOTAL AKHIR** | **SELESAI (100%)** | **-2.639 baris neto, -4 dependensi utama, 0 error sintaks, 55/55 tests lulus** |

---

## 📌 Status & Rencana Selanjutnya

- ✅ **Rencana Refactoring (Tahap A s.d. G) telah SELESAI 100% dan DITUTUP (CLOSED).**
- ✅ Seluruh perubahan telah di-merge ke branch `main` dan dipush ke GitHub.
- 🚀 **Satu-satunya langkah berikutnya yang aktif adalah: Gate Final Smoke Test & Deployment ke VPS Hostinger.**
- ℹ️ Backlog teknis umum non-refactor (seperti containerization Docker, CI/CD GitHub Actions, penambahan OpenAPI) dicatat terpisah di [`tech-debt.md`](tech-debt.md) untuk referensi pengembangan fitur masa depan.
