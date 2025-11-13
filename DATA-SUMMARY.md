# 📊 Data Summary - Thesis Repository Seed

Summary lengkap dari data dummy yang di-generate oleh seed script.

---

## 🎯 Overview

**Total Data Generated:**
- 👥 **Users:** 2 (1 Super Admin, 1 Admin)
- 🏛️ **Faculty:** 1
- 📚 **Departments:** 2
- 👨‍🏫 **Lecturers:** ~52 unique lecturers
- 📄 **Theses:** 110 theses
- 📁 **Thesis Files:** 770 files (7 files per thesis)
- 🔑 **Keywords:** ~330-660 total keywords (3-6 per thesis)
- 🔒 **Embargo Settings:** Random distribution (60% public, 30% embargoed, 10% restricted)

---

## 📄 THESES BREAKDOWN

### Total: **110 Theses**

---

### 📅 **Breakdown per Tahun (2014-2024)**

| Tahun | Jumlah Theses | Status |
|-------|---------------|--------|
| 2014  | 10            | APPROVED |
| 2015  | 10            | APPROVED |
| 2016  | 10            | APPROVED |
| 2017  | 10            | APPROVED |
| 2018  | 10            | APPROVED |
| 2019  | 10            | APPROVED |
| 2020  | 10            | APPROVED |
| 2021  | 10            | APPROVED |
| 2022  | 10            | APPROVED |
| 2023  | 10            | APPROVED |
| 2024  | 10            | APPROVED |
| **TOTAL** | **110** | **All APPROVED** |

**Karakteristik:**
- ✅ Distribusi merata: 10 theses per year
- ✅ Semua status: APPROVED
- ✅ Semua sudah published (publishedAt: March of graduation year)
- ✅ Semua sudah di-review

---

### 🔬 **Breakdown per Research Method**

| Method | Target per Year | Total (11 years) | Percentage |
|--------|-----------------|------------------|------------|
| **QUALITATIVE** | ~7 | ~77 | ~70% |
| **QUANTITATIVE** | ~2 | ~22 | ~20% |
| **MIX_METHOD** | ~1 | ~11 | ~10% |
| **TOTAL** | **10** | **110** | **100%** |

**Distribution Strategy per Year:**
```
Per Year (10 theses):
├─ Qualitative: 7 theses
│  ├─ Public Relations: 3 theses
│  └─ Jurnalistik: 4 theses
├─ Quantitative: 2 theses
│  ├─ Public Relations: 1 thesis
│  └─ Jurnalistik: 1 thesis
└─ Mix-Method: 1 thesis
   └─ Random concentration
```

**Karakteristik:**
- ✅ Realistic academic distribution (Qualitative dominan di Ilmu Komunikasi)
- ✅ Balanced spread across years
- ✅ Data extracted dari CSV asli

---

### 🏫 **Breakdown per Department**

| Department | Code | Target per Year | Total (11 years) | Percentage |
|------------|------|-----------------|------------------|------------|
| **Ilmu Komunikasi (Public Relations)** | PR | ~5 | ~55 | ~50% |
| **Ilmu Komunikasi (Jurnalistik)** | JRN | ~5 | ~55 | ~50% |
| **TOTAL** | - | **10** | **110** | **100%** |

**Distribution Details:**

**Public Relations (~55 theses):**
- Qualitative: ~33 theses (3 per year × 11)
- Quantitative: ~11 theses (1 per year × 11)
- Mix-Method: ~5-6 theses (random distribution)

**Jurnalistik (~55 theses):**
- Qualitative: ~44 theses (4 per year × 11)
- Quantitative: ~11 theses (1 per year × 11)
- Mix-Method: ~5-6 theses (random distribution)

**Karakteristik:**
- ✅ Balanced 50/50 split
- ✅ Each department has mix of all research methods
- ✅ Realistic concentration mapping from CSV data

---

## 👨‍🏫 LECTURERS BREAKDOWN

### Total: **~52 Unique Lecturers**

**Source:** Extracted dari data CSV asli (kolom Pembimbing Utama dan Pembimbing Kedua)

**Karakteristik:**
- ✅ **No Duplicates:** Nama di-normalize ke Title Case (case-insensitive check)
- ✅ **Format Citation:** "Last, First" (untuk sitasi akademik)
- ✅ **Format Display:** "First Last" (untuk tampilan UI)
- ✅ **Department Link:** `departmentId = null` (tidak dikaitkan dengan jurusan)
- ✅ **Status:** Semua active (`isActive: true`)
- ✅ **Special Handling:** Prefixes like "bin", "binti", "van", "de", "al" tetap lowercase

