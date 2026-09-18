# AGENTS.md — Konvensi Proyek thesis-repo (SUAKA)

> **Dibaca WAJIB oleh agent sebelum bekerja di proyek ini.**
> Konvensi umum vault (frontmatter, wikilink, tag, PARA) mengikuti **`C:\vault\AGENTS.md`** — baca file itu juga.

---

## 0. Konteks Sistem SUAKA

Proyek `thesis-repo` (Sistem Unggah-Akses Karya Akademik / SUAKA) berkembang menggunakan **context layer multi-agent**: kode ada di `C:\dev\thesis-repo`, logging/dokumentasi di `C:\vault\01-Projects\thesis-repo\`. Keduanya berpasangan.

- **Hub Dokumen Vault**: `C:\vault\01-Projects\thesis-repo\index.md` (BUKAN `spec.md`).
- **Konteks & Batasan Aktor Mutlak**: `C:\vault\01-Projects\thesis-repo\konteks-sistem-suaka.md`
  - Pengunjung publik adalah **100% GUEST / ANONIM** (tidak ada akun mahasiswa).
  - **DILARANG KERAS** memasang tombol "Login" di navbar/area publik. Jalur login hanya untuk staf internal perpustakaan.
  - Berkas terkunci/embargo tetap diarahkan permohonan aksesnya ke staf perpustakaan (`/contact`), bukan login.
- **Sistem Desain Acuan**: `C:\dev\thesis-repo\DESIGN.md` (Classical Academic Repository: Slate `slate-900`/`slate-600`/`slate-200`, Indigo `indigo-600`/`indigo-50`, Inter font self-hosted, angka wajib `tabular-nums`, geometri `rounded-lg`).

---

## 1. Struktur Proyek

- `src/` — Source code aplikasi Node.js (ES Modules), Express controllers, services, routes, middleware
- `views/` — Template EJS (views/layouts, views/public, views/admin, views/theses)
- `prisma/` — Schema database Prisma & migrasi
- `public/` — Asset statis (CSS terkompilasi, font lokal Inter, vendor scripts, uploads)
- `__tests__/` — Automated unit & integration tests Jest
- `.agents/` — Aturan & workflow agent proyek ini
  - `.agents/rules/` — `vault-logging.md`, `git-convention.md`, `code-style.md`
  - `.agents/workflows/` — `new-feature.md`

---

## 2. Aturan Utama Agent

1. **Logging Wajib ke Vault** setelah tiap task yang menghasilkan perubahan kode/dokumen — lihat `.agents/rules/vault-logging.md` (catat ke `C:\vault\01-Projects\thesis-repo\session-log.md` dan `changelog.md`). Task read-only (investigasi, review, brainstorming) tidak wajib logging.
2. **Frontmatter YAML** wajib di setiap note vault (title, date, tags, status, project: `thesis-repo`).
3. **Wikilink `[[...]]`** untuk tautan antar-note; dilarang path absolut `file:///C:/...` di dalam note vault.
4. **Git**: Conventional Commits, branch `feat/x`/`fix/x`, atomic commits, jangan force push ke `main` — lihat `.agents/rules/git-convention.md`.
5. **Persetujuan Eksplisit**: Tanpa persetujuan eksplisit pengguna, **JANGAN lakukan commit/push** (ADR-005 SUAKA).
6. **Verifikasi Wajib**: Sebelum menyatakan tugas **implementasi/perubahan kode** selesai, wajib jalankan:
   - `npm run build:css` (rebuild Tailwind CSS v4)
   - `npm test` (seluruh test suites wajib 100% PASS)
   - Task read-only (investigasi, review, brainstorming) **tidak perlu** verifikasi ini.

---

## 3. Behavioral Guidelines

Behavioral guidelines to reduce common LLM coding mistakes.

**Tradeoff:** Bias toward caution over speed. For trivial tasks, use judgment.

### 3.1 Think Before Coding
**Don't assume. Don't hide confusion. Surface tradeoffs.**
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.

### 3.2 Simplicity First (Ponytail Philosophy)
**Minimum code that solves the problem. Nothing speculative.**
- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

### 3.3 Surgical Changes
**Touch only what you must. Clean up only your own mess.**
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- Clean up unused imports/variables created by your changes.

### 3.4 Goal-Driven Execution
**Define success criteria. Loop until verified.**
- State a brief plan before multi-step tasks.
- Verifikasi otomatis mengikuti aturan poin 2.6 (hanya untuk task implementasi).

---

## 4. Workflow Standar (new-feature)

Lihat `.agents/workflows/new-feature.md` — ringkas: brainstorm/klarifikasi → implementation plan → eksekusi bertahap (guardrail anti-over-engineering) → review & verifikasi → log ke vault.

---

## 5. Rujukan

| Tujuan | Lokasi |
|:---|:---|
| Konvensi umum vault | `C:\vault\AGENTS.md` |
| Home & status vault | `C:\vault\Welcome.md`, `C:\vault\dashboard.md` |
| Hub proyek ini (vault) | `C:\vault\01-Projects\thesis-repo\index.md` |
| Konteks sistem & keamanan | `C:\vault\01-Projects\thesis-repo\konteks-sistem-suaka.md` |
| Session log proyek | `C:\vault\01-Projects\thesis-repo\session-log.md` |
| Design System resmi | `C:\dev\thesis-repo\DESIGN.md` |
| Format logging kanonik | `.agents/rules/vault-logging.md` |