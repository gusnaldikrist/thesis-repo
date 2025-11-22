# Panduan Embargo Management

## Deskripsi
Panduan untuk admin dalam mengelola embargo pada file thesis, termasuk setting embargo, monitoring, dan auto-release.

---

## Apa itu Embargo?

**Embargo** adalah pembatasan waktu akses terhadap file thesis. File yang di-embargo tidak dapat didownload oleh publik sampai tanggal embargo berakhir.

### Alasan Penggunaan Embargo:

1. **Patent Pending** - Menunggu proses paten
2. **Publication Delay** - Menunggu publikasi jurnal
3. **Confidentiality** - Data sensitif perusahaan/institusi
4. **Author Request** - Permintaan khusus dari penulis
5. **Regulatory Compliance** - Requirement dari funding agency

### Tipe Access Level:

```
┌──────────────┬────────────────────────────────────┐
│ Access Level │ Description                        │
├──────────────┼────────────────────────────────────┤
│ PUBLIC       │ Semua orang bisa download          │
│ EMBARGOED    │ Dibatasi waktu, auto-release       │
│ RESTRICTED   │ Hanya admin yang bisa akses        │
└──────────────┴────────────────────────────────────┘
```

---

## Setting Embargo pada File Baru

### Saat Upload Thesis (Step 3)

**URL:** `/admin/theses/new` → Step 3 (File Upload)

**Setelah upload file:**

```
┌──────────────────────────────────────────────┐
│  File Settings                               │
├──────────────────────────────────────────────┤
│                                              │
│  Filename: fulltext.pdf                      │
│  Size: 2.5 MB                                │
│                                              │
│  File Type: [▼ FULL_TEXT ]                  │
│                                              │
│  Access Level: [▼ EMBARGOED ]               │
│                                              │
│  ┌────────────────────────────────────────┐ │
│  │  Embargo Settings                      │ │
│  │                                        │ │
│  │  Embargo End Date: *                   │ │
│  │  ┌──────────────────────────────────┐ │ │
│  │  │  [📅 31/12/2025]                 │ │ │
│  │  └──────────────────────────────────┘ │ │
│  │                                        │ │
│  │  Reason (Optional):                    │ │
│  │  ┌──────────────────────────────────┐ │ │
│  │  │ Patent pending                   │ │ │
│  │  └──────────────────────────────────┘ │ │
│  │                                        │ │
│  └────────────────────────────────────────┘ │
│                                              │
│  [Cancel]  [Save File Settings]              │
│                                              │
└──────────────────────────────────────────────┘
```

**Fields:**

**1. Embargo End Date (Required for EMBARGOED):**
- Format: DD/MM/YYYY
- Harus tanggal di masa depan
- Minimum: Besok
- Maximum: 10 tahun dari sekarang (configurable)

**2. Reason (Optional):**
- Catatan internal kenapa di-embargo
- Tidak ditampilkan ke publik
- Untuk tracking purposes

**Validasi:**
- ✅ End date wajib jika access level = EMBARGOED
- ✅ End date harus > today
- ✅ End date harus valid date
- ✅ Reason optional (max 500 chars)

**Simpan:**
- Klik **[Save File Settings]**
- File akan di-embargo sampai tanggal yang ditentukan
- Publik tidak bisa download sebelum tanggal tersebut

---

## Edit Embargo pada File Existing

### Cara Edit Embargo Settings

**URL:** `/admin/theses/:thesisId/files/:fileId/edit`

**Dari Thesis Detail Page:**

```
┌──────────────────────────────────────────────┐
│  Thesis Detail (Admin View)                  │
├──────────────────────────────────────────────┤
│  ...                                         │
│                                              │
│  📁 Files                                    │
│  ─────                                       │
│  ┌────────────────────────────────────────┐ │
│  │ 📄 fulltext.pdf                        │ │
│  │    Type: FULL_TEXT                     │ │
│  │    Size: 2.5 MB                        │ │
│  │    Access: 🔒 EMBARGOED                │ │
│  │    Embargo until: 31/12/2025           │ │
│  │                                        │ │
│  │    [✏ Edit] [🗑 Delete] [View]        │ │
│  └────────────────────────────────────────┘ │
│                                              │
└──────────────────────────────────────────────┘
```

