# Panduan Upload Thesis

## Deskripsi
Panduan lengkap untuk admin dalam mengupload dan mengelola thesis baru ke dalam sistem.

---

## Prasyarat
- Login sebagai admin/super admin
- Data thesis sudah lengkap (metadata + file PDF)
- Informasi dosen pembimbing dan penguji
- Departemen sudah terdaftar di sistem

---

## Alur Upload Thesis

### Overview Workflow

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   Step 1     │ ──► │   Step 2     │ ──► │   Step 3     │ ──► │   Step 4     │
│  Author &    │     │  Metadata    │     │  File Upload │     │  Review &    │
│  Committee   │     │              │     │              │     │  Submit      │
└──────────────┘     └──────────────┘     └──────────────┘     └──────────────┘
```

---

## Langkah-langkah Detail

### Step 1: Author & Committee Information

**URL:** `/admin/theses/new` → Step 1

**Form Fields:**

#### Author Information
```
Author First Name:  [________________] *
Author Middle Name: [________________]  (optional)
Author Last Name:   [________________] *
```

#### Graduation Information
```
Graduation Year:    [____] *
                    (Format: YYYY, contoh: 2024)
```

#### Committee Selection

**Advisor (Pembimbing Utama):**
```
┌─────────────────────────────────────┐
│ 🔍 Search advisor...                │
├─────────────────────────────────────┤
│ Dr. Ahmad Fauzi, S.Kom, M.T.        │
│ Prof. Budi Santoso, S.Si, Ph.D      │
│ Dr. Citra Dewi, S.T, M.Kom          │
└─────────────────────────────────────┘
```
- Gunakan dropdown searchable (Choices.js)
- Ketik nama untuk search
- Pilih satu advisor (required)

**Examiners (Tim Penguji):**
```
┌─────────────────────────────────────┐
│ 🔍 Search examiners...              │
├─────────────────────────────────────┤
│ ☑ Dr. Eko Prasetyo, S.Kom, M.Sc    │
│ ☐ Dr. Fitri Lestari, S.Si, M.T     │
│ ☐ Dr. Gita Sari, S.Kom, Ph.D       │
└─────────────────────────────────────┘
```
- Multi-select (dapat pilih beberapa)
- Minimum 1 examiner
- Recommended: 2-3 examiners

**Validasi Step 1:**
- ✅ Author first name wajib diisi
- ✅ Author last name wajib diisi
- ✅ Graduation year wajib (format YYYY)
- ✅ Advisor wajib dipilih
- ✅ Minimal 1 examiner

**Tombol:**
- **[Next: Metadata →]** - Lanjut ke step 2
- **[Cancel]** - Batalkan dan kembali ke daftar thesis

---

### Step 2: Metadata

**URL:** `/admin/theses/new` → Step 2

**Form Fields:**

#### Department Selection
```
Faculty:    [▼ Select Faculty    ] *
Department: [▼ Select Department ] *
```
- Pilih faculty terlebih dahulu
- Department akan terfilter berdasarkan faculty
- Keduanya wajib dipilih

#### Thesis Title

**Indonesian Title (Required):**
```
Judul (Bahasa Indonesia): *
┌────────────────────────────────────────────┐
│                                            │
│  [Judul thesis dalam Bahasa Indonesia]    │
│                                            │
└────────────────────────────────────────────┘
Maximum 500 characters
```

**English Title (Optional):**
```
Title (English):
┌────────────────────────────────────────────┐
│                                            │
│  [Thesis title in English]                │
│                                            │
└────────────────────────────────────────────┘
Maximum 500 characters
```

#### Abstract

**Indonesian Abstract (Required):**
```
Abstrak (Bahasa Indonesia): *
┌────────────────────────────────────────────┐
│                                            │
│                                            │
│  [Abstrak lengkap dalam Bahasa Indonesia] │
│                                            │
│                                            │
└────────────────────────────────────────────┘
Minimum 100 characters
```

**English Abstract (Optional):**
```
Abstract (English):
┌────────────────────────────────────────────┐
│                                            │
│                                            │
│  [Complete abstract in English]           │
│                                            │
│                                            │
└────────────────────────────────────────────┘
Minimum 100 characters (if provided)
```

#### Keywords

**Indonesian Keywords (Required):**
```
Kata Kunci (Bahasa Indonesia): *
┌────────────────────────────────────────────┐
│ machine learning, deep learning, CNN      │
└────────────────────────────────────────────┘
Separated by commas
Minimum 3 keywords
```

**English Keywords (Optional):**
```
Keywords (English):
┌────────────────────────────────────────────┐
│ machine learning, deep learning, CNN      │
└────────────────────────────────────────────┘
Separated by commas
```

**Tips untuk Keywords:**
- Gunakan kata kunci spesifik
- Hindari kata yang terlalu umum
- Pisahkan dengan koma
- Minimal 3, maksimal 10 keywords
- Gunakan lowercase
- Konsisten dengan topik thesis

#### Research Method

```
Research Method: *
┌─────────────────────────────────────┐
│ ○ Experimental                      │
│ ○ Qualitative                       │
│ ○ Quantitative                      │
│ ○ Mixed Method                      │
│ ○ Secondary Research                │
│ ○ Other                             │
└─────────────────────────────────────┘
```

**Penjelasan Method:**
- **Experimental** - Penelitian eksperimen dengan treatment
- **Qualitative** - Penelitian kualitatif (observasi, wawancara)
- **Quantitative** - Penelitian kuantitatif (data numerik, statistik)
- **Mixed Method** - Kombinasi kualitatif dan kuantitatif
- **Secondary Research** - Penelitian berbasis data sekunder
- **Other** - Metode lain yang tidak termasuk kategori di atas

**Validasi Step 2:**
- ✅ Faculty & Department wajib dipilih
- ✅ Judul Indonesia wajib (max 500 chars)
- ✅ Abstrak Indonesia wajib (min 100 chars)
- ✅ Keywords Indonesia wajib (min 3 keywords)
- ✅ Research method wajib dipilih
- ✅ Judul Inggris (jika diisi) max 500 chars
- ✅ Abstrak Inggris (jika diisi) min 100 chars

**Tombol:**
- **[← Previous]** - Kembali ke step 1
- **[Next: Upload Files →]** - Lanjut ke step 3
- **[Save Draft]** - Simpan sebagai draft

---

### Step 3: File Upload

**URL:** `/admin/theses/new` → Step 3

#### Upload Area

```
┌─────────────────────────────────────────────────┐
│  📄  Drag & drop files here                     │
│                                                 │
│     or click to browse                          │
│                                                 │
│  Accepted: PDF only                             │
│  Max size: 50 MB per file                       │
└─────────────────────────────────────────────────┘
```

#### File Management Table

**Setelah upload:**

```
┌──────────────┬──────────────┬──────────────┬──────────────┬─────────┐
│ Filename     │ Type         │ Size         │ Access       │ Actions │
├──────────────┼──────────────┼──────────────┼──────────────┼─────────┤
│ fulltext.pdf │ FULL_TEXT    │ 2.5 MB       │ PUBLIC       │ 🗑 Edit │
│ abstract.pdf │ ABSTRACT     │ 156 KB       │ PUBLIC       │ 🗑 Edit │
│ cover.pdf    │ COVER        │ 89 KB        │ PUBLIC       │ 🗑 Edit │
└──────────────┴──────────────┴──────────────┴──────────────┴─────────┘

