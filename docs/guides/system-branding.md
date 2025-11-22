# Panduan Mengubah System Branding

## Deskripsi
Panduan untuk admin dalam mengubah branding sistem seperti nama institusi, logo, dan konten homepage.

---

## Prasyarat
- Login sebagai **SUPER_ADMIN**
- File logo dalam format PNG/JPG (jika ingin upload logo)
- Teks branding yang sudah disiapkan

---

## Akses Halaman Settings

**URL:** `/admin/settings`

**Cara Akses:**
1. Login sebagai admin
2. Klik menu **"Settings"** di sidebar admin
3. Atau langsung akses `/admin/settings`

---

## Halaman Settings Overview

```
┌─────────────────────────────────────────────────┐
│  System Settings                                │
├─────────────────────────────────────────────────┤
│                                                 │
│  ┌──────────────────────────────────────┐      │
│  │  Branding Settings                   │      │
│  │  Configure institution name & logo   │ [→]  │
│  └──────────────────────────────────────┘      │
│                                                 │
│  ┌──────────────────────────────────────┐      │
│  │  Contact Information                 │      │
│  │  Update contact details              │ [→]  │
│  └──────────────────────────────────────┘      │
│                                                 │
│  ┌──────────────────────────────────────┐      │
│  │  About Page Content                  │      │
│  │  Edit about page text                │ [→]  │
│  └──────────────────────────────────────┘      │
│                                                 │
└─────────────────────────────────────────────────┘
```

---

## Branding Settings

### Mengubah Branding

**URL:** `/admin/settings/branding`

**Form Fields:**

#### Institution Name
```
Institution Name (Indonesian): *
┌────────────────────────────────────────────┐
│ Universitas Garut                          │
└────────────────────────────────────────────┘

Institution Name (English):
┌────────────────────────────────────────────┐
│ Garut University                           │
└────────────────────────────────────────────┘
```

**Penggunaan:**
- Muncul di header website
- Muncul di footer
- Muncul di email notifications
- Muncul di citation exports

#### Repository Name
```
Repository Name (Indonesian): *
┌────────────────────────────────────────────┐
│ Repository Skripsi Pascasarjana            │
└────────────────────────────────────────────┘

Repository Name (English):
┌────────────────────────────────────────────┐
│ Graduate Thesis Repository                 │
└────────────────────────────────────────────┘
```

**Penggunaan:**
- Title tag di browser
- Meta description untuk SEO
- Header tagline

#### Homepage Quote
```
Homepage Quote (Indonesian):
┌────────────────────────────────────────────┐
│ Preserving Academic Excellence,            │
│ Empowering Future Innovations              │
└────────────────────────────────────────────┘

Homepage Quote (English):
┌────────────────────────────────────────────┐
│ Preserving Academic Excellence,            │
│ Empowering Future Innovations              │
└────────────────────────────────────────────┘
```

**Penggunaan:**
- Muncul di hero section homepage
- Sebagai tagline repositori
- Max 200 karakter
- Optional (bisa dikosongkan)

#### Logo Upload

**Current Logo:**
```
┌─────────────────────┐
│                     │
│   [Current Logo]    │
│                     │
└─────────────────────┘
Size: 250x250 px
```

**Upload New Logo:**
```
┌─────────────────────────────────────┐
│  Choose File  [No file chosen]      │
└─────────────────────────────────────┘

Supported formats: PNG, JPG, JPEG
Recommended size: 250x250 px
Max file size: 2 MB
```

**Logo Requirements:**
- Format: PNG (recommended), JPG, JPEG
- Size: 250x250 px (square, akan di-resize otomatis)
- Max file size: 2 MB
- Background: Transparent PNG recommended
- No text overlay (text ada di institution name)

**Upload Process:**
1. Klik **[Choose File]**
2. Pilih file logo dari komputer
3. Preview akan muncul
4. Klik **[Upload]**
5. Logo lama akan di-backup
6. Logo baru akan diterapkan

**Preview Logo:**
```
┌─────────────────────┐     ┌─────────────────────┐
│   Current Logo      │ ──► │    New Logo         │
└─────────────────────┘     └─────────────────────┘
```