**Klik [Edit]:**

**Edit Modal:**
```
┌──────────────────────────────────────────────┐
│  Edit File Settings                [×]       │
├──────────────────────────────────────────────┤
│                                              │
│  Current Settings:                           │
│  • Access Level: EMBARGOED                   │
│  • Embargo until: 31/12/2025                 │
│                                              │
│  ─────────────────────────────────────────  │
│                                              │
│  New Access Level: [▼ Select ]              │
│  ├─ PUBLIC                                   │
│  ├─ EMBARGOED (current)                      │
│  └─ RESTRICTED                               │
│                                              │
│  ┌ Embargo Settings (if EMBARGOED) ────────┐│
│  │                                          ││
│  │  New Embargo End Date:                   ││
│  │  ┌────────────────────────────────────┐ ││
│  │  │  [📅 31/03/2026]                   │ ││
│  │  └────────────────────────────────────┘ ││
│  │                                          ││
│  │  Reason:                                 ││
│  │  ┌────────────────────────────────────┐ ││
│  │  │ Extended for journal publication   │ ││
│  │  └────────────────────────────────────┘ ││
│  │                                          ││
│  └──────────────────────────────────────────┘│
│                                              │
│     [Cancel]  [Save Changes]                 │
│                                              │
└──────────────────────────────────────────────┘
```

**Perubahan yang Bisa Dilakukan:**

**1. Extend Embargo:**
- Perpanjang tanggal embargo
- Misal dari 31/12/2025 → 31/03/2026

**2. Shorten Embargo:**
- Percepat tanggal embargo
- Misal dari 31/12/2025 → 30/06/2025

**3. Remove Embargo:**
- Change access level: EMBARGOED → PUBLIC
- File langsung bisa diakses publik

**4. Restrict Access:**
- Change access level: EMBARGOED → RESTRICTED
- File hanya bisa diakses admin

**Save Changes:**
- Klik **[Save Changes]**
- Cache akan di-invalidate
- Perubahan langsung apply
- Flash message: "File access settings updated"

---

## Embargo Monitoring

### Embargo Report Dashboard

**URL:** `/admin/embargo-report`

**Dashboard View:**

```
┌─────────────────────────────────────────────────┐
│  Embargo Monitoring Dashboard                   │
├─────────────────────────────────────────────────┤
│                                                 │
│  📊 Overview Statistics                         │
│  ┌─────────────────────────────────────────┐   │
│  │ Currently Embargoed:     45 files       │   │
│  │ Expiring This Month:     8 files        │   │
│  │ Expiring Next Month:     12 files       │   │
│  │ Long-term (>1 year):     15 files       │   │
│  └─────────────────────────────────────────┘   │
│                                                 │
│  🔍 Filter & Search                             │
│  ┌─────────────────────────────────────────┐   │
│  │ Search: [____________]                   │   │
│  │ Department: [All ▼]  Year: [All ▼]     │   │
│  │ Expiring: [All ▼]                       │   │
│  │   ├─ This Month                         │   │
│  │   ├─ Next Month                         │   │
│  │   ├─ Next 3 Months                      │   │
│  │   └─ All                                │   │
│  └─────────────────────────────────────────┘   │
│                                                 │
│  📋 Embargoed Files List                        │
│  ┌──┬─────────┬──────────┬────────┬─────────┐  │
│  │# │ Thesis  │ File     │ End    │ Actions │  │
│  ├──┼─────────┼──────────┼────────┼─────────┤  │
│  │1 │ Impl... │ full.pdf │ 7 days │ [Edit]  │  │
│  │  │ Ahmad S.│ 2.5 MB   │ 25/11  │ [Release│  │
│  │  │ 2024    │          │ /2025  │  Now]   │  │
│  ├──┼─────────┼──────────┼────────┼─────────┤  │
│  │2 │ Anal... │ full.pdf │ 15 days│ [Edit]  │  │
│  │  │ Budi T. │ 1.8 MB   │ 03/12  │ [Release│  │
│  │  │ 2024    │          │ /2025  │  Now]   │  │
│  ├──┼─────────┼──────────┼────────┼─────────┤  │
│  │...                                       │  │
│  └─────────────────────────────────────────┘   │
│                                                 │
│  Showing 1-10 of 45 embargoed files             │
│  [← Previous] [1] [2] [3] [4] [5] [Next →]     │
│                                                 │
└─────────────────────────────────────────────────┘
```

