# User Guides - Thesis Repository System

Kumpulan panduan lengkap untuk menggunakan sistem repository thesis.

---

## 📋 Daftar Panduan

### 🔐 Authentication & Access

#### [Admin Login](./admin-login.md)
Panduan login ke sistem sebagai administrator.

**Topics Covered:**
- Cara login ke admin panel
- Keamanan & login attempt limiting
- Password requirements
- Session management
- Troubleshooting login issues
- Reset password
- Logout

**Target Users:** Admin, Super Admin

---

### 📚 Thesis Management

#### [Upload & Manage Thesis](./thesis-upload.md)
Panduan lengkap upload dan mengelola thesis.

**Topics Covered:**
- 4-step upload wizard (Author, Metadata, Files, Review)
- Metadata requirements (judul, abstrak, keywords)
- File upload & validation
- Research method selection
- Approve & publish thesis
- Edit existing thesis
- Delete thesis
- File management (add, edit, delete files)
- Bulk operations

**Target Users:** Admin

---

### ⚙️ System Configuration

#### [System Branding](./system-branding.md)
Panduan mengubah branding dan identitas sistem.

**Topics Covered:**
- Update institution name & logo
- Change repository name
- Edit homepage quote
- Upload favicon
- Contact information management
- About page content editing
- Advanced technical settings
- Cache invalidation
- Rebranding checklist

**Target Users:** Super Admin

---

### 🔍 Public Features

#### [Search & Browse Thesis](./public-search-browse.md)
Panduan untuk publik dalam mencari dan menelusuri thesis.

**Topics Covered:**
- Basic search
- Advanced search with filters
- Search results & sorting
- Browse by faculty/department/year
- Thesis detail page
- PDF preview
- Download files (dengan access level check)
- Export citation (BibTeX format)
- Mobile responsive view
- Troubleshooting

**Target Users:** Public, Students, Researchers

---

### 🔒 Embargo Management

#### [Embargo Management](./embargo-management.md)
Panduan mengelola embargo pada file thesis.

**Topics Covered:**
- Apa itu embargo & kenapa digunakan
- Setting embargo pada file baru
- Edit embargo settings
- Embargo monitoring dashboard
- Manual embargo release
- Automatic embargo release (cron job)
- Bulk embargo operations
- Export embargo report
- Best practices & recommendations

**Target Users:** Admin, Super Admin

---

### 📊 Analytics & Statistics

#### [Statistics Dashboard](./statistics-dashboard.md)
Panduan menggunakan dashboard statistik dan analytics.

**Topics Covered:**
- Public statistics page
- Overview statistics (cards, charts)
- Tab 1: Overview (faculty, dept, timeline, top theses)
- Tab 2: Methodology analysis
- Tab 3: Keywords analysis (word cloud, trends, velocity)
- Tab 4: Trends & AI insights
- Admin-only features
- Export statistics reports
- Interactive features
- Privacy & GDPR compliance
- Troubleshooting
- Best practices for monitoring

**Target Users:** Public (view-only), Admin (full access)

---

## 🎯 Quick Start Guides

### Untuk Admin Baru

**Step 1: Login**
1. Baca: [Admin Login](./admin-login.md)
2. Login dengan credentials yang diberikan
3. Ganti password setelah first login

**Step 2: Familiarize with System**
1. Explore admin dashboard
2. Baca: [System Branding](./system-branding.md)
3. Check current settings

**Step 3: Upload First Thesis**
1. Baca: [Upload & Manage Thesis](./thesis-upload.md)
2. Prepare data & files
3. Follow 4-step wizard

**Step 4: Monitor & Maintain**
1. Check [Embargo Management](./embargo-management.md) daily/weekly
2. Review [Statistics Dashboard](./statistics-dashboard.md) untuk insights
3. Regular maintenance tasks

### Untuk User Publik

**Step 1: Search Thesis**
1. Buka homepage
2. Gunakan search box atau advanced search
3. Lihat: [Search & Browse Thesis](./public-search-browse.md)

