# Panduan Search & Browse Thesis (Public)

## Deskripsi
Panduan untuk pengguna publik dalam mencari dan menelusuri thesis di repository.

---

## Akses Homepage

**URL:** `http://your-domain.com/`

**Homepage Features:**
```
┌─────────────────────────────────────────────────┐
│  REPOSITORY SKRIPSI PASCASARJANA               │
│  Universitas Garut                              │
│                                                 │
│  ┌───────────────────────────────────────┐     │
│  │  🔍 Search theses, authors, keywords  │     │
│  │                                       │     │
│  └───────────────────────────────────────┘     │
│         [Search]  [Advanced Search]             │
│                                                 │
│  ═══════════════════════════════════════════   │
│                                                 │
│  📊 Statistics                                  │
│  • 1,234 Theses Published                       │
│  • 5 Faculties                                  │
│  • 25 Departments                               │
│                                                 │
│  📚 Recent Theses                               │
│  [...list of recent theses...]                 │
│                                                 │
│  ⭐ Popular Theses                              │
│  [...list of popular theses...]                │
│                                                 │
└─────────────────────────────────────────────────┘
```

---

## Quick Search

### Basic Search

**Search Bar di Homepage:**
```
┌─────────────────────────────────────────────┐
│ 🔍 Search theses, authors, keywords...      │
│                                             │
└─────────────────────────────────────────────┘
     [Search]
```

**Cara Menggunakan:**
1. Ketik keyword di search box
2. Klik **[Search]** atau tekan Enter
3. Hasil search akan tampil

**Search Scope:**
- Judul thesis (Indonesia & English)
- Abstrak (Indonesia & English)
- Kata kunci (Indonesia & English)
- Nama penulis
- Nama dosen pembimbing

**Examples:**
```
✅ "machine learning"
✅ "Ahmad Budi"
✅ "deep learning CNN"
✅ "Dr. Eko Prasetyo"
```

---

## Advanced Search

### Menggunakan Advanced Search

**URL:** `/search/advanced`

**Cara Akses:**
- Klik **[Advanced Search]** di homepage
- Atau dari search results, klik **[Refine Search]**

**Advanced Search Form:**

```
┌─────────────────────────────────────────────────┐
│  Advanced Search                                │
├─────────────────────────────────────────────────┤
│                                                 │
│  Keywords:                                      │
│  ┌─────────────────────────────────────────┐   │
│  │ machine learning                        │   │
│  └─────────────────────────────────────────┘   │
│                                                 │
│  Search in:                                     │
│  ☑ Title                                        │
│  ☑ Abstract                                     │
│  ☑ Keywords                                     │
│  ☐ Author Name                                  │
│                                                 │
│  Faculty:                                       │
│  ┌─────────────────────────────────────────┐   │
│  │ [All Faculties ▼]                       │   │
│  └─────────────────────────────────────────┘   │
│                                                 │
│  Department:                                    │
│  ┌─────────────────────────────────────────┐   │
│  │ [All Departments ▼]                     │   │
│  └─────────────────────────────────────────┘   │
│                                                 │
│  Year Range:                                    │
│  From: [2020 ▼]  To: [2024 ▼]                 │
│                                                 │
│  Research Method:                               │
│  ┌─────────────────────────────────────────┐   │
│  │ [All Methods ▼]                         │   │
│  └─────────────────────────────────────────┘   │
│                                                 │
│        [Clear Filters]  [Search]                │
│                                                 │
└─────────────────────────────────────────────────┘
```

**Filter Options:**

**1. Search Fields:**
- Title only
- Abstract only
- Keywords only
- Author name
- All fields (default)

**2. Faculty Filter:**
- All faculties (default)
- Atau pilih faculty spesifik

**3. Department Filter:**
- All departments (default)
- Filtered by selected faculty
- Atau pilih department spesifik

**4. Year Range:**
- From year: Earliest year
- To year: Latest year
- Default: All years

**5. Research Method:**
- All methods (default)
- Experimental
- Qualitative
- Quantitative
- Mixed Method
- Secondary Research
- Other

