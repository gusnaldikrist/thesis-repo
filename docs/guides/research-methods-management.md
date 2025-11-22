# Research Methods Management

**Panduan Mengelola Research Methods**

Research Methods adalah kategori metodologi penelitian yang digunakan dalam thesis/skripsi. Fitur ini memungkinkan admin untuk menambah, mengedit, dan menghapus metode penelitian secara dinamis tanpa perlu mengubah kode aplikasi.

---

## Daftar Isi

1. [Overview](#overview)
2. [Accessing Research Methods](#accessing-research-methods)
3. [View All Research Methods](#view-all-research-methods)
4. [Add New Research Method](#add-new-research-method)
5. [Edit Research Method](#edit-research-method)
6. [Delete Research Method](#delete-research-method)
7. [Sort Order & Default Methods](#sort-order--default-methods)
8. [Integration with Thesis Submission](#integration-with-thesis-submission)
9. [Statistics Integration](#statistics-integration)
10. [Best Practices](#best-practices)

---

## Overview

### What are Research Methods?

Research methods adalah pendekatan atau metodologi yang digunakan dalam melakukan penelitian thesis/skripsi, seperti:

- **Experimental** - Penelitian eksperimen
- **Survey** - Penelitian survei
- **Case Study** - Studi kasus
- **Action Research** - Penelitian tindakan
- **Literature Review** - Tinjauan pustaka
- **Mixed Methods** - Metode campuran
- Dan lain-lain

### Why Dynamic Management?

Sebelumnya, research methods **hardcoded** dalam kode aplikasi. Dengan fitur ini:

✅ **Fleksibel** - Admin bisa menambah metode baru tanpa coding
✅ **Customizable** - Sesuaikan dengan kebutuhan institusi
✅ **Multilingual** - Mendukung nama Indonesia dan English
✅ **Sortable** - Atur urutan tampilan
✅ **Statistics-ready** - Otomatis terintegrasi dengan statistik

---

## Accessing Research Methods

### Navigation

1. Login sebagai **SUPER_ADMIN** atau **ADMIN**
2. Dari admin dashboard, klik **"Research Methods"** di sidebar
3. Atau akses langsung: `/admin/research-methods`

### Permissions

| Role | View | Add | Edit | Delete |
|------|------|-----|------|--------|
| **SUPER_ADMIN** | ✅ | ✅ | ✅ | ✅ |
| **ADMIN** | ✅ | ✅ | ✅ | ✅ |
| **USER** | ❌ | ❌ | ❌ | ❌ |

---

## View All Research Methods

### Research Methods List Page

**URL:** `/admin/research-methods`

**Features:**
- ✅ View all research methods
- ✅ See method code, names (ID/EN)
- ✅ Check default status
- ✅ View sort order
- ✅ Quick actions (Edit, Delete)

### List Columns

| Column | Description |
|--------|-------------|
| **Code** | Unique identifier (e.g., `EXPERIMENTAL`, `SURVEY`) |
| **Name (ID)** | Indonesian name (e.g., "Eksperimen") |
| **Name (EN)** | English name (e.g., "Experimental") |
| **Default** | Badge if this is a default method |
| **Sort Order** | Display order in dropdowns |
| **Actions** | Edit and Delete buttons |

### Sorting

Methods are sorted by:
1. **Default status** (default methods first)
2. **Sort order** (ascending)
3. **Code** (alphabetical)

---

## Add New Research Method

### Step 1: Click "Add Research Method"

Klik tombol **"Add Research Method"** di kanan atas halaman.

### Step 2: Fill the Form

**Required Fields:**

1. **Code** (Required)
   - Unique identifier
   - Uppercase with underscores
   - Example: `GROUNDED_THEORY`, `ETHNOGRAPHY`
   - Format: `^[A-Z_]+$`

2. **Name (Indonesian)** (Required)
   - Indonesian name
   - Example: "Teori Grounded", "Etnografi"

3. **Name (English)** (Required)
   - English name
   - Example: "Grounded Theory", "Ethnography"

**Optional Fields:**

4. **Description (Indonesian)**
   - Brief description in Indonesian
   - Example: "Pendekatan penelitian kualitatif untuk mengembangkan teori dari data"

5. **Description (English)**
   - Brief description in English
   - Example: "A qualitative research approach for developing theory from data"

6. **Sort Order**
   - Number untuk urutan tampilan
   - Range: -10000 to 10000
   - Default: 0
   - Lower number = appears first

7. **Is Default**
   - Checkbox
   - Jika dicheck, method ini akan termasuk dalam default methods
   - Default methods tidak bisa dihapus

### Step 3: Save

Klik **"Save"** untuk menyimpan research method baru.

**Validation:**
- Code harus unique
- Code hanya boleh huruf besar dan underscore
- Nama (ID) dan (EN) wajib diisi

**Success:**
- Flash message: "Research method created successfully"
- Redirect ke halaman list
- Method baru muncul di list

---

## Edit Research Method

### Step 1: Click "Edit" Button

Dari list page, klik **"Edit"** pada method yang ingin diubah.

### Step 2: Modify Fields

Form yang sama seperti saat menambah, tapi sudah terisi dengan data existing.

**Editable Fields:**
- ✅ Name (Indonesian)
- ✅ Name (English)
- ✅ Description (Indonesian)
- ✅ Description (English)
- ✅ Sort Order
- ✅ Is Default status

**Non-editable:**
- ❌ **Code** (tidak bisa diubah karena sudah digunakan di thesis records)

### Step 3: Save Changes

Klik **"Update"** untuk menyimpan perubahan.

**Success:**
- Flash message: "Research method updated successfully"
- Changes reflected immediately
- Thesis submissions using this method akan show updated names

---

## Delete Research Method

### Prerequisites

Method dapat dihapus jika:
- ✅ **Tidak** sedang digunakan oleh thesis manapun
- ✅ **Bukan** default method (isDefault = false)

### Step 1: Click "Delete" Button

Klik **"Delete"** pada method yang ingin dihapus.

### Step 2: Confirm Deletion

Popup konfirmasi akan muncul:

```
⚠️ Are you sure?
You are about to delete the research method "GROUNDED_THEORY".

This method is currently used by 5 theses.
You cannot delete it while it's in use.

[Cancel] [Delete]
```

**Scenarios:**

1. **Method digunakan oleh thesis**
   - ❌ Cannot delete
   - Error message: "Cannot delete research method that is in use by theses"
   - Shows count of theses using this method

2. **Method is default**
   - ❌ Cannot delete
   - Error message: "Cannot delete default research methods"

3. **Method tidak digunakan & bukan default**
   - ✅ Can delete
   - Confirmation required
   - Success message: "Research method deleted successfully"

---

## Sort Order & Default Methods

### Sort Order

**Purpose:** Mengatur urutan method di dropdown thesis submission

**How it works:**
- Methods diurutkan berdasarkan `sortOrder` (ascending)
- Range: -10000 to 10000
- Default: 0

**Example:**
```
sortOrder: -100 → "Experimental" (appears first)
sortOrder: 0    → "Survey"
sortOrder: 0    → "Case Study" (same order, sorted by code)
sortOrder: 100  → "Literature Review" (appears last)
```

**Best Practice:**
- Use increments of 10 or 100 untuk flexibility
- Most common methods: negative or zero
- Less common methods: positive numbers

### Default Methods

**What are default methods?**
- Methods yang pre-installed dengan sistem
- Tidak bisa dihapus (protection)
- Biasanya methods yang umum digunakan

**Marking as default:**
- Check **"Is Default"** checkbox
- Default methods ditampilkan dengan badge "Default" di list

**Protection:**
- Default methods **CANNOT** be deleted
- Prevents accidental deletion of important methods

**List of typical defaults:**
```javascript
{
  code: 'EXPERIMENTAL',
  nameId: 'Eksperimen',
  nameEn: 'Experimental',
  isDefault: true,
  sortOrder: -100
},
{
  code: 'SURVEY',
  nameId: 'Survei',
  nameEn: 'Survey',
  isDefault: true,
  sortOrder: -90
},
{
  code: 'CASE_STUDY',
  nameId: 'Studi Kasus',
  nameEn: 'Case Study',
  isDefault: true,
  sortOrder: -80
}
```

---

## Integration with Thesis Submission

### Dropdown Selection

Saat mahasiswa/admin submit thesis (Step 2: Metadata):

1. **Research Method dropdown** akan menampilkan semua active methods
2. **Sorted by:** sortOrder, then code
3. **Display:** `nameId` (Indonesian) or `nameEn` (English) based on locale

**Example Dropdown:**
```
Select Research Method:
  [ ] Eksperimen (Experimental)
  [ ] Survei (Survey)
  [ ] Studi Kasus (Case Study)
  [ ] Penelitian Tindakan (Action Research)
  [ ] Teori Grounded (Grounded Theory)
  [ ] ...
```

### Data Storage

**Database:**
```javascript
Thesis {
  // ...
  researchMethodCode: String  // e.g., "EXPERIMENTAL"

  // Relation
  researchMethod: ResearchMethod @relation(...)
}
```

**Display:**
- Thesis detail page shows: `researchMethod.nameId` atau `nameEn`
- Statistics shows: method distribution

---

## Statistics Integration

### Automatically Included

Research methods **automatically** appear in statistics:

1. **Methodology Tab** (Admin Statistics)
   - Pie chart showing distribution
   - Count of theses per method
   - Percentage breakdown

2. **Public Statistics** (if enabled)
   - Same charts available to public
   - Based on published theses only

### Example Statistics

**Methodology Distribution:**
```
Experimental       : 45 theses (30%)
Survey             : 38 theses (25%)
Case Study         : 30 theses (20%)
Action Research    : 20 theses (13%)
Grounded Theory    : 12 theses (8%)
Literature Review  : 5 theses  (3%)
```

**Chart Types:**
- Pie chart
- Donut chart
- Bar chart (optional)

---

## Best Practices

### 1. Naming Conventions

**Code:**
- ✅ Use **UPPER_SNAKE_CASE**
- ✅ Be descriptive but concise
- ✅ Match academic terminology

**Examples:**
```
EXPERIMENTAL          ✅ Good
MIXED_METHODS         ✅ Good
DESIGN_BASED_RESEARCH ✅ Good

experimental          ❌ Bad (not uppercase)
EXP                   ❌ Bad (too short/unclear)
very_long_method_name ❌ Bad (too long)
```

**Names (ID/EN):**
- Use proper capitalization
- Match code semantically
- Keep consistent with academic standards

### 2. Managing Methods

**Before Adding:**
- [ ] Check if similar method already exists
- [ ] Verify this is a standard research method
- [ ] Consult with academic staff if unsure

**Regular Maintenance:**
- [ ] Review methods annually
- [ ] Merge duplicate/similar methods
- [ ] Archive unused methods (mark as inactive if feature added)

### 3. Migration from Hardcoded

If migrating from hardcoded methods:

1. **Create all existing methods** in database
2. **Mark commonly used as default**
3. **Update thesis records** to use new codes (if changed)
4. **Test thoroughly** before removing hardcoded constants

### 4. Sort Order Strategy

**Recommended sorting:**
```
-100  Primary/Most Common (Experimental, Survey)
-50   Secondary/Common (Case Study, Action Research)
0     Standard (mixed methods, quasi-experimental)
+50   Specialized (ethnography, phenomenology)
+100  Rare/Specialized (grounded theory, etc.)
```

### 5. Description Usage

**When to add descriptions:**
- Methods that may be unfamiliar
- Methods with specific requirements
- Methods with multiple interpretations

**Keep descriptions:**
- Brief (1-2 sentences)
- Academic but accessible
- Bilingual (ID and EN)

---

## Troubleshooting

### Issue 1: Cannot Delete Method

**Error:** "Cannot delete research method that is in use by theses"

**Cause:** Method is referenced by existing thesis records

**Solution:**
1. Find theses using this method:
   ```sql
   SELECT id, title FROM theses
   WHERE "researchMethodCode" = 'YOUR_METHOD_CODE';
   ```
2. Options:
   - Keep the method (recommended)
   - Change thesis records to use different method
   - Archive method instead of delete (if feature available)

### Issue 2: Duplicate Code Error

**Error:** "Research method code already exists"

**Cause:** Trying to create method with existing code

**Solution:**
- Use different, unique code
- Or edit the existing method instead

### Issue 3: Method Not Appearing in Dropdown

**Possible causes:**
1. Method recently created, cache not cleared
2. Method marked as inactive (if feature exists)
3. Browser cache issue

**Solutions:**
- Clear application cache
- Refresh browser (Ctrl+F5)
- Check method status in database

### Issue 4: Wrong Order in Dropdown

**Cause:** sortOrder values not set correctly

**Solution:**
- Review sortOrder values
- Adjust to desired sequence
- Use negative numbers for priority methods

---

## Database Schema

**ResearchMethod Model:**
```prisma
model ResearchMethod {
  code            String   @id // Primary key
  nameId          String   // Indonesian name
  nameEn          String   // English name
  descriptionId   String?  // Optional description (ID)
  descriptionEn   String?  // Optional description (EN)
  sortOrder       Int      @default(0)
  isDefault       Boolean  @default(false)
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  // Relations
  theses          Thesis[] @relation("ThesisResearchMethod")

  @@map("research_methods")
}
```

**Thesis Relation:**
```prisma
model Thesis {
  // ...
  researchMethodCode String
  researchMethod     ResearchMethod @relation("ThesisResearchMethod",
                                     fields: [researchMethodCode],
                                     references: [code])
  // ...
}
```

---

## API Endpoints

For developers integrating with the API:

### GET /admin/research-methods
List all research methods

**Response:**
```json
{
  "methods": [
    {
      "code": "EXPERIMENTAL",
      "nameId": "Eksperimen",
      "nameEn": "Experimental",
      "descriptionId": "Penelitian dengan manipulasi variabel...",
      "descriptionEn": "Research with variable manipulation...",
      "sortOrder": -100,
      "isDefault": true,
      "createdAt": "2025-01-01T00:00:00Z",
      "updatedAt": "2025-01-01T00:00:00Z"
    }
  ]
}
```

### POST /admin/research-methods
Create new research method

**Request Body:**
```json
{
  "code": "ETHNOGRAPHY",
  "nameId": "Etnografi",
  "nameEn": "Ethnography",
  "descriptionId": "Studi mendalam tentang budaya...",
  "descriptionEn": "In-depth study of culture...",
  "sortOrder": 50,
  "isDefault": false
}
```

### PUT /admin/research-methods/:code
Update research method

### DELETE /admin/research-methods/:code
Delete research method (if not in use)

---

## Related Documentation

- [Thesis Upload Guide](thesis-upload.md) - How to submit thesis with research method
- [Statistics Dashboard](statistics-dashboard.md) - How research methods appear in stats
- [Admin Dashboard](admin-dashboard.md) - Overview of admin features

---

## Support

**Questions?**
Email: gusnaldikrist@gmail.com

**Feature Requests:**
Open an issue on GitHub

---

**Last Updated:** 2025-11-18
**Version:** 1.0
**Feature Added:** v1.5.0
