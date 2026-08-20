# API Reference — SUAKA

> **Note**: SUAKA adalah aplikasi server-side rendered (SSR) berbasis EJS. Tidak ada REST API publik.
> Endpoint di sini adalah HTTP routes yang diakses via browser. Request/response umumnya berupa HTML,
> kecuali beberapa endpoint JSON yang dicatat di bawah.

---

## Base URL

```
http://localhost:3000   (development)
```

---

## Authentication

Metode: **Session-based** (express-session + Passport.js Local Strategy)

- Login via `POST /login` → session cookie dikirim ke browser
- Semua request authenticated menggunakan session cookie
- CSRF protection: form harus sertakan `_csrf` hidden field, atau header `X-CSRF-Token` untuk AJAX

---

## Route Groups

### Auth

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/login` | No | Tampilkan halaman login |
| POST | `/login` | No | Proses login (Passport local strategy) |
| GET | `/logout` | Yes | Logout dan destroy session |

**POST /login — Request Body:**
```
username=admin&password=admin123&_csrf=<token>
```
**Response:** Redirect ke `/admin/dashboard` (jika berhasil) atau `/login` (jika gagal)

---

### Public Portal

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/` | No | Beranda publik |
| GET | `/browse` | No | Browse index |
| GET | `/browse/recent` | No | Thesis terbaru |
| GET | `/browse/popular` | No | Thesis terpopuler |
| GET | `/browse/faculties` | No | List semua fakultas |
| GET | `/browse/faculties/:id` | No | Thesis per fakultas |
| GET | `/browse/departments/:id` | No | Thesis per departemen |
| GET | `/browse/years` | No | Browse per tahun |
| GET | `/browse/years/:year` | No | Thesis per tahun |
| GET | `/browse/methods` | No | Browse per metode penelitian |
| GET | `/search` | No | Search thesis (query param: `?q=keyword`) |
| GET | `/thesis/:id/:slug?` | No | Halaman detail thesis |
| GET | `/theses/:id` | No | Alias redirect ke `/thesis/:id` |
| GET | `/thesis/:id/files/:fileId/preview` | No | PDF preview inline |
| GET | `/thesis/:id/files/:fileId/download` | No | Download file (rate limited, cek embargo) |
| GET | `/thesis/:id/export/bibtex` | No | Export BibTeX citation |
| GET | `/statistics` | No | Halaman statistik publik |
| GET | `/services` | No | Halaman layanan |
| GET | `/services/:slug` | No | Detail layanan |
| GET | `/faq` | No | Halaman FAQ |
| GET | `/about` | No | Halaman tentang |
| GET | `/contact` | No | Halaman kontak |

---

### File Upload (JSON API)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/upload/thesis-file` | Yes (ADMIN/SUPER_ADMIN) | Upload satu file PDF untuk thesis |
| DELETE | `/upload/thesis-file/:id` | Yes (ADMIN/SUPER_ADMIN) | Hapus file yang sudah diupload |

**POST /upload/thesis-file — Request:**
- Content-Type: `multipart/form-data`
- Field: `file` (PDF, max 50MB)
- Header: `X-CSRF-Token: <token>`

**POST /upload/thesis-file — Response (JSON):**
```json
{
  "success": true,
  "fileId": "cuid-abc123",
  "filename": "thesis-cover.pdf",
  "fileSize": 1048576
}
```

**Error Response (JSON):**
```json
{
  "success": false,
  "message": "Only PDF files are allowed."
}
```

**DELETE /upload/thesis-file/:id — Response (JSON):**
```json
{ "success": true }
```

---

### Admin Panel

Semua route `/admin/*` memerlukan auth sebagai `ADMIN` atau `SUPER_ADMIN`.

#### Dashboard

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/admin` | ADMIN+ | Redirect ke `/admin/dashboard` |
| GET | `/admin/dashboard` | ADMIN+ | Dashboard admin |

#### Thesis Management

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/admin/theses` | ADMIN+ | List semua thesis |
| GET | `/admin/theses/create` | ADMIN+ | Form create thesis |
| POST | `/admin/theses` | ADMIN+ | Simpan thesis baru |
| GET | `/admin/theses/:id/edit` | ADMIN+ | Form edit thesis |
| PUT | `/admin/theses/:id` | ADMIN+ | Update thesis |
| DELETE | `/admin/theses/:id` | ADMIN+ | Hapus thesis |
| GET | `/admin/theses/:id/files` | ADMIN+ | List file thesis |
| POST | `/admin/theses/:id/publish` | ADMIN+ | Publish thesis (set publishedAt) |
| GET | `/admin/api/keywords` | ADMIN+ | Autocomplete keyword suggestions (JSON) |

**GET /admin/api/keywords — Response (JSON):**
```json
["machine learning", "deep learning", "natural language processing"]
```