**Search Tips:**
- Gunakan quotes untuk exact phrase: `"deep learning"`
- Kombinasi keywords: `machine learning classification`
- Lebih spesifik = hasil lebih relevan

---

## Search Results

### Results Page

**URL:** `/search?q=machine+learning`

**Results Display:**

```
┌─────────────────────────────────────────────────┐
│  Search Results                                 │
├─────────────────────────────────────────────────┤
│                                                 │
│  Showing 25 results for "machine learning"      │
│                                                 │
│  ┌──────────────────────────────────────────┐  │
│  │  Active Filters:                         │  │
│  │  • Faculty: Fakultas Teknik     [×]      │  │
│  │  • Year: 2020-2024              [×]      │  │
│  │  [Clear All]                              │  │
│  └──────────────────────────────────────────┘  │
│                                                 │
│  Sort by: [Relevance ▼] [Most Viewed ▼]       │
│                                                 │
│  ───────────────────────────────────────────   │
│                                                 │
│  1. Implementasi Deep Learning untuk...         │
│     Ahmad Budi Santoso • 2024                   │
│     Teknik Informatika • Experimental           │
│     Keywords: machine learning, deep learning   │
│     Views: 152 | Downloads: 45                  │
│     [View Details]                              │
│                                                 │
│  ───────────────────────────────────────────   │
│                                                 │
│  2. Analisis Sentimen Menggunakan Machine...   │
│     Citra Dewi Lestari • 2023                   │
│     Teknik Informatika • Quantitative           │
│     Keywords: machine learning, sentiment       │
│     Views: 98 | Downloads: 32                   │
│     [View Details]                              │
│                                                 │
│  ───────────────────────────────────────────   │
│  [... more results ...]                         │
│                                                 │
│  ┌─ Pagination ─────────────────────────────┐  │
│  │  [← Previous] [1] [2] [3] ... [10] [Next→] │  │
│  └──────────────────────────────────────────┘  │
│                                                 │
└─────────────────────────────────────────────────┘
```

**Sort Options:**
- **Relevance** - Berdasarkan relevance score
- **Newest** - Thesis terbaru
- **Oldest** - Thesis terlama
- **Most Viewed** - Paling banyak dilihat
- **Most Downloaded** - Paling banyak didownload

**Results Per Page:**
- Default: 10 items
- Pagination di bagian bawah
- Show total results count

---

## Browse Features

### Browse by Faculty

**URL:** `/browse/faculty`

```
┌─────────────────────────────────────────────────┐
│  Browse by Faculty                              │
├─────────────────────────────────────────────────┤
│                                                 │
│  ┌──────────────────────────────────────────┐  │
│  │  Fakultas Teknik              [345]      │  │
│  │  • Teknik Informatika         [156]     │  │
│  │  • Teknik Sipil               [102]     │  │
│  │  • Teknik Elektro             [87]      │  │
│  └──────────────────────────────────────────┘  │
│                                                 │
│  ┌──────────────────────────────────────────┐  │
│  │  Fakultas Ekonomi             [234]      │  │
│  │  • Manajemen                  [145]     │  │
│  │  • Akuntansi                  [89]      │  │
│  └──────────────────────────────────────────┘  │
│                                                 │
│  [... more faculties ...]                      │
│                                                 │
└─────────────────────────────────────────────────┘
```

**Cara Menggunakan:**
1. Klik faculty untuk lihat semua thesis di faculty tersebut
2. Atau klik department untuk filter lebih spesifik
3. Angka di sebelah kanan = jumlah thesis

### Browse by Department

**URL:** `/browse/department/:departmentId`

**Results:**
- List semua thesis di department tersebut
- Dapat disort (newest, popular, dll)
- Pagination

### Browse by Year

**URL:** `/browse/year`

