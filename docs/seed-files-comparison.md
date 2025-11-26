# Perbandingan File Seed di Folder Prisma

## 📋 Daftar File Seed

Ada **4 file seed** di folder `prisma/`:

1. ✅ **`seed-default.js`** - **DIGUNAKAN UNTUK DEPLOY (npm run seed)**
2. 🧪 **`seed.js`** - Development Univ Garut (1 fakultas, 2 prodi)
3. 🎯 **`seed-enhanced.js`** - Data komprehensif untuk demo (8 fakultas)
4. 🎲 **`seed-dummy.js`** - 110 thesis untuk performance testing

---

## 1️⃣ seed-default.js ⭐ (UNTUK DEPLOY AWS)

### Tujuan:
**File yang WAJIB digunakan saat deploy pertama kali ke production/AWS**

### Isi Data:
```
✅ Research Methods: 3
   - Qualitative (Kualitatif)
   - Quantitative (Kuantitatif)
   - Mixed Method (Mix-Method)

✅ Users: 1
   - superadmin (SUPER_ADMIN role)

❌ Admin User: TIDAK ADA (create manual via web nanti)
❌ Faculties: TIDAK ADA (create manual)
❌ Departments: TIDAK ADA (create manual)
❌ Lecturers: TIDAK ADA (create manual)
❌ Theses: TIDAK ADA (create manual)
```

### Mengapa Minimal?
Karena ini untuk **production deployment**:
- Hanya perlu 1 super admin untuk setup awal
- Admin users akan **dibuat via web panel** oleh superadmin nanti
- Setiap universitas punya struktur fakultas/jurusan berbeda
- Fakultas/departments akan **create manual** sesuai kebutuhan real universitas
- Lebih aman (tidak ada data dummy di production)
- Database clean dan siap digunakan

### Password Default:
```javascript
// Di code:
const defaultPassword = process.env.SUPERADMIN_DEFAULT_PASSWORD || 'ChangeMe123!SuperSecure';

// Jika tidak set environment variable:
Username: superadmin
Password: ChangeMe123!SuperSecure
```

### Cara Menjalankan:
```bash
# Di AWS saat pertama kali deploy:
cd /var/www/thesis-repo
npm run seed

# Atau dengan custom password:
SUPERADMIN_DEFAULT_PASSWORD="MySecurePass123!" npm run seed

# Atau langsung:
node prisma/seed-default.js
```

### Output Saat Run:
```
[seed] Seeding minimal defaults (research methods + super admin)...

  • Research methods ensured (QUALITATIVE, QUANTITATIVE, MIX_METHOD)
  • Super admin account ready (username: superadmin)
    > Default password: ChangeMe123!SuperSecure
    > Please change it immediately after login.

[seed] Minimal seed completed.
```

### Setelah Seeding:
1. Login sebagai superadmin
2. **WAJIB**: Change password via menu "Change Password"
3. Create admin users via web admin panel
4. Create fakultas via web admin panel
5. Create departments untuk setiap fakultas
6. Create data lecturer
7. Upload thesis

---

## 2️⃣ seed.js (Development - Univ Garut)

### Tujuan:
Development lokal dengan data **real Universitas Garut**

### Isi Data:
```
✅ Research Methods: 3
✅ Faculties: 1
   - Fakultas Komunikasi dan Informasi (FKOMINFO)

✅ Departments: 2
   - Ilmu Komunikasi (Public Relations)
   - Ilmu Komunikasi (Jurnalistik)

✅ Lecturers: ~20 (nama dosen real)

✅ Theses: ~3-5 (sample)

✅ Users: 2
   - superadmin (SUPER_ADMIN)
   - admin (ADMIN)
```

### Password:
```
Username: superadmin / Password: admin123
Username: admin / Password: admin123
```

### Kapan Digunakan:
- Development lokal
- Testing dengan data real Univ Garut
- Demo spesifik untuk Univ Garut

### Cara Menjalankan:
```bash
npm run seed:basic
```

---

## 3️⃣ seed-enhanced.js (Comprehensive Demo)

### Tujuan:
Data realistis dan lengkap untuk demo ke stakeholder