**Information Displayed:**

**1. Overview Stats:**
- Total currently embargoed files
- Expiring this month (urgent)
- Expiring next month (upcoming)
- Long-term embargoes (>1 year)

**2. List Columns:**
- Thesis title (truncated)
- Author name
- Year
- File name & size
- Embargo end date
- Days remaining
- Quick actions

**3. Color Coding:**
```
🔴 Red:    Expiring in < 7 days (urgent)
🟠 Orange: Expiring in 7-30 days (upcoming)
🟡 Yellow: Expiring in 1-3 months (soon)
🟢 Green:  Expiring in > 3 months (stable)
```

**Actions Available:**

**[Edit]:**
- Edit embargo date
- Change access level

**[Release Now]:**
- Manual release embargo
- Confirm dialog
- Change access to PUBLIC immediately

---

## Manual Embargo Release

### Release Embargo Sebelum Waktunya

**Scenario:** Author request untuk release early, atau kondisi embargo sudah tidak berlaku.

**Steps:**

1. **Dari Embargo Report:**
   - Klik **[Release Now]** pada file yang ingin di-release

2. **Confirmation Dialog:**
```
┌──────────────────────────────────────────────┐
│  Release Embargo Early?                      │
├──────────────────────────────────────────────┤
│                                              │
│  You are about to release this file early.   │
│                                              │
│  File:   fulltext.pdf                        │
│  Thesis: Implementation of Deep Learning...  │
│  Author: Ahmad Budi Santoso                  │
│                                              │
│  Current embargo end date: 31/12/2025        │
│  Remaining time: 45 days                     │
│                                              │
│  Reason for early release (optional):        │
│  ┌────────────────────────────────────────┐ │
│  │ Author published in journal, OK to     │ │
│  │ release publicly now                   │ │
│  └────────────────────────────────────────┘ │
│                                              │
│  ⚠️ This action will make the file PUBLIC   │
│     and downloadable by anyone immediately.  │
│                                              │
│     [Cancel]  [Yes, Release Now]             │
│                                              │
└──────────────────────────────────────────────┘
```

3. **Klik [Yes, Release Now]:**
   - Access level changed: EMBARGOED → PUBLIC
   - Embargo end date cleared
   - Release reason logged
   - Cache invalidated
   - Flash message: "Embargo released successfully"

4. **Result:**
   - File langsung bisa didownload publik
   - Muncul di search results
   - Statistics tracking dimulai

---

## Automatic Embargo Release (Cron Job)

### How Auto-Release Works

**Sistem otomatis check embargo setiap hari:**

```
┌─────────────────────────────────────────────┐
│  Daily at 00:00 (midnight)                  │
│                                             │
│  ┌─────────────────────────────────────┐   │
│  │  Cron Job: Check Embargo            │   │
│  └─────────┬───────────────────────────┘   │
│            │                                │
│            ▼                                │
│  ┌─────────────────────────────────────┐   │
│  │  Query: Find files where            │   │
│  │  • accessLevel = EMBARGOED          │   │
│  │  • embargoEndDate <= TODAY          │   │
│  └─────────┬───────────────────────────┘   │
│            │                                │
│            ▼                                │
│  ┌─────────────────────────────────────┐   │
│  │  For each file:                     │   │
│  │  • Update accessLevel = PUBLIC      │   │
│  │  • Clear embargoEndDate             │   │
│  │  • Log release event                │   │
│  └─────────┬───────────────────────────┘   │
│            │                                │
│            ▼                                │
│  ┌─────────────────────────────────────┐   │
│  │  Invalidate cache                   │   │
│  └─────────┬───────────────────────────┘   │
│            │                                │
│            ▼                                │
│  ┌─────────────────────────────────────┐   │
│  │  Send notification (if enabled)     │   │
│  │  • Email to admin                   │   │
│  │  • List of released files           │   │
│  └─────────────────────────────────────┘   │
│                                             │
└─────────────────────────────────────────────┘
```

