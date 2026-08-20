# Tech Debt & Known Issues — SUAKA

> Ditemukan dari hasil code review. Ordered by severity.
> **Referensi file menggunakan path relatif dari root repo.**

---

## Critical (Fix Segera)

| # | Issue | Location | Impact |
|---|-------|----------|--------|
| 1 | CSP (Content Security Policy) **dinonaktifkan** — `contentSecurityPolicy: false` | `src/app.js:73` | Tidak ada proteksi XSS di browser level; rentan terhadap injection attack |
| 2 | HSTS **dinonaktifkan** — komentar TODO untuk enable saat ada SSL | `src/app.js:88-97` | Jika app diakses via HTTPS, tidak ada enforce HTTPS-only; session cookie bisa di-intercept |
| 3 | `unsafe-inline` dan `unsafe-eval` ada di `scriptSrc` CSP config (jika CSP di-enable nanti) | `src/app.js:66` | CSP akan lemah — script injection masih dimungkinkan |
| 4 | Login endpoint (`POST /login`) **di-exempt dari CSRF** — hardcoded skip | `src/middleware/csrfProtection.js:71-73` | Login form tidak terproteksi CSRF; meski low-risk, ini membuka attack surface |
| 5 | `console.log` berisi data sensitif (username, role, path) di middleware production | `src/middleware/role.js:16,26,29,37` | Info leakage di log production; gunakan structured logging (Winston) |

---

## High Priority

| # | Issue | Location | Impact |
|---|-------|----------|--------|
| 1 | Student role (`STUDENT`) ada di redirect logic tapi **route `/student/dashboard` tidak ada** | `src/routes/auth.js:12-14` | Jika ada user dengan role STUDENT, login sukses tapi redirect ke 404 |
| 2 | Tidak ada **Docker / Docker Compose** — deployment manual dan tidak reproducible | root directory | Onboarding baru lambat; environment drift production vs development |
| 3 | Tidak ada **CI/CD pipeline** (`.github/workflows/`, dll) | root directory | Deploy manual; tidak ada automated test pada push |
| 4 | `console.error` dan `console.log` bercampur dengan Winston logger | `src/app.js`, `src/routes/auth.js` | Log tidak terstruktur, sulit di-aggregate di production monitoring |
| 5 | Dua validation library (`Joi` dan `Zod`) dipakai bersamaan tanpa standarisasi jelas | `package.json:49,60` | Maintenance overhead; inconsistency antar bagian kode |
| 6 | `choices.js` ada di dependencies tapi tidak ada penggunaan yang ditemukan | `package.json:38` | Dependency tidak terpakai; nambah attack surface dan ukuran `node_modules` |
| 7 | Tidak ada **rate limiting di admin routes** selain embargo — semua admin form bisa di-brute-force | `src/routes/admin.js` | Admin actions (delete, create) bisa di-spam |

---

## Medium Priority

| # | Issue | Location | Impact |
|---|-------|----------|--------|
| 1 | **Tidak konsisten service layer** — sebagian controller query Prisma langsung, sebagian via service | `src/controllers/adminThesisController.js`, `src/services/statsService.js` | Sulit di-maintain; unit test sulit karena coupling |
| 2 | **i18n behavior tidak intuitif** — locale default selalu `en` kecuali ada `?lang=` param; cookie language di-set tapi tidak dipakai | `src/app.js:237-239` | Language switcher mungkin tidak berfungsi konsisten |
| 3 | Multer upload config mungkin perlu validasi tambahan (MIME type sniffing) — hanya cek extension | `src/config/multer.js` | File dengan extension `.pdf` tapi MIME type berbeda bisa lolos |
| 4 | `csurf` (deprecated npm package) masih ada di `package.json` meski sudah diganti custom impl | `package.json:41`, `src/app.js:29` | Dependency tidak terpakai; berpotensi confusion |
| 5 | Tidak ada **request ID / correlation ID** untuk tracing antar log | `src/utils/logger.js` | Sulit debug request spesifik di production |
| 6 | `node-schedule` dan `node-cron` keduanya di-install tapi satu cron job sudah cukup dengan satu library | `package.json:52-53` | Duplikasi dependency |
| 7 | Tidak ada **health check yang bermakna** — `/health` hanya return `{ status: "ok" }` tanpa cek DB/Redis | `src/app.js:407-409` | Load balancer tidak bisa detect kegagalan downstream |

---

## Low Priority / Nice to Have

| # | Issue | Location | Impact |
|---|-------|----------|--------|
| 1 | Banyak komentar kode deprecated (CSRF migration, HSTS, CSP) yang di-comment-out tapi belum dihapus | `src/app.js:324-387` | Readability; noise di code review |
| 2 | Tidak ada **OpenAPI / Swagger spec** — API reference hanya di docs manual | `docs/api.md` | Developer integration lebih susah |
| 3 | Tidak ada **email notification** — upload, approval, reject tidak mengirim notifikasi | seluruh codebase | UX degraded untuk workflow review |
| 4 | `@prisma/instrumentation` di optional dependencies tapi konfigurasinya tidak ditemukan aktif | `package.json:73` | Prisma tracing tidak berjalan |
| 5 | Tidak ada **pagination yang konsisten** — beberapa list endpoint mungkin tidak paginate untuk data besar | `src/controllers/` | Performa degraded jika ribuan thesis |
| 6 | Tidak ada **backup untuk file uploads** yang terpisah dari backup sistem — uploads di `public/uploads/` | `src/services/backup/fileBackup.js` | Perlu verifikasi bahwa file uploads di-include dalam `FILES_ONLY` backup |
| 7 | Tailwind CSS dan Alpine.js di-load via **CDN** bukan bundled | `views/layouts/` | Availability tergantung CDN; tidak bisa digunakan offline |

---

## Recommendations

Prioritas fix berdasarkan impact:

1. **Enable CSP dan HSTS** begitu SSL dikonfigurasi — uncomment kode di `src/app.js:80-97` dan konfigurasi CSP direktif yang tepat
2. **Buat `Dockerfile` + `docker-compose.yml`** — produktivitas onboarding dan reproducible deployment
3. **Setup CI/CD** minimal dengan GitHub Actions — run `npm test` pada setiap PR
4. **Ganti semua `console.log`/`console.error` dengan Winston** di seluruh codebase untuk structured logging
5. **Tambahkan health check yang bermakna** — cek DB connection dan Redis ping di `/health`
6. **Hapus dependency tidak terpakai** — `choices.js`, `csurf`, pilih satu dari `Joi`/`Zod` dan `node-cron`/`node-schedule`
7. **Standardisasi service layer** — pindahkan Prisma query langsung dari controller ke service untuk testability
