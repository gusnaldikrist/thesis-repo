# Product Requirements Document — SUAKA

> **SUAKA**: Sistem Unggah-Akses Karya Akademik
> **Author**: Gusnaldi Kristiadi Syah
> **Status dokumen**: Reverse-engineered dari kode sumber (bukan dokumen asli)

---

## Overview

SUAKA adalah platform repositori institusi berbasis web untuk mengelola dan mempublikasikan skripsi/tugas akhir mahasiswa. Sistem ini dirancang untuk perguruan tinggi (default: *Universitas Suaka*) dan memiliki tiga aktor utama:

- **Admin / Super Admin** — librarian atau staf yang mengelola konten, review, dan konfigurasi sistem
- **Publik (unauthenticated)** — pengunjung yang dapat browse dan unduh karya yang sudah dipublikasikan
- **Super Admin khusus** — administrator level sistem yang dapat mengakses pengaturan, backup, dan restore

Problem yang di-solve:
- Digitalisasi & preservasi karya akademik mahasiswa
- Portal publik untuk discovery & download skripsi
- Workflow review sebelum publikasi dengan kontrol akses (embargo)
- Analytics penggunaan (views, downloads, metadata export)

---

## Features

Fitur yang **sudah diimplementasi**:

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 1 | Authentication (login/logout) | Implemented | Passport.js Local Strategy, bcrypt, session Redis |
| 2 | Login lockout protection | Implemented | Configurable max attempts & lockout duration via env |
| 3 | Role-based access control | Implemented | SUPER_ADMIN, ADMIN; enforced via middleware |
| 4 | First-time setup wizard | Implemented | Setup page jika belum ada user di DB |
| 5 | Admin dashboard | Implemented | Statistik ringkasan (pending review, total theses) |
| 6 | Thesis CRUD (admin) | Implemented | Create, edit, publish, delete thesis oleh admin |
| 7 | Submission (multi-step wizard) | Implemented | 5-step wizard dengan auto-save draft, upload file per bagian |
| 8 | File upload (PDF only) | Implemented | Multer, max 50MB, checksum validation, 9 tipe file |
| 9 | Embargo management | Implemented | Set embargo per file, scheduled cron auto-release, manual release |
| 10 | Review workflow | Implemented | Admin approve / request changes / reject; reviewer notes |
| 11 | Public thesis portal | Implemented | Browse, search full-text, halaman detail, PDF preview |
| 12 | Download dengan rate limiting | Implemented | Download throttled, access control per FileAccessLevel |
| 13 | Full-text search | Implemented | Search by title, author, keyword, abstract |
| 14 | Browse by Faculty / Department / Year / Method | Implemented | 4 dimensi browse |
| 15 | Statistics tracking | Implemented | VIEW, DOWNLOAD, METADATA_EXPORT per thesis/file; IP hashing (GDPR) |
| 16 | Admin statistics dashboard + export | Implemented | Chart.js visualisasi, CSV/JSON export |
| 17 | Public statistics page | Implemented | Statistik agregat publik |
| 18 | BibTeX / RIS export | Implemented | Citation export untuk thesis |
| 19 | Faculty management | Implemented | CRUD faculty oleh admin |
| 20 | Department management | Implemented | CRUD department linked ke faculty |
| 21 | Lecturer management | Implemented | CRUD, NIDN, peran sebagai advisor/examiner |
| 22 | User management | Implemented | Admin CRUD user, toggle status, reset password |
| 23 | Research Method management | Implemented | CRUD metode penelitian, toggle status |
| 24 | Services & FAQ pages | Implemented | CMS sederhana untuk halaman Layanan & FAQ |
| 25 | System Settings | Implemented | Branding (logo, nama), contact info, about page (SUPER_ADMIN only) |
| 26 | Backup & Restore | Implemented | Full/DB-only/Files-only backup, enkripsi, scheduled cron, restore dengan rollback |
| 27 | Internationalisation (i18n) | Implemented | Bahasa Indonesia & English; language switcher |
| 28 | Redis caching | Implemented | Session store + cache layer untuk query berat |
| 29 | CSRF protection | Implemented | Custom token middleware (menggantikan csurf lama) |
| 30 | Rate limiting | Implemented | General, login, download, embargo bulk-release |
| 31 | Input sanitization | Implemented | XSS sanitizer pada semua request body |
| 32 | Password change (self-service) | Implemented | Admin dapat ganti password sendiri |

---

## User Flows

### Flow 1: Login

1. User buka `/login`
2. Masukkan username + password
3. Passport.js local strategy verifikasi via bcrypt + cek lockout
4. Jika berhasil: session di-regenerate, redirect ke `/admin/dashboard`
5. Jika gagal: increment login attempt counter, redirect ke `/login` dengan flash error

### Flow 2: Submission Thesis (Admin)

1. Admin buka `/admin/theses/create`
2. Isi form wizard multi-step: metadata (judul, abstrak, keyword) → advisor/examiner → upload file per bagian (COVER, CHAPTER_1..5, BIBLIOGRAPHY, APPENDIX)
3. Setiap file upload dikirim ke `POST /upload/thesis-file` (JSON response)
4. Status tersimpan sebagai `DRAFT`
5. Admin submit untuk review, status tetap `DRAFT` sampai di-approve
6. Admin lain (reviewer) buka `/admin/theses/{id}/edit` → Approve / Request Changes / Reject
7. Jika `APPROVED`, admin publish via `POST /admin/theses/{id}/publish` → `publishedAt` di-set, muncul di portal publik

### Flow 3: Public Discovery & Download

1. Pengunjung buka `/` → halaman beranda dengan statistik & quick links
2. Browse via `/browse/faculties`, `/browse/years`, `/browse/methods`, `/browse/recent`, `/browse/popular`
3. Atau search via `/search?q=...`
4. Klik thesis → halaman detail `/thesis/{id}/{slug}`
5. Preview PDF inline via PDF.js di `/thesis/{id}/files/{fileId}/preview`
6. Download via `/thesis/{id}/files/{fileId}/download` (rate limited, cek FileAccessLevel)
7. Export citation via `/thesis/{id}/export/bibtex`

### Flow 4: Embargo

1. Saat upload file, admin bisa set `accessLevel = EMBARGOED` + `embargoUntil` (tanggal)
2. File embargoed tidak bisa didownload publik sampai tanggal berakhir
3. Cron job berjalan setiap hari (default `1 0 * * *`) — auto-release file yang sudah expired
4. Admin dapat manually release via `/admin/embargo/files/{fileId}/release`
5. Bulk release semua expired via `POST /admin/embargo/release-expired`

### Flow 5: Backup & Restore (Super Admin)

1. SUPER_ADMIN buka `/admin/backups`
2. Create backup: pilih tipe (FULL / DATABASE_ONLY / FILES_ONLY), trigger manual
3. Backup dienkripsi, disimpan ke `BACKUP_DIR`
4. Restore: pilih backup → preview (dry-run) → konfirmasi → execute
5. Restore mendukung rollback jika gagal

---

## Out of Scope / Belum Ada

- Student self-registration (mahasiswa daftar sendiri — saat ini hanya admin yang buat user)
- Student portal / login terpisah (ada redirect ke `/student/dashboard` di kode tapi route tidak ada)
- Email notification (SMTP/email trigger tidak ditemukan di codebase)
- Virus scanning integrasi (disebutkan di README sebagai opsional, tidak diimplementasi)
- Multi-tenant (hanya satu institusi per deployment)
- DOI / Crossref integration
- REST API publik (hanya ada internal endpoint HTML, bukan JSON API)