[+ Add Another File]
```

#### File Configuration

**Untuk setiap file yang diupload:**

**1. File Type (Required):**
```
File Type: [▼ Select Type ]
           ├─ FULL_TEXT (Full Thesis PDF)
           ├─ ABSTRACT (Abstract Only)
           ├─ COVER (Cover Page)
           ├─ CHAPTER (Individual Chapter)
           └─ ATTACHMENT (Supplementary Material)
```

**2. Access Level (Required):**
```
Access Level: [▼ Select Access ]
              ├─ PUBLIC (Anyone can download)
              ├─ EMBARGOED (Time-restricted)
              └─ RESTRICTED (Admin only)
```

**3. Embargo Settings (If EMBARGOED):**
```
Embargo End Date: [📅 DD/MM/YYYY]

Example: 31/12/2025
File akan otomatis public setelah tanggal ini
```

#### File Type Guidelines

**FULL_TEXT:**
- Complete thesis PDF
- Biasanya file terbesar
- Wajib ada minimal 1 file FULL_TEXT

**ABSTRACT:**
- Abstract only (1-2 pages)
- Optional
- Untuk quick preview

**COVER:**
- Cover page dan preliminary pages
- Optional
- Useful untuk citation preview

**CHAPTER:**
- Individual chapters
- Optional
- Jika thesis dipecah per bab

**ATTACHMENT:**
- Appendix, supplementary data
- Code, datasets, etc.
- Optional

#### Upload Process

**Validasi Client-side:**
1. File type harus PDF (magic byte check)
2. File size max 50 MB (configurable via env)
3. Filename sanitization (no special chars)

**Upload ke Server:**
```
[████████████░░░░░░░░] 65% - Uploading fulltext.pdf
```

**Server-side Processing:**
1. Virus scan (if enabled)
2. PDF magic byte validation
3. SHA-256 checksum generation
4. File saved to `/public/uploads/`
5. Metadata saved to database

**Success Response:**
```
✅ File uploaded successfully
   • Filename: fulltext.pdf
   • Size: 2.5 MB
   • Type: FULL_TEXT
   • Checksum: a3f2c9e1...