### Isi Data:
```
✅ Research Methods: 3
✅ Faculties: 8
   - Fakultas Teknik
   - Fakultas Ekonomi dan Bisnis
   - Fakultas Ilmu Sosial dan Politik
   - Fakultas Kedokteran
   - Fakultas Hukum
   - Fakultas Keguruan dan Ilmu Pendidikan
   - Fakultas Pertanian
   - Fakultas Ilmu Budaya

✅ Departments: 32 (across all faculties)
✅ Lecturers: 60 (realistic Indonesian names)
✅ Theses: 60
   - 55 APPROVED (with full chapters)
   - 3 PENDING
   - 2 DRAFT
   - Tahun: 2020-2024
   - Views: 50-350 per thesis
   - Downloads: 30-70% of views

✅ Users: 22
   - 1 superadmin
   - 1 admin
   - 20 additional users
```

### Kapan Digunakan:
- Demo ke client/stakeholder
- Testing search & filter
- Testing pagination
- UI/UX review dengan data realistis

### Cara Menjalankan:
```bash
node prisma/seed-enhanced.js
```

---

## 4️⃣ seed-dummy.js (Performance Testing)

### Tujuan:
Testing performance dengan volume data besar

### Isi Data:
```
✅ Research Methods: 3
✅ Faculties: 8
✅ Departments: 32
✅ Lecturers: 60
✅ Theses: 110 (BANYAK!)
   - Semua APPROVED
   - Random distribution across departments
   - Random years 2020-2024

✅ Users: 22
```

### Kapan Digunakan:
- Load testing
- Database performance testing
- Search performance testing
- Pagination dengan banyak data

### Cara Menjalankan:
```bash
npm run seed:dummy
```

---

## 📊 Perbandingan Lengkap

| Aspek | seed-default.js | seed.js | seed-enhanced.js | seed-dummy.js |
|-------|----------------|---------|------------------|---------------|
| **Tujuan** | Production deploy | Dev Univ Garut | Demo/Testing | Performance test |
| **Research Methods** | 3 | 3 | 3 | 3 |
| **Faculties** | **0** ❌ | 1 (FKOMINFO) | 8 | 8 |
| **Departments** | **0** ❌ | 2 | 32 | 32 |
| **Lecturers** | **0** ❌ | ~20 | 60 | 60 |
| **Theses** | **0** ❌ | ~5 | 60 | **110** |
| **Users** | **1** (superadmin) | 2 | 22 | 22 |
| **Password** | ChangeMe123!SuperSecure | admin123 | admin123 | admin123 |
| **Ukuran DB** | Minimal | Small | Medium | Large |
| **Waktu Seed** | < 5 detik | ~10 detik | ~30 detik | ~60 detik |
| **NPM Command** | `npm run seed` ⭐ | `npm run seed:basic` | Manual | `npm run seed:dummy` |

---

## 🎯 Kapan Menggunakan Apa?

### ✅ Deploy AWS Pertama Kali → `seed-default.js`
```bash
# Di AWS:
cd /var/www/thesis-repo
npm run seed
```

**Alasan:**
- Hanya buat 1 superadmin
- Tidak ada data dummy
- Database bersih untuk data real
- Admin users dibuat via web panel oleh superadmin
- Fakultas/jurusan dibuat manual sesuai struktur real universitas

**Setelah seeding:**
1. Login admin panel
2. **Ganti password superadmin** (security!)
3. Create admin users via web panel (menu Users)
4. Create fakultas manual via web panel
5. Create departments manual
6. Create lecturers
7. Upload thesis real

---

### 🧪 Development Lokal → `seed.js` atau `seed-enhanced.js`
```bash
# Quick testing dengan data Univ Garut:
npm run seed:basic

# Demo dengan data lengkap:
node prisma/seed-enhanced.js
```

---

### 🚀 Performance Testing → `seed-dummy.js`
```bash
npm run seed:dummy
```

---

## 💡 Workflow Deployment Production

### Step 1: Deploy pertama kali
```bash
# Di AWS server
cd /var/www/thesis-repo

# Run migrations
npx prisma migrate deploy

# Seed (minimal: superadmin + research methods)
npm run seed
```