```
┌─────────────────────────────────────────────────┐
│  Browse by Year                                 │
├─────────────────────────────────────────────────┤
│                                                 │
│  2024  [89 theses]   ████████░░  │
│  2023  [145 theses]  ██████████████  │
│  2022  [132 theses]  █████████████  │
│  2021  [98 theses]   ██████████░░  │
│  2020  [76 theses]   ████████░░░  │
│  ...                                            │
│                                                 │
└─────────────────────────────────────────────────┘
```

**Cara Menggunakan:**
- Klik year untuk lihat semua thesis di tahun tersebut
- Bar chart menunjukkan proporsi
- Sorted dari newest ke oldest

---

## Thesis Detail Page

### View Thesis Details

**URL:** `/thesis/:id`

**Detail Page Layout:**

```
┌─────────────────────────────────────────────────┐
│  Thesis Detail                                  │
├─────────────────────────────────────────────────┤
│                                                 │
│  Implementasi Deep Learning untuk Klasifikasi  │
│  Citra Medis                                    │
│                                                 │
│  Ahmad Budi Santoso                             │
│  Teknik Informatika • Fakultas Teknik          │
│  Graduated: 2024                                │
│                                                 │
│  ┌─────────────────────┐                       │
│  │ 🔬 EXPERIMENTAL     │                       │
│  └─────────────────────┘                       │
│                                                 │
│  👁 Views: 152  |  ⬇ Downloads: 45             │
│                                                 │
│  ════════════════════════════════════════════  │
│                                                 │
│  📄 Abstract                                    │
│  ─────────                                      │
│  Penelitian ini membahas implementasi deep     │
│  learning untuk klasifikasi citra medis...     │
│  [Read more]                                    │
│                                                 │
│  🔑 Keywords                                    │
│  ─────────                                      │
│  [deep learning] [CNN] [medical imaging]       │
│                                                 │
│  👥 Committee                                   │
│  ─────────                                      │
│  Advisor:   Dr. Eko Prasetyo, S.Kom, M.Sc     │
│  Examiners: • Dr. Fitri Lestari, S.Si, M.T    │
│             • Dr. Gita Sari, S.Kom, Ph.D      │
│                                                 │
│  📁 Available Files                             │
│  ─────────                                      │
│  ┌──────────────────────────────────────────┐  │
│  │ 📄 Full Text PDF          [View] [Download]│ │
│  │    Size: 2.5 MB                          │  │
│  │    Access: PUBLIC                        │  │
│  └──────────────────────────────────────────┘  │
│                                                 │
│  ┌──────────────────────────────────────────┐  │
│  │ 📄 Abstract PDF           [View] [Download]│ │
│  │    Size: 156 KB                          │  │
│  │    Access: PUBLIC                        │  │
│  └──────────────────────────────────────────┘  │
│                                                 │
│  📚 How to Cite (APA 7th)                       │
│  ─────────                                      │
│  Santoso, A. B. (2024). Implementasi deep      │
│  learning untuk klasifikasi citra medis        │
│  [Undergraduate thesis, Universitas Garut].    │
│  Repository Skripsi Pascasarjana.              │
│                                                 │
│  [Copy Citation] [Export to BibTeX]               │
│                                                 │
└─────────────────────────────────────────────────┘
```

**Sections:**

1. **Title & Author Info**
   - Title (Indonesian/English)
   - Author name
   - Department & Faculty
   - Graduation year
   - Research method badge

2. **Statistics**
   - View count
   - Download count
   - Last accessed date

3. **Abstract**
   - Full abstract
   - Language toggle (ID/EN)
   - Expandable if too long

4. **Keywords**
   - Clickable tags
   - Click keyword → search theses with same keyword

5. **Committee**
   - Advisor name (clickable)
   - Examiners list (clickable)
   - Click name → search their other works

6. **Available Files**
   - List all files
   - File type, size, access level
   - View button (PDF preview)
   - Download button

7. **Citation**
   - APA 7th format
   - Copy to clipboard
   - Export to BibTeX (Mendeley, Zotero)

---

## File Preview & Download

### PDF Preview

**Click [View] button:**

