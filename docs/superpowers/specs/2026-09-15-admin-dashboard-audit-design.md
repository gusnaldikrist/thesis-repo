# Design Specification: Full-Spectrum Admin Dashboard Audit (7-Phase Roadmap)

- **Date**: 2026-09-15
- **Author**: Antigravity Agent & Gusnaldi Kristiadi Syah
- **Status**: APPROVED (Ready for Implementation Planning)
- **Target Subsystem**: SUAKA Admin Panel (`/admin/*`)
- **Repository**: `c:\dev\thesis-repo`
- **Companion Vault Note**: `C:\vault\01-Projects\thesis-repo\plan-audit-admin-dashboard.md`

---

## 1. Executive Summary & Objectives

SUAKA (Sistem Unggah-Akses Karya Akademik) telah menyelesaikan tahap redesain seluruh antarmuka publik (Halaman 1–8) secara 100% pada branch `feat/ui-redesign`. Langkah selanjutnya adalah melakukan **Audit dan Pembenahan Menyeluruh (Full-Spectrum Audit)** pada area Admin Dashboard (`/admin/*`).

Tujuan spesifikasi ini adalah menetapkan kerangka kerja audit terstruktur, bertahap, dan bebas dari regresi (*zero schema & database breakage*) untuk 7 domain admin panel.

---

## 2. Audit Matrix (4 Pillars of Evaluation)

Setiap halaman dan modul admin wajib dievaluasi dan diuji terhadap 4 pilar berikut:

```
┌───────────────────────────────┬───────────────────────────────┐
│   PILAR 1: UI/UX & DESIGN     │     PILAR 2: SECURITY & RBAC  │
│   • 0 Inline <style> tags     │     • Strict SUPER_ADMIN/ADMIN│
│   • Slate & Indigo Tokens     │     • CSRF on all mutation ops│
│   • Tabular-nums on metrics   │     • Sanitization (DOM/XSS)  │
├───────────────────────────────┼───────────────────────────────┤
│   PILAR 3: FUNCTIONAL CRUD    │     PILAR 4: CODE HEALTH & TDD│
│   • Zod schema validation     │     • Ponytail simplicity     │
│   • User-friendly flash alerts│     • Jest test suite per mod │
│   • Zero database breakage    │     • 100% PASS regression    │
└───────────────────────────────┴───────────────────────────────┘
```

1. **Pilar 1: UI/UX & Kepatuhan DESIGN.md**
   - **Zero Inline CSS**: Menghapus seluruh tag `<style>` kustom; menggantinya 100% dengan Tailwind CSS v4.
   - **Palet Institusional**: Slate (`slate-900`/`slate-600`/`slate-200`) dan Indigo (`indigo-600`/`indigo-50`).
   - **Tipografi & Angka**: Font Inter self-hosted dengan `tabular-nums` pada seluruh angka metrik, tanggal, dan paginasi.
   - **Responsivitas**: Sidebar drawer Alpine.js di mobile/tablet dan layout tabel horizontal yang dapat digeser mulus.

2. **Pilar 2: Keamanan & Role-Based Access Control (RBAC)**
   - **Role Segregation**: Rute sensitif (User Management, Settings, Backup/Restore) terkunci ketat di bawah middleware `requireSuperAdmin`. Role `ADMIN` biasa wajib menerima HTTP 403 Forbidden.
   - **Proteksi CSRF**: Seluruh formulir POST, PUT, DELETE menyertakan token CSRF (`csrfVerify`).
   - **Sanitasi Input & XSS**: Menggunakan DOMPurify / input sanitizer pada konten kaya (Quill) dan penolakan skema URL berbahaya (`javascript:`, `data:`).

3. **Pilar 3: Integritas Fungsional & Penanganan Error**
   - **Validasi Zod**: Validasi data form terpusat dengan umpan balik pesan kesalahan yang informatif.
   - **Flash Feedback**: Konfirmasi sukses atau error yang konsisten setelah aksi CRUD.
   - **Empty States**: Tampilan kosong yang informatif dan elegan saat dataset kosong.
   - **Zero Schema Change**: Tidak ada migrasi database yang merusak 447 karya akhir dan 3.334 softfile PDF.

4. **Pilar 4: Code Health & Pengujian Otomatis (TDD & Ponytail)**
   - **Ponytail Anti-Over-Engineering**: Menghapus kode mati, library tak terpakai, dan menyederhanakan script klien.
   - **Automated Test Suite**: Setiap modul wajib memiliki test suite Jest baru di `__tests__/unit/` atau `__tests__/integration/`.
   - **Verifikasi Wajib**: Setiap fase harus lulus `npm run build:css` dan `npm test` dengan hasil 100% PASS.

---

## 3. The 7-Phase Execution Plan (Foundation-First Sequencing)

### Fase 1: Admin Shell & Global Layout Foundation
- **Komponen Target**:
  - `views/layouts/admin.ejs`
  - `views/partials/admin-sidebar.ejs`
  - `views/partials/admin-topbar.ejs`
  - `views/partials/flash.ejs`
  - `views/partials/breadcrumbs.ejs`