**Step 2: View Details**
1. Klik thesis dari search results
2. Baca abstract, metadata
3. Preview PDF

**Step 3: Download & Cite**
1. Download file (jika PUBLIC)
2. Export citation (BibTeX)
3. Import ke citation manager (Mendeley, Zotero)

---

## 📖 Additional Documentation

### Main Documentation

- [System Overview](../SYSTEM_OVERVIEW.md) - Overview lengkap sistem
- [README](../../README.md) - Project README
- [API Documentation](../api.md) - API reference (untuk developers)
- [Database Schema](../database.md) - Database structure
- [Deployment Guide](../deployment.md) - Production deployment

### Technical Documentation

- [Security Guide](../SECURITY.md) - Security implementations
- [Migration Guide](../MIGRATION_GUIDE.md) - Database migrations
- [Maintenance Guide](../maintenance.md) - System maintenance

---

## 🔧 Common Tasks

### Task: Upload Thesis Baru
**Guide:** [Upload & Manage Thesis](./thesis-upload.md) → Section "Alur Upload Thesis"
**Time:** ~10-15 menit
**Steps:** 4 steps (Author → Metadata → Files → Review)

### Task: Mengubah Logo Institusi
**Guide:** [System Branding](./system-branding.md) → Section "Logo Upload"
**Time:** ~5 menit
**Requirements:** PNG file 250x250px

### Task: Release Embargo File
**Guide:** [Embargo Management](./embargo-management.md) → Section "Manual Embargo Release"
**Time:** ~2 menit
**Steps:** Find file → Click Release → Confirm

### Task: Export Statistics Report
**Guide:** [Statistics Dashboard](./statistics-dashboard.md) → Section "Admin Statistics Dashboard"
**Time:** ~3 menit
**Format:** Excel, CSV, JSON, or PDF

### Task: Approve Thesis for Publication
**Guide:** [Upload & Manage Thesis](./thesis-upload.md) → Section "Approve Thesis"
**Time:** ~5 menit
**Requirements:** Thesis status = DRAFT

---

## ❓ Frequently Asked Questions

### General

**Q: Apa perbedaan antara DRAFT dan APPROVED?**
A: DRAFT = belum dipublikasi, tidak muncul di search publik. APPROVED = sudah dipublikasi, dapat dicari dan didownload publik.

**Q: Apa itu embargo?**
A: Embargo adalah pembatasan waktu akses file. File yang di-embargo tidak bisa didownload publik sampai tanggal embargo berakhir. Lihat: [Embargo Management](./embargo-management.md)

**Q: Bagaimana cara reset password admin?**
A: Hubungi super admin atau lihat: [Admin Login](./admin-login.md) → Section "Reset Password"

### Upload & Files

**Q: Format file apa yang didukung?**
A: Hanya PDF. File akan divalidasi magic byte saat upload.

**Q: Berapa max file size?**
A: Default 50 MB per file (configurable via environment variable). Lihat: [Upload & Manage Thesis](./thesis-upload.md)

**Q: Apakah bisa upload multiple files per thesis?**
A: Ya, bisa upload multiple files dengan tipe berbeda (FULL_TEXT, ABSTRACT, COVER, CHAPTER, ATTACHMENT).

**Q: Apa bedanya PUBLIC, EMBARGOED, RESTRICTED?**
A:
- PUBLIC = semua orang bisa download
- EMBARGOED = dibatasi waktu, auto-release saat tanggal tiba
- RESTRICTED = hanya admin yang bisa akses
Lihat: [Embargo Management](./embargo-management.md)

### Search & Access

**Q: Kenapa thesis tidak muncul di search?**
A: Kemungkinan:
1. Status masih DRAFT (belum di-approve)
2. Cache belum clear
3. Keywords tidak match dengan query
Lihat troubleshooting: [Search & Browse](./public-search-browse.md)