**Name Normalization Examples:**
```
Input CSV:
  "HERI HENDRAWAN"
  "Heri Hendrawan"
  "heri hendrawan"

Result: 1 Lecturer → "Heri Hendrawan"
```

**Role Distribution:**
- **Advisor 1 (Pembimbing Utama):** 110 assignments (1 per thesis)
- **Advisor 2 (Pembimbing Kedua):** ~80-90 assignments (not all theses have 2nd advisor)

**Estimated Thesis per Lecturer:**
- Average: ~2-3 theses per lecturer
- Range: 1-8 theses per lecturer (some lecturers more active)

---

## 🔑 KEYWORDS BREAKDOWN

### Total Keywords (Estimated)

**Per Thesis:**
- Keywords (Indonesian): 3-6 keywords
- Keywords (English): 3-6 keywords (translated)

**Total:**
- **Total Keywords:** 330-660 keywords (110 theses × 3-6 keywords)
- **Unique Keywords (ID):** ~50-80 unique keywords (many overlap)
- **Unique Keywords (EN):** ~50-80 unique keywords

**Generation Method:**
- ✅ **NLP-based extraction** dari judul thesis
- ✅ **Stop words filtering** (Indonesian + English common words)
- ✅ **Bilingual:** ID ≠ EN (translated using dictionary)
- ✅ **Min 3, Max 6 keywords per thesis**

**Common Keywords (Estimated Top 20):**
```
Indonesian:
1. framing
2. media
3. berita
4. komunikasi
5. sosial
6. online
7. politik
8. publik
9. kampanye
10. pemberitaan
11. citra
12. strategi
13. film
14. instagram
15. dakwah
16. tradisi
17. youtube
18. pemilu
19. televisi
20. digital

English (Translated):
1. framing
2. media
3. news
4. communication
5. social
6. online
7. politics
8. public
9. campaign
10. reporting
11. image
12. strategy
13. film
14. instagram
15. preaching
16. tradition
17. youtube
18. election
19. television
20. digital
```

**Translation Dictionary:**
- 120+ mapped Indonesian → English terms
- Communication & Media domain-specific
- Examples: `berita → news`, `pemberitaan → reporting`, `citra → image`

---

## 📁 THESIS FILES BREAKDOWN

### Total: **770 Files** (110 theses × 7 files)

**File Structure per Thesis:**
```
Thesis ID: xxx
├─ 1. COVER - Cover & Approval Pages (~0.5-2.5 MB)
├─ 2. CHAPTER_1 - Chapter 1: Introduction (~0.5-2.5 MB)
├─ 3. CHAPTER_2 - Chapter 2: Literature Review (~0.5-2.5 MB)
├─ 4. CHAPTER_3 - Chapter 3: Methodology (~0.5-2.5 MB)
├─ 5. CHAPTER_4 - Chapter 4: Results (~0.5-2.5 MB)
├─ 6. CHAPTER_5 - Chapter 5: Conclusion (~0.5-2.5 MB)
└─ 7. BIBLIOGRAPHY - Bibliography (~0.5-2.5 MB)
```

**Total File Size (Estimated):**
- Per File: 0.5-2.5 MB (random)
- Per Thesis: 3.5-17.5 MB (7 files)
- **Total: ~550 MB - 1.9 GB** (770 files)

**File Metadata:**
- ✅ Filename: `thesis_{NPM}_{year}_{chapter}.pdf`
- ✅ Original Filename: `{StudentName}_{year}_{chapter}.pdf`
- ✅ File Path: `/storage/theses/{year}/{npm}/{chapter}.pdf`
- ✅ MIME Type: `application/pdf`
- ✅ Sequence Order: 1-7

---

## 🔒 EMBARGO BREAKDOWN

### Distribution (Random per Thesis)

All 7 files from the same thesis share the same embargo settings.

| Access Level | Percentage | Theses | Files | Description |
|--------------|------------|--------|-------|-------------|
| **PUBLIC** | 60% | ~66 | ~462 | Akses terbuka, no restrictions |
| **EMBARGOED** | 30% | ~33 | ~231 | Embargo 6-24 months with reason |
| **RESTRICTED** | 10% | ~11 | ~77 | Limited access, institution policy |
| **TOTAL** | 100% | **110** | **770** | - |

---

### PUBLIC (60% - ~66 theses - ~462 files)

**Characteristics:**
- ✅ Open access untuk semua users
- ✅ Dapat di-download langsung
- ✅ Tidak ada batasan akses
- ✅ `embargoUntil = null`
- ✅ `embargoReason = null`