- **Tindakan**:
  - Pindahkan 107 baris styling inline `<style>` Choices.js & scrollbar ke CSS terkompilasi/Tailwind utility.
  - Rapikan interaksi drawer mobile Alpine.js (`sidebarOpen`), optical balance brand header, dan active link states.
  - Standarisasi topbar profile dropdown, role pill badge, dan tombol logout aman.
  - Tulis test suite `__tests__/unit/adminLayout.test.js`.

### Fase 2: Dashboard Overview & Headline Metrics
- **Komponen Target**:
  - `views/admin/dashboard.ejs`
  - `src/controllers/adminDashboardController.js`
  - `src/routes/admin.js`
- **Tindakan**:
  - Redesign kartu KPI metrik ringkasan (Total Skripsi, Butuh Review, Embargo Aktif, Total Mahasiswa) dengan `tabular-nums`.
  - Optimalisasi antrean "Skripsi Perlu Tindakan" dan recent activity stream.
  - Tulis test suite `__tests__/unit/adminDashboard.test.js`.

### Fase 3: Master Data Akademik (4 Modul CRUD)
- **Komponen Target**:
  - Fakultas: `views/admin/faculties/` & `src/controllers/adminFacultyController.js`
  - Departemen: `views/admin/departments/` & `src/controllers/adminDepartmentController.js`
  - Dosen: `views/admin/lecturers/` & `src/controllers/adminLecturerController.js`
  - Metode Riset: `views/admin/research-methods/` & `src/controllers/adminResearchMethodController.js`
- **Tindakan**:
  - Standardisasi data table, search filter, pagination, empty state, dan modal delete konfirmasi.
  - Validasi integritas Foreign Key (menolak hapus fakultas/prodi yang masih memiliki data anak skripsi).
  - Tulis unit test CRUD dan batasan foreign key untuk masing-masing modul.

### Fase 4: Content Management Mini-CMS (2 Modul)
- **Komponen Target**:
  - Layanan: `views/admin/services/` & `src/controllers/adminServiceController.js`
  - FAQ: `views/admin/faqs/` & `src/controllers/adminFaqController.js`
- **Tindakan**:
  - Hardening Quill WYSIWYG editor (penolakan base64 binary image drop/paste, pembersihan atribut berbahaya).
  - Re-ordering FAQ order and category filtering.
  - Tulis unit test form submit and sanitization guards.

### Fase 5: Core Thesis Management & Review Workflow
- **Komponen Target**:
  - Kelola Skripsi: `views/admin/theses/` & `src/controllers/adminThesisController.js`
  - Alur Review: `views/admin/review/` & `src/services/reviewService.js`
  - Embargo Monitor: `views/admin/embargo-report.ejs` & `src/services/embargoService.js`
- **Tindakan**:
  - Validasi transisi status karya (`DRAFT` → `IN_REVIEW` → `APPROVED` / `REJECTED` → `PUBLISHED`).
  - Multer upload hardening, file checksum verification, PDF replace safeguards.
  - Audit mekanisme rilis embargo manual dan otomatis via cron job.
  - Tulis workflow integration test suite.

### Fase 6: User Management & Keamanan Akses Akun
- **Komponen Target**:
  - Pengguna: `views/admin/users/` & `src/controllers/userController.js`
  - Password: `views/admin/password/` & `src/controllers/passwordController.js`
- **Tindakan**:
  - Strict RBAC: Role `ADMIN` dilarang mengakses form create/edit/delete pengguna lain.
  - Anti-lockout guard: Mencegah Super Admin terakhir menonaktifkan atau menghapus akun sendiri.
  - Validasi kekuatan password dan rate limiting form reset password.
  - Tulis security unit test untuk boundary RBAC.

### Fase 7: System Tools & Settings (Super Admin Only)
- **Komponen Target**:
  - Backup & Restore: `views/admin/backups/`, `views/admin/restores/`, `src/controllers/backupController.js`, `src/controllers/restoreController.js`
  - Pengaturan Sistem: `views/admin/settings/`, `src/services/systemSettingsService.js`
- **Tindakan**:
  - Audit enkripsi snapshot backup AES-256 dan verifikasi keutuhan berkas tarball.
  - Pencegahan serangan Zip Slip / Path Traversal pada ekstraksi upload berkas restore.
  - Sanitasi form pengaturan instansi, email notifikasi, dan validasi format upload logo/favicon.
  - Tulis integration test backup & restore simulation.

---

## 4. Acceptance Criteria & Guardrails

1. **Zero Database Breakage**: 447 data skripsi, 3.334 berkas PDF, serta seluruh entitas master data tetap utuh.
2. **Zero Inline Styles**: Tidak ada lagi elemen `<style>` kustom di seluruh folder `views/admin/` dan `views/layouts/admin.ejs`.
3. **Automated Verification**: Seluruh 14 test suites yang ada saat ini (241 tests) tetap 100% PASS, ditambah test suite baru untuk setiap fase yang dikerjakan.
4. **Git Protocol (ADR-005)**: Setiap penyelesaian fase dieksekusi secara atomik dan hanya di-commit dengan izin eksplisit pengguna.
5. **Vault Synchronous Logging**: Setiap fase yang selesai wajib dicatat ke `session-log.md` dan `changelog.md`.