#### Favicon Upload

**Favicon (Icon di Browser Tab):**
```
Current Favicon: [🎓]

Upload New Favicon:
┌─────────────────────────────────────┐
│  Choose File  [No file chosen]      │
└─────────────────────────────────────┘

Format: ICO, PNG (16x16 or 32x32)
```

**Favicon Requirements:**
- Format: ICO (recommended), PNG
- Size: 16x16 px atau 32x32 px
- Square shape
- Simple design (akan muncul kecil)

### Save Branding

**Tombol:**
```
[Cancel]  [Save Changes]
```

**Klik [Save Changes]:**
- Validasi form
- Upload logo/favicon ke server
- Update database settings
- Clear cache
- Flash message: "Branding updated successfully"
- Logo baru langsung apply di seluruh website

**After Save:**
```
✅ Branding updated successfully!

Your changes have been applied:
• Institution name updated
• Repository name updated
• Homepage quote updated
• Logo uploaded (if changed)

[View Homepage] [Back to Settings]
```

---

## Contact Information

### Mengubah Contact Info

**URL:** `/admin/settings/contact`

**Form Fields:**

#### Email
```
Contact Email: *
┌────────────────────────────────────────────┐
│ repository@uniga.ac.id                     │
└────────────────────────────────────────────┘

Support Email:
┌────────────────────────────────────────────┐
│ support@uniga.ac.id                        │
└────────────────────────────────────────────┘
```

**Penggunaan:**
- Contact page
- Footer
- Embargo request notifications
- System email sender

#### Phone
```
Phone Number: *
┌────────────────────────────────────────────┐
│ +62 262 232721                             │
└────────────────────────────────────────────┘

WhatsApp (Optional):
┌────────────────────────────────────────────┐
│ +62 812 3456 7890                          │
└────────────────────────────────────────────┘
```

**Format:**
- International format: +62 xxx xxx xxx
- Atau lokal: (0262) 232721

#### Address
```
Address (Indonesian): *
┌────────────────────────────────────────────┐
│ Jl. Jati No. 42B, Tarogong,               │
│ Garut, Jawa Barat 44151                   │
└────────────────────────────────────────────┘

Address (English):
┌────────────────────────────────────────────┐
│ Jl. Jati No. 42B, Tarogong,               │
│ Garut, West Java 44151, Indonesia         │
└────────────────────────────────────────────┘
```

#### Social Media

```
Facebook:
┌────────────────────────────────────────────┐
│ https://facebook.com/uniga.official        │
└────────────────────────────────────────────┘

Twitter/X:
┌────────────────────────────────────────────┐
│ https://twitter.com/uniga_official         │
└────────────────────────────────────────────┘

Instagram:
┌────────────────────────────────────────────┐
│ https://instagram.com/uniga.official       │
└────────────────────────────────────────────┘

LinkedIn:
┌────────────────────────────────────────────┐
│ https://linkedin.com/company/uniga         │
└────────────────────────────────────────────┘

YouTube:
┌────────────────────────────────────────────┐
│ https://youtube.com/@UnigaOfficial         │
└────────────────────────────────────────────┘
```