**Output:**
```
[seed] Seeding minimal defaults (research methods + super admin)...

  • Research methods ensured (QUALITATIVE, QUANTITATIVE, MIX_METHOD)
  • Super admin account ready (username: superadmin)
    > Default password: ChangeMe123!SuperSecure
    > Please change it immediately after login.

[seed] Minimal seed completed.
```

### Step 2: Login & Setup Manual
1. Browser: http://your-ec2-ip:3000
2. Login superadmin (password: ChangeMe123!SuperSecure)
3. **WAJIB:** Change password via menu "Change Password"
4. Settings → Update branding (logo, nama universitas)
5. Settings → Update contact info

### Step 3: Create Admin Users
1. **Menu Users** → Create New User
2. Create admin accounts untuk staff lain
3. Set role: ADMIN
4. Set strong password

### Step 4: Create Master Data
1. **Faculties** → Create manual via admin panel
   - Contoh: Fakultas Teknik, Fakultas Ekonomi
2. **Departments** → Create manual untuk setiap fakultas
   - Contoh di FT: Teknik Informatika, Teknik Sipil
3. **Lecturers** → Create manual dosen-dosen real
4. **Theses** → Upload thesis yang sudah approved

---

## 🔒 Security Notes

### seed-default.js (Production):
```javascript
// Default password jika tidak set env var:
'ChangeMe123!SuperSecure'

// Recommended: Set via environment variable
SUPERADMIN_DEFAULT_PASSWORD="Your-Very-Strong-Password-2024!" npm run seed
```

### WAJIB Dilakukan Setelah Deploy:
1. ✅ Login sebagai superadmin
2. ✅ Change password (gunakan fitur Change Password)
3. ✅ Create admin users dengan password kuat
4. ✅ Jangan gunakan password default di production!

### Password Recommendation:
- Minimal 12 karakter (bukan 8)
- Kombinasi uppercase + lowercase + angka + simbol
- Contoh: `Un1gA@2024#Sup3rAdm1n!`

---

## 📝 NPM Scripts Reference

```json
{
  "seed": "node prisma/seed-default.js",        // Production minimal
  "seed:basic": "node prisma/seed.js",          // Dev Univ Garut
  "seed:dummy": "node prisma/seed-dummy.js"     // Performance test
}
```

**Note:** `seed-enhanced.js` tidak punya npm script, jalankan manual:
```bash
node prisma/seed-enhanced.js
```

---

## ❓ FAQ

### Q: Kenapa seed-default.js tidak ada admin user?
**A:** Admin users akan dibuat via web panel oleh superadmin setelah login. Ini lebih fleksibel - superadmin bisa create berapa admin yang dibutuhkan dengan username dan password sesuai kebijakan organisasi.

### Q: Kenapa seed-default.js tidak ada fakultas/department?
**A:** Karena setiap universitas punya struktur berbeda. Lebih baik admin create manual sesuai struktur real.

### Q: File mana yang digunakan saat pertama kali deploy AWS?
**A:** `seed-default.js` via command `npm run seed`

### Q: Bagaimana create admin user setelah deploy?
**A:**
1. Login sebagai superadmin
2. Menu "Users" → "Create New User"
3. Isi username, name, email, password
4. Set role: ADMIN
5. Save

### Q: Password default terlalu panjang, bisa diubah?
**A:** Ya, set environment variable:
```bash
SUPERADMIN_DEFAULT_PASSWORD="admin123" npm run seed
```

### Q: Bagaimana reset database dan seed ulang?
**A:**
```bash
# Reset semua (WARNING: hapus semua data!)
npx prisma migrate reset

# Seed ulang
npm run seed
```

---

## 📝 Rekomendasi

### Untuk Production AWS:
✅ **Gunakan:** `seed-default.js` via `npm run seed`
✅ **Set password via env var** untuk security
✅ **Change password immediately after login**
✅ **Create admin users via web panel**
✅ **Create master data manual via admin panel**

### Untuk Development Lokal:
✅ **Quick test:** `npm run seed:basic` (data Univ Garut)
✅ **Demo/UI test:** `node prisma/seed-enhanced.js` (8 fakultas)
✅ **Load test:** `npm run seed:dummy` (110 thesis)

---

**File ini:** `docs/seed-files-comparison.md`
**Last updated:** 2025-11-26
**Version:** 2.0 (Updated to reflect seed-default.js as primary)