**Cron Job Configuration:**

**File:** `/scripts/check-embargo.js`

**Schedule:**
```bash
# Daily at 00:00 (midnight)
0 0 * * * /usr/bin/node /path/to/scripts/check-embargo.js
```

**Log Output:**
```
[2024-11-18 00:00:01] Embargo check started
[2024-11-18 00:00:02] Found 3 files to release
[2024-11-18 00:00:03] Released: thesis-001/fulltext.pdf
[2024-11-18 00:00:04] Released: thesis-045/appendix.pdf
[2024-11-18 00:00:05] Released: thesis-089/fulltext.pdf
[2024-11-18 00:00:06] Cache invalidated
[2024-11-18 00:00:07] Notification sent to admin
[2024-11-18 00:00:08] Embargo check completed
```

**Manual Run (untuk testing):**
```bash
# Run manually
npm run check-embargo

# Or direct node
node scripts/check-embargo.js
```

**Email Notification (jika enabled):**
```
From: Repository System <noreply@uniga.ac.id>
To: repository@uniga.ac.id
Subject: Embargo Auto-Release Report - 18 November 2024

Hello Admin,

The following embargoed files have been automatically
released and are now publicly accessible:

1. Implementation of Deep Learning...
   Author: Ahmad Budi Santoso (2024)
   File: fulltext.pdf
   Released: 18/11/2024

2. Analysis of Sentiment Using...
   Author: Budi Eko (2024)
   File: appendix.pdf
   Released: 18/11/2024

3. Design and Implementation...
   Author: Citra Dewi (2023)
   File: fulltext.pdf
   Released: 18/11/2024

Total files released: 3

---
This is an automated message from the Thesis Repository System.
```

---

## Bulk Embargo Operations

### Bulk Edit Embargo

**Untuk mengubah embargo banyak files sekaligus:**

**URL:** `/admin/embargo-report`

**Steps:**

1. **Select Files:**
```
☑ Thesis 1 - fulltext.pdf
☑ Thesis 2 - fulltext.pdf
☑ Thesis 3 - fulltext.pdf
☐ Thesis 4 - fulltext.pdf
```

2. **Bulk Actions:**
```
[Bulk Actions ▼]
  ├─ Extend Embargo
  ├─ Release All
  └─ Export Report
```

3. **Choose Action:**

**Extend Embargo:**
```
┌──────────────────────────────────────────────┐
│  Bulk Extend Embargo                         │
├──────────────────────────────────────────────┤
│                                              │
│  Selected: 3 files                           │
│                                              │
│  Extend by:                                  │
│  ○ 1 month                                   │
│  ○ 3 months                                  │
│  ○ 6 months                                  │
│  ● Custom date: [📅 31/12/2026]             │
│                                              │
│  [Cancel]  [Apply to All]                    │
│                                              │
└──────────────────────────────────────────────┘
```

**Release All:**
```
┌──────────────────────────────────────────────┐
│  Bulk Release Embargo                        │
├──────────────────────────────────────────────┤
│                                              │
│  ⚠️ You are about to release 3 files early  │
│                                              │
│  This will make all selected files PUBLIC    │
│  and downloadable immediately.               │
│                                              │
│  Files to release:                           │
│  • fulltext.pdf (Thesis 1)                   │
│  • fulltext.pdf (Thesis 2)                   │
│  • fulltext.pdf (Thesis 3)                   │
│                                              │
│  Reason (will apply to all):                 │
│  ┌────────────────────────────────────────┐ │
│  │ Batch release for published theses     │ │
│  └────────────────────────────────────────┘ │
│                                              │
│  [Cancel]  [Yes, Release All]                │
│                                              │
└──────────────────────────────────────────────┘
```

### Export Embargo Report

**Generate Excel/CSV report:**

**Click [Export Report]:**