#### Faculty & Department

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/admin/faculties` | ADMIN+ | List fakultas |
| GET | `/admin/faculties/create` | ADMIN+ | Form create |
| POST | `/admin/faculties` | ADMIN+ | Simpan |
| GET | `/admin/faculties/:id/edit` | ADMIN+ | Form edit |
| PUT | `/admin/faculties/:id` | ADMIN+ | Update |
| DELETE | `/admin/faculties/:id` | ADMIN+ | Hapus |
| GET | `/admin/departments` | ADMIN+ | List departemen |
| GET | `/admin/departments/create` | ADMIN+ | Form create |
| POST | `/admin/departments` | ADMIN+ | Simpan |
| GET | `/admin/departments/:id/edit` | ADMIN+ | Form edit |
| PUT | `/admin/departments/:id` | ADMIN+ | Update |
| DELETE | `/admin/departments/:id` | ADMIN+ | Hapus |

#### Lecturer, User, Research Method

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET/POST | `/admin/lecturers[/create]` | ADMIN+ | CRUD dosen |
| GET/PUT/DELETE | `/admin/lecturers/:id[/edit]` | ADMIN+ | Edit/Delete dosen |
| GET/POST | `/admin/users[/create]` | ADMIN+ | CRUD user admin |
| POST | `/admin/users/:id/reset-password` | ADMIN+ | Reset password user |
| POST | `/admin/users/:id/toggle-status` | ADMIN+ | Aktif/nonaktif user |
| GET/POST | `/admin/research-methods[/create]` | ADMIN+ | CRUD metode penelitian |
| GET/PUT | `/admin/research-methods/:code[/edit]` | ADMIN+ | Edit metode |
| POST | `/admin/research-methods/:code/toggle-status` | ADMIN+ | Toggle aktif |

#### Statistics

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/admin/statistics` | ADMIN+ | Dashboard statistik |
| GET | `/admin/statistics/export` | ADMIN+ | Export laporan (CSV/JSON) |

#### Embargo

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/admin/embargo/report` | ADMIN+ | Laporan file embargo |
| POST | `/admin/embargo/release-expired` | ADMIN+ | Bulk release embargo expired (rate limited) |
| POST | `/admin/embargo/files/:fileId/release` | ADMIN+ | Release embargo satu file |

#### Services & FAQ

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET/POST | `/admin/services[/create]` | ADMIN+ | CRUD layanan |
| GET/PUT/DELETE | `/admin/services/:id[/edit]` | ADMIN+ | Edit/Delete layanan |
| GET/POST | `/admin/faqs[/create]` | ADMIN+ | CRUD FAQ |
| GET/PUT | `/admin/faqs/:id[/edit]` | ADMIN+ | Edit FAQ |
| POST | `/admin/faqs/:id/delete` | ADMIN+ | Hapus FAQ |

#### Password

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/admin/password/change` | ADMIN+ | Form ganti password |
| POST | `/admin/password/change` | ADMIN+ | Proses ganti password |

#### Settings (SUPER_ADMIN only)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/admin/settings` | SUPER_ADMIN | Halaman pengaturan sistem |
| POST | `/admin/settings/branding` | SUPER_ADMIN | Update branding (logo, nama) |
| POST | `/admin/settings/contact` | SUPER_ADMIN | Update info kontak |
| POST | `/admin/settings/about` | SUPER_ADMIN | Update halaman about |

#### Setup (No Auth — hanya saat first run)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/admin/setup` | No | Halaman setup awal |
| POST | `/admin/setup` | No | Proses setup (buat admin pertama) |

---

### Backup & Restore (SUPER_ADMIN only)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/admin/backups` | SUPER_ADMIN | List semua backup |
| GET | `/admin/backups/create` | SUPER_ADMIN | Form create backup |
| POST | `/admin/backups/create` | SUPER_ADMIN | Jalankan backup |
| GET | `/admin/backups/stats` | SUPER_ADMIN | Statistik backup (JSON) |
| POST | `/admin/backups/cleanup` | SUPER_ADMIN | Cleanup backup lama |
| GET | `/admin/backups/restore-from-file` | SUPER_ADMIN | Form upload backup eksternal |
| POST | `/admin/backups/restore-from-file` | SUPER_ADMIN | Upload file backup untuk restore |
| GET | `/admin/backups/:id` | SUPER_ADMIN | Detail backup |
| GET | `/admin/backups/:id/download` | SUPER_ADMIN | Download file backup |
| POST | `/admin/backups/:id/validate` | SUPER_ADMIN | Validasi integritas backup |
| DELETE | `/admin/backups/:id` | SUPER_ADMIN | Hapus backup |
| GET | `/admin/backups/:id/restore` | SUPER_ADMIN | Form konfirmasi restore |
| POST | `/admin/backups/:id/restore/preview` | SUPER_ADMIN | Preview restore (dry-run) |
| POST | `/admin/backups/:id/restore` | SUPER_ADMIN | Eksekusi restore |
| GET | `/admin/restores` | SUPER_ADMIN | List history restore |
| GET | `/admin/restores/:id` | SUPER_ADMIN | Detail restore |
| GET | `/admin/restores/:id/status` | SUPER_ADMIN | Status restore (JSON polling) |
| POST | `/admin/restores/:id/rollback` | SUPER_ADMIN | Rollback restore |

---

### Health Check

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/health` | No | Health check endpoint |

**Response (JSON):**
```json
{ "status": "ok" }
```