```

**Validasi Step 3:**
- ✅ Minimal 1 file FULL_TEXT wajib diupload
- ✅ Setiap file harus punya type
- ✅ Setiap file harus punya access level
- ✅ Jika EMBARGOED, embargo date wajib
- ✅ Embargo date harus di masa depan

**Tombol:**
- **[← Previous]** - Kembali ke step 2
- **[Next: Review →]** - Lanjut ke step 4
- **[Save Draft]** - Simpan sebagai draft

---

### Step 4: Review & Submit

**URL:** `/admin/theses/new` → Step 4

#### Preview All Information

**Section 1: Author & Committee**
```
┌─────────────────────────────────────────────┐
│ Author Information                          │
├─────────────────────────────────────────────┤
│ Name:            Ahmad Budi Santoso         │
│ Graduation Year: 2024                       │
│                                             │
│ Advisor:         Dr. Eko Prasetyo, S.Kom   │
│ Examiners:       - Dr. Fitri Lestari       │
│                  - Dr. Gita Sari           │
└─────────────────────────────────────────────┘
```

**Section 2: Metadata**
```
┌─────────────────────────────────────────────┐
│ Thesis Metadata                             │
├─────────────────────────────────────────────┤
│ Department:      Teknik Informatika         │
│ Faculty:         Fakultas Teknik            │
│                                             │
│ Title (ID):      Implementasi Deep Learning │
│ Title (EN):      Implementation of Deep...  │
│                                             │
│ Abstract (ID):   Penelitian ini membahas... │
│ Abstract (EN):   This research discusses... │
│                                             │
│ Keywords (ID):   deep learning, CNN, ...    │
│ Keywords (EN):   deep learning, CNN, ...    │
│                                             │
│ Method:          Experimental               │
└─────────────────────────────────────────────┘
```

**Section 3: Files**
```
┌─────────────────────────────────────────────┐
│ Uploaded Files                              │
├─────────────────────────────────────────────┤
│ 1. fulltext.pdf (2.5 MB)                    │
│    Type: FULL_TEXT | Access: PUBLIC        │
│                                             │
│ 2. abstract.pdf (156 KB)                    │
│    Type: ABSTRACT | Access: PUBLIC         │
│                                             │
│ 3. appendix.pdf (890 KB)                    │
│    Type: ATTACHMENT | Access: EMBARGOED    │
│    Embargo until: 31/12/2025               │
└─────────────────────────────────────────────┘
```

#### Final Actions

**Checklist sebelum submit:**
```
☐ Semua informasi sudah benar
☐ File sudah lengkap dan terupload
☐ Metadata sudah sesuai dengan thesis
☐ Access level sudah tepat
☐ Embargo settings (jika ada) sudah benar
```

**Tombol Submit:**
```
[← Edit Step 1] [← Edit Step 2] [← Edit Step 3]

                [Save as DRAFT]  [SUBMIT FOR APPROVAL]