**Export Options:**
```
┌──────────────────────────────────────────────┐
│  Export Embargo Report                       │
├──────────────────────────────────────────────┤
│                                              │
│  Format: [▼ Excel (XLSX) ]                  │
│          ├─ Excel (XLSX)                     │
│          ├─ CSV                              │
│          └─ PDF                              │
│                                              │
│  Include:                                    │
│  ☑ Thesis details                            │
│  ☑ Author information                        │
│  ☑ File information                          │
│  ☑ Embargo dates                             │
│  ☑ Days remaining                            │
│                                              │
│  Filter:                                     │
│  ○ All embargoed files                       │
│  ● Expiring in next 30 days                  │
│  ○ Custom date range                         │
│                                              │
│  [Cancel]  [Download Report]                 │
│                                              │
└──────────────────────────────────────────────┘
```

**Downloaded File:**
```
embargo_report_2024-11-18.xlsx
```

**Excel Columns:**
```
| Thesis ID | Title      | Author   | File      | Size | Embargo End | Days Left | Department |
|-----------|------------|----------|-----------|------|-------------|-----------|------------|
| THS-001   | Impl...    | Ahmad S. | full.pdf  | 2.5M | 2025-12-31  | 45        | Tek. Info  |
| THS-002   | Anal...    | Budi E.  | full.pdf  | 1.8M | 2025-11-25  | 7         | Tek. Info  |
```

---

## Troubleshooting

### Problem: Auto-release tidak jalan

**Penyebab:**
- Cron job tidak running
- Cron schedule salah
- Node.js process error

**Solusi:**
```bash
# Check cron logs
tail -f /var/log/cron.log

# Test manual run
node scripts/check-embargo.js

# Check crontab
crontab -l

# Re-add cron job
crontab -e
0 0 * * * /usr/bin/node /path/to/scripts/check-embargo.js
```

### Problem: File masih embargoed padahal sudah lewat tanggal

**Penyebab:**
- Cron job belum jalan hari ini
- Timezone mismatch
- Cache tidak cleared

**Solusi:**
```bash
# Manual run cron job
npm run check-embargo

# Clear cache
curl -X POST http://localhost:3000/admin/cache/clear

# Check timezone server
date
timedatectl
```

### Problem: Embargo date tidak bisa diubah

**Penyebab:**
- CSRF token expired
- Validation error
- Database connection issue

**Solusi:**
- Refresh page
- Check date format (DD/MM/YYYY)
- Ensure date is in future
- Check browser console for errors

---

## Best Practices

### Setting Embargo Duration

**Recommended Durations:**

**Patent Pending:**
- 6-12 months
- Adjust sesuai proses paten

**Publication Delay:**
- 6 months (journal processing time)
- Extend jika perlu

**Confidentiality:**
- 1-2 years (standard)
- Max 5 years (exceptional cases)

**Avoid:**
- ❌ Permanent embargo (use RESTRICTED instead)
- ❌ Too short (<1 month) - consider PUBLIC
- ❌ Too long (>10 years) - consider RESTRICTED

### Monitoring Schedule

**Weekly:**
- Check files expiring this month
- Contact authors if needed

**Monthly:**
- Review all embargoed files
- Extend if necessary
- Remove if conditions changed

**Quarterly:**
- Generate embargo report
- Analyze embargo patterns
- Update policies if needed

### Communication

**Notify Authors:**
- 1 month before embargo expires
- Confirm auto-release is OK
- Offer extension option

**Template Email:**
```
Subject: Embargo Expiring Soon - [Thesis Title]

Dear [Author Name],

Your thesis embargo is scheduled to expire on [Date].
After this date, your thesis will be publicly accessible.

Thesis: [Title]
Current embargo: Until [Date]

If you need to extend the embargo, please contact us
before [Date]. Otherwise, no action is needed.

Best regards,
Repository Team
```

---

## Related Documentation

- [Thesis Upload](./thesis-upload.md)
- [File Management](./file-management.md)
- [Admin Dashboard](./admin-dashboard.md)
- [Cron Job Setup](../deployment.md#cron-jobs)

---

**Last Updated:** November 2025
**Applies to Version:** 1.0+