**Q: Bagaimana cara download thesis?**
A: Buka thesis detail page → Klik tombol [Download] pada file yang ingin didownload. Jika file di-embargo atau restricted, akan muncul pesan error. Lihat: [Search & Browse](./public-search-browse.md)

**Q: Apa itu BibTeX export?**
A: BibTeX adalah format citation yang bisa diimport ke citation managers seperti Mendeley, Zotero, EndNote. Lihat: [Search & Browse](./public-search-browse.md) → Section "Export Citation"

### Statistics

**Q: Berapa sering statistics di-update?**
A: Setiap 10 menit (cache TTL). Bisa manual refresh jika perlu real-time data. Lihat: [Statistics Dashboard](./statistics-dashboard.md)

**Q: Apakah IP address user disimpan?**
A: Tidak. IP address di-hash dengan salt sebelum disimpan untuk privacy (GDPR compliant). Lihat: [Statistics Dashboard](./statistics-dashboard.md) → Section "Privacy & Compliance"

### Troubleshooting

**Q: Error saat upload file, bagaimana?**
A: Check:
1. File size < 50 MB?
2. File format = PDF?
3. PDF tidak corrupt?
Lihat: [Upload & Manage Thesis](./thesis-upload.md) → Section "Troubleshooting"

**Q: Cache tidak clear, bagaimana?**
A: Admin bisa manual clear cache di `/admin/cache/clear`. Atau wait 10 menit untuk auto-clear.

**Q: Embargo auto-release tidak jalan?**
A: Check cron job status. Lihat: [Embargo Management](./embargo-management.md) → Section "Troubleshooting"

---

## 📞 Support

### Getting Help

**1. Check Documentation:**
- Cari di guides ini
- Baca troubleshooting section
- Check FAQ

**2. Check Logs:**
- Admin dapat akses logs di `/logs/app.log`
- Check browser console untuk frontend errors

**3. Contact Support:**
- Email: repository@uniga.ac.id (ganti dengan email institusi Anda)
- Include: screenshot, error message, steps to reproduce

**4. Report Bugs:**
- Create issue di GitHub repository
- Include: version, environment, detailed description

---

## 🆕 What's New

### Version 1.0 (Latest)

**New Features:**
- ✅ Comprehensive statistics dashboard
- ✅ Keyword analysis & word cloud
- ✅ Embargo auto-release
- ✅ Multi-language support (ID/EN)
- ✅ PDF preview modal
- ✅ BibTeX export

**Removed Features:**
- ❌ STUDENT role (admin-only submission)
- ❌ PENDING/REJECTED status (simplified workflow)
- ❌ Review queue (direct approval)

**Bug Fixes:**
- Fixed CSP violations
- Fixed file download links
- Improved cache invalidation
- Enhanced mobile responsiveness

See project commit history for details.

---

## 🔮 Coming Soon

**Planned Features:**
- Unit & integration testing
- RESTful API
- Elasticsearch integration
- Email notifications
- Bulk import/export
- Citation tracking
- Advanced analytics

See: [System Overview](../SYSTEM_OVERVIEW.md) → Section "Future Enhancements"

---

## 📝 Contributing

Jika Anda menemukan error dalam dokumentasi atau ingin menambahkan panduan baru:

1. Fork repository
2. Create branch: `docs/add-new-guide`
3. Edit atau tambahkan guide baru
4. Submit pull request
5. Describe changes clearly

**Documentation Standards:**
- Use markdown format
- Include clear section headers
- Add code examples where applicable
- Include troubleshooting section
- Update this index when adding new guides

---

## 📄 License

Dokumentasi ini adalah bagian dari Thesis Repository System project.

---

**Last Updated:** November 2025
**Documentation Version:** 1.0
**System Version:** 1.0+

---

**Quick Links:**
- [← Back to Main Documentation](../)
- [System Overview](../SYSTEM_OVERVIEW.md)
- [Project README](../../README.md)