**Use Case:**
- Thesis yang sudah lama published
- Tidak ada data sensitif
- Author setuju untuk open access

---

### EMBARGOED (30% - ~33 theses - ~231 files)

**Characteristics:**
- ⏳ Akses dibatasi hingga tanggal tertentu
- ⏳ Embargo duration: **Random 6-24 months** dari sekarang
- ⏳ Setelah expired, otomatis jadi PUBLIC
- ⏳ Ada alasan embargo yang jelas

**Embargo Reasons (Random per thesis):**
1. "Permintaan penulis untuk perlindungan data sensitif"
2. "Mengandung data penelitian yang akan dipublikasikan di jurnal"
3. "Berisi informasi yang belum dipatenkan"
4. "Perlindungan privasi responden penelitian"
5. "Menunggu publikasi hasil penelitian di konferensi internasional"
6. "Data penelitian masih dalam tahap analisis lanjutan"

**Example Embargo Dates:**
```
Seed date: 2025-01-13

Possible embargo dates:
- 2025-07-13 (6 months)
- 2025-10-13 (9 months)
- 2026-01-13 (12 months)
- 2026-07-13 (18 months)
- 2027-01-13 (24 months)
```

**Use Case:**
- Journal publication pending
- Patent application in progress
- Sensitive research data
- Participant privacy concerns

---

### RESTRICTED (10% - ~11 theses - ~77 files)

**Characteristics:**
- 🔒 Akses terbatas permanen
- 🔒 Requires special permission
- 🔒 Tidak ada tanggal expired
- 🔒 `embargoUntil = null`
- 🔒 `embargoReason = "Akses terbatas berdasarkan kebijakan institusi"`

**Use Case:**
- Highly sensitive research
- Confidential industry partnerships
- Security/privacy concerns
- Institution policy restrictions

**Who Can Access:**
- Super Admin (override permission)
- Admin (with approval)
- Specific authorized users only

---

## 📊 ADDITIONAL STATISTICS

### Users

| Role | Username | Count | Access Level |
|------|----------|-------|--------------|
| SUPER_ADMIN | superadmin | 1 | Full access to all features |
| ADMIN | admin | 1 | Thesis management, no system settings |

**Default Password:** `password` (⚠️ Must change after first login!)

---

### Abstract & Keywords

**Abstracts:**
- **Per Thesis:** 2 abstracts (Indonesian + English)
- **Format:** 3 paragraphs of Lorem Ipsum
- **Total:** 220 abstracts (110 × 2)
- **Bilingual:** ID ≠ EN (independently generated)

**Keywords:**
- **Per Thesis:** 2 sets (Indonesian + English)
- **Count:** 3-6 keywords per set
- **Total Sets:** 220 keyword sets (110 × 2)
- **Bilingual:** ID ≠ EN (translated via dictionary)

---

### Dates

**Thesis Timeline per Year (Example for 2024):**
```
January 2024: submittedAt
February 2024: reviewedAt
March 2024: publishedAt
Random month: defenseDate (random day in 2024)
```

**Embargo Timeline (for EMBARGOED theses):**
```
Seed Date: 2025-01-13
Embargo Until: 2025-07-13 to 2027-01-13 (6-24 months)
After Embargo: Automatically becomes PUBLIC
```

---

## 🎲 RANDOMIZATION

**What's Randomized:**
1. ✅ **Embargo Settings:** Random 60/30/10 distribution
2. ✅ **Embargo Duration:** Random 6-24 months for EMBARGOED
3. ✅ **Embargo Reason:** Random from 6 possible reasons
4. ✅ **Defense Date:** Random month & day within graduation year
5. ✅ **File Size:** Random 0.5-2.5 MB per file
6. ✅ **Abstract:** Random selection from lorem ipsum pool
7. ✅ **Keywords:** Extracted from title (deterministic per title)
8. ✅ **Thesis Selection:** Random 10 per year from CSV pool

**What's Deterministic:**
1. ✅ **Total Count:** Always 110 theses (10 per year)
2. ✅ **Years:** Always 2014-2024 (11 years)
3. ✅ **Method Distribution:** ~7 qual, ~2 quant, ~1 mix per year
4. ✅ **Department Split:** ~5 PR, ~5 Journalism per year
5. ✅ **Files per Thesis:** Always 7 files
6. ✅ **Status:** Always APPROVED
7. ✅ **Users:** Always 2 (superadmin, admin)

---

## 📈 DATA QUALITY