```

**Pilihan Submit:**

1. **Save as DRAFT**
   - Status: `DRAFT`
   - Tidak muncul di public search
   - Bisa diedit kapan saja
   - Cocok jika: masih perlu review internal

2. **Submit for APPROVAL**
   - Status: `DRAFT` (akan diubah admin menjadi APPROVED)
   - Masuk antrian review
   - Bisa diedit sebelum approved
   - Cocok jika: sudah siap publish

**After Submit (DRAFT):**
```
✅ Thesis saved successfully as DRAFT

Thesis ID: #THS-2024-001234
Status: DRAFT
Author: Ahmad Budi Santoso

Next Steps:
• Review the thesis details
• Approve to publish publicly
• Or edit if needed

[View Thesis] [Approve Now] [Back to List]
```

---

## Approve Thesis

### Cara Approve Thesis (Publish)

**URL:** `/admin/theses/:id`

**Steps:**
1. Buka detail thesis yang status DRAFT
2. Review semua informasi:
   - Metadata lengkap dan benar?
   - File sudah terupload?
   - Access level sudah tepat?
3. Klik tombol **[Approve & Publish]**
4. Konfirmasi: "Are you sure you want to publish this thesis?"
5. Klik **[Yes, Publish]**

**After Approval:**
- Status berubah: `DRAFT` → `APPROVED`
- Thesis muncul di public search
- Statistics tracking dimulai (views, downloads)
- Cache invalidated
- Flash message: "Thesis approved and published successfully"

---

## Edit Thesis

### Edit Thesis yang Sudah Ada

**URL:** `/admin/theses/:id/edit`

**Langkah:**
1. Dari daftar thesis, klik **[Edit]** pada thesis yang ingin diubah
2. Form edit sama dengan form create (4 steps)
3. Data existing sudah terisi otomatis
4. Ubah data yang perlu diubah
5. Klik **[Save Changes]**

**Perubahan yang Bisa Dilakukan:**
- ✅ Update metadata (title, abstract, keywords)
- ✅ Change department/faculty
- ✅ Update advisor/examiners
- ✅ Add/remove files
- ✅ Change access level
- ✅ Update embargo date

**Catatan:**
- Jika thesis sudah APPROVED, perubahan langsung apply
- Cache akan di-invalidate otomatis
- Statistics tetap preserved

---

## Delete Thesis

### Cara Hapus Thesis

**URL:** `/admin/theses/:id/delete` (POST)

**Langkah:**
1. Dari daftar thesis, klik **[Delete]** (icon 🗑)
2. Konfirmasi dialog muncul:
   ```
   ⚠️ Delete Thesis?

   Are you sure you want to delete this thesis?

   Title: [Thesis Title]
   Author: [Author Name]

   This action cannot be undone. All files and
   statistics will be permanently deleted.

   [Cancel]  [Yes, Delete]
   ```
3. Klik **[Yes, Delete]**

**Yang Terjadi:**
- Thesis dihapus dari database (soft delete atau hard delete)
- File di storage dihapus
- Statistics data dihapus
- Cache di-invalidate
- Flash message: "Thesis deleted successfully"

**⚠️ Warning:**
- Deletion bersifat permanen (jika hard delete)
- Backup database sebelum delete bulk
- Pertimbangkan soft delete untuk audit trail

---

## File Management

### Add File ke Thesis Existing

**URL:** `/admin/theses/:id/files/add`

**Langkah:**
1. Buka detail thesis
2. Scroll ke section **Files**
3. Klik **[+ Add File]**
4. Upload file baru
5. Set file type dan access level
6. Klik **[Save]**

**Validasi:**
- File type harus PDF
- Max size 50 MB
- Tidak boleh duplicate filename

### Edit File Settings

**URL:** `/admin/theses/:id/files/:fileId/edit`

**Yang bisa diubah:**
- File type (FULL_TEXT, ABSTRACT, dll)
- Access level (PUBLIC, EMBARGOED, RESTRICTED)
- Embargo date (jika EMBARGOED)

**Langkah:**
1. Klik icon **[Edit]** pada file
2. Modal edit muncul
3. Ubah settings yang diperlukan
4. Klik **[Save Changes]**

### Delete File

**URL:** `/admin/theses/:id/files/:fileId/delete` (POST)

**Langkah:**
1. Klik icon **[Delete]** pada file
2. Konfirmasi: "Delete this file?"
3. Klik **[Yes, Delete]**

**Catatan:**
- Tidak bisa delete jika hanya ada 1 file FULL_TEXT
- File di storage akan dihapus permanen
- Download statistics untuk file ini akan hilang

---

## Bulk Operations

### Bulk Approval

**Untuk approve banyak thesis sekaligus:**

1. Dari halaman **Admin > Theses**
2. Centang checkbox thesis yang ingin di-approve
3. Klik dropdown **[Bulk Actions]**
4. Pilih **"Approve Selected"**
5. Konfirmasi
6. Semua thesis terpilih akan di-approve

### Bulk Change Access Level

**Untuk ubah access level banyak files:**

1. Dari halaman **Admin > Theses**
2. Centang checkbox thesis
3. Klik **[Bulk Actions]** → **"Change Access Level"**
4. Pilih access level baru
5. Apply ke semua files thesis terpilih

---

## Troubleshooting

### Problem: Upload gagal - "File too large"

**Penyebab:**
- File size melebihi 50 MB

**Solusi:**
- Compress PDF menggunakan tools online
- Reduce image quality di PDF
- Atau hubungi admin untuk naikkan limit

### Problem: Upload gagal - "Invalid file type"

**Penyebab:**
- File bukan PDF
- PDF corrupt atau rusak

**Solusi:**
- Pastikan file adalah PDF valid
- Coba buka file di PDF reader
- Re-export PDF dari Word/LaTeX

### Problem: "Duplicate filename"

**Penyebab:**
- File dengan nama sama sudah ada

**Solusi:**
- Rename file sebelum upload
- Atau hapus file lama terlebih dahulu

### Problem: Thesis tidak muncul di search

**Penyebab:**
- Status masih DRAFT (belum di-approve)
- Cache belum clear

**Solusi:**
- Approve thesis terlebih dahulu
- Clear cache: `/admin/cache/clear`
- Tunggu beberapa menit

### Problem: Error saat approve

**Penyebab:**
- CSRF token expired
- Database connection issue

**Solusi:**
- Refresh page dan coba lagi
- Check database connection
- Check logs untuk detail error

---

## Best Practices

### Metadata Quality

1. **Title yang baik:**
   - Descriptive dan specific
   - Hindari singkatan yang tidak umum
   - Max 100 kata (ideal: 10-15 kata)

2. **Abstract yang baik:**
   - 150-300 kata
   - Jelaskan: background, method, result, conclusion
   - Self-contained (bisa dipahami tanpa baca thesis)

3. **Keywords yang baik:**
   - 3-7 keywords optimal
   - Gunakan istilah standar di bidang tersebut
   - Hindari kata yang terlalu umum ("research", "study")
   - Gunakan lowercase

### File Organization

1. **Naming Convention:**
   - `fulltext_<author-name>_<year>.pdf`
   - `abstract_<author-name>_<year>.pdf`
   - Gunakan underscore, bukan space

2. **File Quality:**
   - Resolusi image: 150-300 DPI
   - Font embedded di PDF
   - No password protection
   - Searchable PDF (OCR if needed)

### Access Control

1. **PUBLIC:**
   - Gunakan untuk thesis yang sudah selesai masa embargo
   - Tidak ada batasan akses

2. **EMBARGOED:**
   - Untuk thesis yang masih dalam masa tunggu
   - Set tanggal embargo yang tepat
   - Sistem akan auto-release saat tanggal tiba

3. **RESTRICTED:**
   - Untuk thesis dengan data sensitif
   - Hanya admin yang bisa download
   - Perlu approval untuk public access

---

## Related Documentation

- [Manage Lecturers](./lecturer-management.md)
- [Manage Departments](./department-management.md)
- [Embargo Management](./embargo-management.md)
- [Thesis Search & Browse](./public-thesis-search.md)
- [Statistics Dashboard](./statistics-dashboard.md)

---

**Last Updated:** November 2025
**Applies to Version:** 1.0+