**Tips:**
- Gunakan full URL (dengan https://)
- Validasi link sebelum save
- Semua optional kecuali email & phone

**Save Contact:**
```
[Cancel]  [Save Contact Information]
```

---

## About Page Content

### Edit About Page

**URL:** `/admin/settings/about`

**Editor WYSIWYG:**

```
┌─────────────────────────────────────────────────┐
│ [B] [I] [U] [List] [Link] [Image] [Table]      │
├─────────────────────────────────────────────────┤
│                                                 │
│  Tentang Repository                             │
│  ==================                             │
│                                                 │
│  Repository Skripsi Pascasarjana Universitas   │
│  Garut adalah platform digital yang...          │
│                                                 │
│  ## Visi                                        │
│  Menjadi pusat penyimpanan dan diseminasi...   │
│                                                 │
│  ## Misi                                        │
│  1. Menyediakan akses terbuka...               │
│  2. Memfasilitasi pencarian...                 │
│                                                 │
└─────────────────────────────────────────────────┘

Character count: 1,234 / 10,000
```

**Available Formatting:**
- **Bold**, *Italic*, Underline
- Headings (H1-H6)
- Lists (ordered, unordered)
- Links
- Images (upload or URL)
- Tables
- Blockquotes
- Code blocks

**Content Suggestions:**

**Section 1: Introduction**
- Apa itu repository ini?
- Untuk siapa?
- Tujuan pembuatan

**Section 2: Vision & Mission**
- Visi institusi
- Misi repository
- Target pencapaian

**Section 3: Collections**
- Jenis thesis yang tersimpan
- Jumlah koleksi
- Cakupan tahun

**Section 4: Access Policy**
- Siapa yang bisa akses?
- Bagaimana cara download?
- Embargo policy

**Section 5: Contact for Help**
- Cara request akses
- Cara submit thesis
- Customer support

**Indonesian & English Tabs:**
```
┌───────────────┬───────────┐
│ 🇮🇩 Indonesia │ 🇬🇧 English │
└───────────────┴───────────┘

[Content in selected language]
```

**Save About:**
```
[Preview]  [Cancel]  [Save & Publish]
```

**Preview:**
- Lihat preview sebelum publish
- Test responsive design
- Check formatting

---

## Advanced Settings (Super Admin Only)

### Technical Settings

**URL:** `/admin/settings/advanced`

**⚠️ Warning:** Hanya untuk super admin yang paham technical implications.

#### File Upload Settings
```
Max File Size (MB): [50]
Allowed file types: [PDF]
Upload directory:   [/public/uploads]
```

#### Cache Settings
```
Enable caching:     [✓] Yes
Cache TTL (seconds): [600]  (10 minutes)
Redis enabled:      [✓] Yes
```

#### Rate Limiting
```
General rate limit:  [100] requests per [15] minutes
Login rate limit:    [5] attempts per [15] minutes
Download rate limit: [50] downloads per [15] minutes
```

#### Security Settings
```
Session timeout (hours): [24]
CSRF protection:         [✓] Enabled
XSS protection:          [✓] Enabled
Login lockout:           [✓] Enabled (5 attempts, 15min)
```

#### Statistics Settings
```
IP hashing:              [✓] Enabled (GDPR compliant)
Anonymous tracking:      [✓] Enabled
Stats salt:              [***********] (hidden)
```

**⚠️ Perhatian:**
- Perubahan di advanced settings mempengaruhi performa
- Backup database sebelum ubah settings
- Test di staging sebelum apply di production

---

## Apply Branding to Homepage

### Homepage Sections Affected

**1. Header**
```
┌─────────────────────────────────────────────┐
│ [Logo]  UNIVERSITAS GARUT                   │
│         Repository Skripsi Pascasarjana     │
└─────────────────────────────────────────────┘
```

**2. Hero Section**
```
┌─────────────────────────────────────────────┐
│                                             │
│   REPOSITORY SKRIPSI PASCASARJANA          │
│   Universitas Garut                         │
│                                             │
│   "Preserving Academic Excellence,          │
│    Empowering Future Innovations"           │
│                                             │
│   [Search Theses]                           │
│                                             │
└─────────────────────────────────────────────┘
```

**3. Footer**
```
┌─────────────────────────────────────────────┐
│ [Logo] Universitas Garut                    │
│                                             │
│ 📧 repository@uniga.ac.id                   │
│ 📞 +62 262 232721                           │
│ 📍 Jl. Jati No. 42B, Tarogong, Garut       │
│                                             │
│ [Facebook] [Twitter] [Instagram]            │
└─────────────────────────────────────────────┘
```

**4. Browser Tab**
```
[🎓] Repository Skripsi - Universitas Garut
```

**5. Email Templates**
```
From: Repository Skripsi <repository@uniga.ac.id>
Subject: [Universitas Garut Repository] ...

---
Universitas Garut
Repository Skripsi Pascasarjana
repository@uniga.ac.id
```

---

## Cache Invalidation

### Clear Cache After Branding Change

**Manual Clear:**
```
URL: /admin/cache/clear

[Clear All Cache]
```

**Otomatis:**
- Cache akan di-clear otomatis saat save settings
- Tunggu 1-2 menit untuk propagasi

**Verify Changes:**
1. Open incognito/private browser
2. Visit homepage
3. Check jika branding sudah berubah
4. Jika belum, force refresh (Ctrl+F5)

---

## Troubleshooting

### Problem: Logo tidak muncul

**Penyebab:**
- File tidak terupload dengan benar
- Path error
- Permission issue

**Solusi:**
```bash
# Check file permissions
ls -la public/uploads/branding/

# Should be readable
chmod 644 public/uploads/branding/logo.png
```

### Problem: Changes tidak apply

**Penyebab:**
- Cache belum clear
- Browser cache

**Solusi:**
1. Clear server cache: `/admin/cache/clear`
2. Clear browser cache: Ctrl+Shift+Delete
3. Hard refresh: Ctrl+F5
4. Try incognito mode

### Problem: Logo terdistorsi

**Penyebab:**
- Aspect ratio tidak 1:1 (tidak square)
- Resolusi terlalu rendah

**Solusi:**
- Gunakan image editor untuk crop ke square
- Recommended: 250x250 px atau 500x500 px
- Format PNG dengan transparent background

### Problem: Email tidak update

**Penyebab:**
- Email template masih cached
- SMTP config belum update

**Solusi:**
1. Restart aplikasi server
2. Clear email queue
3. Test send email

---

## Best Practices

### Logo Design

**Do's:**
- ✅ Use high resolution (min 250x250 px)
- ✅ Square aspect ratio (1:1)
- ✅ Transparent background (PNG)
- ✅ Simple, recognizable design
- ✅ Readable at small sizes

**Don'ts:**
- ❌ Low resolution (<100x100 px)
- ❌ Rectangular logo (akan terpotong)
- ❌ Complex details (tidak terlihat di size kecil)
- ❌ White background (clash dengan light theme)
- ❌ Text-heavy logo

### Homepage Quote

**Tips:**
- Short and memorable (max 100 characters)
- Inspirational atau mission-driven
- Avoid jargon
- Bilingual jika bisa

**Examples:**
```
✅ "Preserving Knowledge, Inspiring Innovation"
✅ "Where Research Meets Discovery"
✅ "Empowering Academic Excellence"

❌ "The Best Repository System Ever" (too boastful)
❌ "Powered by Latest Technology" (not relevant)
```

### Contact Information

**Keep Updated:**
- Review contact info setiap semester
- Pastikan email aktif dan dimonitor
- Test phone number masih aktif
- Update social media jika ada perubahan

---

## Bulk Branding Update

### Update Multi-Language Content

**Untuk update content dalam 2 bahasa:**

1. **Prepare content:**
   - Indonesian version
   - English version (translate or hire translator)

2. **Update systematically:**
   - Branding settings (ID & EN)
   - Contact info (ID & EN)
   - About page (ID & EN)
   - FAQ (ID & EN)
   - Services (ID & EN)

3. **Quality check:**
   - Grammar check (Grammarly, LanguageTool)
   - Consistency check
   - Cross-reference translations

---

## Rebranding Checklist

**Saat institusi rebranding:**

- [ ] Update institution name (ID & EN)
- [ ] Update repository name (ID & EN)
- [ ] Upload new logo
- [ ] Upload new favicon
- [ ] Update homepage quote
- [ ] Update contact email
- [ ] Update contact phone
- [ ] Update address
- [ ] Update social media links
- [ ] Update about page content
- [ ] Update FAQ references
- [ ] Update email templates
- [ ] Clear all cache
- [ ] Test all public pages
- [ ] Test email notifications
- [ ] Announce changes to users

---

## Related Documentation

- [FAQ Management](./faq-management.md)
- [Services Management](./services-management.md)
- [Admin User Management](./admin-user-management.md)
- [Cache Management](./cache-management.md)

---

**Last Updated:** November 2025
**Applies to Version:** 1.0+