**Realism:**
- ✅ **Real Titles:** From actual thesis data CSV (743 theses)
- ✅ **Real Lecturers:** From actual advisor data (~52 unique)
- ✅ **Real Students:** Names and NPM from CSV
- ✅ **Real Methods:** Qualitative/Quantitative/Mix-method distribution
- ✅ **Real Concentrations:** Public Relations & Jurnalistik

**Generated Data:**
- ⚙️ **Keywords:** NLP-extracted from real titles
- ⚙️ **Abstracts:** Lorem ipsum (dummy text)
- ⚙️ **Embargo:** Random realistic settings
- ⚙️ **File Metadata:** Realistic paths and sizes
- ⚙️ **Dates:** Realistic academic timeline

**Consistency:**
- ✅ **No Duplicate Lecturers:** Case-insensitive normalization
- ✅ **Proper Relationships:** All foreign keys valid
- ✅ **Bilingual Data:** ID ≠ EN for keywords & abstracts
- ✅ **Sequential Order:** Files ordered 1-7
- ✅ **Valid Enums:** All enum values match schema

---

## 🔍 SEARCH & FILTER SCENARIOS

**Common Queries:**

### By Year:
```sql
-- Theses from 2020
SELECT * FROM theses WHERE graduationYear = 2020;
-- Result: 10 theses
```

### By Method:
```sql
-- Qualitative theses
SELECT * FROM theses WHERE researchMethod = 'QUALITATIVE';
-- Result: ~77 theses
```

### By Department:
```sql
-- Public Relations theses
SELECT * FROM theses
JOIN departments ON theses.departmentId = departments.id
WHERE departments.code = 'PR';
-- Result: ~55 theses
```

### By Embargo:
```sql
-- Public access files
SELECT * FROM thesis_files WHERE accessLevel = 'PUBLIC';
-- Result: ~462 files
```

### By Lecturer:
```sql
-- Theses advised by specific lecturer
SELECT * FROM theses WHERE advisor1Id = 'xxx' OR advisor2Id = 'xxx';
-- Result: 2-8 theses per lecturer (average)
```

### By Keyword:
```sql
-- Theses about "framing"
SELECT * FROM theses WHERE keywords LIKE '%framing%';
-- Result: ~15-25 theses (estimated)
```

---

## 💾 DATABASE SIZE (Estimated)

| Table | Rows | Size (MB) | Notes |
|-------|------|-----------|-------|
| users | 2 | <1 | Super admin + admin |
| faculties | 1 | <1 | FKI |
| departments | 2 | <1 | PR + Journalism |
| lecturers | ~52 | <1 | No duplicates |
| theses | 110 | ~1 | Full metadata |
| thesis_files | 770 | ~2 | File metadata only |
| statistics_logs | 0 | 0 | Empty after seed |
| **TOTAL** | **~937** | **~5 MB** | Metadata only |

**Note:** File sizes di thesis_files adalah metadata saja. File PDF fisik tidak dibuat (dummy paths).

---

## 🎯 USE CASES

**Testing Scenarios:**

1. ✅ **Statistics Dashboard:**
   - Filter by year: 10 results per year
   - Filter by method: ~70% qualitative
   - Filter by department: 50/50 split

2. ✅ **Embargo Management:**
   - View embargoed theses: ~33 theses
   - Check embargo expiry dates
   - Test access restrictions

3. ✅ **Search & Discovery:**
   - Keyword search: realistic results
   - Lecturer search: 2-8 theses per lecturer
   - Year range: consistent data

4. ✅ **User Permissions:**
   - Public user: Can only access PUBLIC files (~462)
   - Admin: Can manage all theses
   - Super Admin: Full system access

5. ✅ **Analytics:**
   - Thesis trends by year (consistent 10/year)
   - Method distribution (realistic split)
   - Department comparison (balanced)

---

## 📌 SUMMARY CHECKLIST

After seed completes, verify:

- ✅ **Users:** 2 (superadmin, admin) - Can login
- ✅ **Faculty:** 1 (FKI) - Displayed in UI
- ✅ **Departments:** 2 (PR, JRN) - Used in filters
- ✅ **Lecturers:** ~52 - No duplicates
- ✅ **Theses:** 110 - All APPROVED & published
- ✅ **Files:** 770 (7 per thesis) - Correct sequence
- ✅ **Embargo:** ~60/30/10 split - Dates in future
- ✅ **Keywords:** 3-6 per thesis - Bilingual
- ✅ **Abstracts:** 3 paragraphs - Bilingual
- ✅ **Relationships:** All foreign keys valid - No orphans

---

**Generated:** This summary describes data created by `seed-dummy.js`
**Last Updated:** 2025-01-13
**Version:** 1.0