**Preview Modal:**
```
┌─────────────────────────────────────────────────┐
│  PDF Preview - fulltext.pdf            [×]      │
├─────────────────────────────────────────────────┤
│                                                 │
│  ┌───────────────────────────────────────────┐ │
│  │                                           │ │
│  │         [PDF Content Rendered]            │ │
│  │                                           │ │
│  │         Page 1 of 120                     │ │
│  │                                           │ │
│  └───────────────────────────────────────────┘ │
│                                                 │
│  [← Prev] [1/120] [Next →] [Zoom ▼] [Download] │
│                                                 │
└─────────────────────────────────────────────────┘
```

**Features:**
- Navigate pages (prev/next)
- Zoom in/out
- Jump to specific page
- Download from preview
- Close modal (X atau Esc key)

### Download File

**Click [Download] button:**

**Access Level Check:**

**1. If PUBLIC:**
```
✅ Download started

Your download will begin shortly.
File: fulltext.pdf
Size: 2.5 MB
```

**2. If EMBARGOED:**
```
🔒 File Embargoed

This file is currently under embargo until:
31 December 2025

To request early access, please contact:
repository@uniga.ac.id

[OK]
```

**3. If RESTRICTED:**
```
🔒 Restricted Access

This file is restricted and only available to
authorized users.

To request access, please contact:
repository@uniga.ac.id

[OK]
```

**Download Process:**
- Browser download starts
- Download counter increments
- Statistics logged (anonymized IP)
- Rate limiting applied (max 50 downloads per 15 min)

---

## Export Citation

### Export to BibTeX Format

**Click [Export to BibTeX]:**

**Download `citation.ris`:**
```
TY  - THES
AU  - Santoso, Ahmad Budi
TI  - Implementasi Deep Learning untuk Klasifikasi Citra Medis
Y1  - 2024
KW  - deep learning
KW  - CNN
KW  - medical imaging
AB  - Penelitian ini membahas implementasi deep learning...
PB  - Universitas Garut
UR  - http://repository.uniga.ac.id/thesis/12345
ER  -
```

**Compatible dengan:**
- Mendeley
- Zotero
- EndNote
- RefWorks
- Semua citation managers yang support BibTeX format

**Cara Import ke Mendeley:**
1. Buka Mendeley
2. File → Import → citation.ris
3. Citation akan otomatis terparse

---

## Mobile Responsive

### Mobile View

**Optimized untuk mobile devices:**

```
┌─────────────────┐
│  ☰  UNIGA REPO  │
├─────────────────┤
│                 │
│  🔍 Search...   │
│                 │
│  ─────────────  │
│                 │
│  📊 Stats       │
│  • 1,234 Theses │
│  • 5 Faculties  │
│                 │
│  ─────────────  │
│                 │
│  📚 Recent      │
│  [Thesis 1]     │
│  [Thesis 2]     │
│                 │
└─────────────────┘
```

**Mobile Features:**
- Hamburger menu
- Touch-optimized buttons
- Swipe gestures for navigation
- Responsive tables
- Mobile-friendly PDF viewer

---

## Troubleshooting

### Problem: No search results

**Penyebab:**
- Keyword terlalu spesifik
- Typo di keyword
- Thesis dengan keyword tersebut tidak ada

**Solusi:**
- Try different keywords
- Use broader terms
- Check spelling
- Try advanced search with filters

### Problem: Download tidak bisa

**Penyebab:**
- File embargoed
- File restricted
- Rate limit exceeded
- File corrupt/missing

**Solusi:**
- Check access level
- Wait for embargo to expire
- Request access via email
- Report broken link to admin

### Problem: PDF preview tidak muncul

**Penyebab:**
- Browser tidak support PDF.js
- PDF corrupt
- File size terlalu besar

**Solusi:**
- Update browser
- Try different browser (Chrome, Firefox)
- Download file instead of preview
- Report issue to admin

---

## Related Documentation

- [Thesis Upload Guide (Admin)](./thesis-upload.md)
- [Embargo Management](./embargo-management.md)
- [Statistics Dashboard](./statistics-dashboard.md)

---

**Last Updated:** November 2025
**Applies to Version:** 1.0+
