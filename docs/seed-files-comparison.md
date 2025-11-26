# Perbandingan File Seed di Folder Prisma

## 📋 Daftar File Seed

Ada **2 file seed** di folder `prisma/`:

1. ✅ **`seed-default.js`** - **PRODUCTION (npm run seed)** - Minimal untuk deploy AWS
2. 🧪 **`seed.js`** - **DEVELOPMENT (npm run seed:basic)** - Data Univ Garut lengkap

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
Development lokal dengan data **real Universitas Garut** yang lengkap

### Isi Data:
```
✅ Research Methods: 3
✅ Faculties: 1
   - Fakultas Komunikasi dan Informasi (FKOMINFO)

✅ Departments: 2
   - Ilmu Komunikasi (Public Relations)
   - Ilmu Komunikasi (Jurnalistik)

✅ Lecturers: ~20 (nama dosen real)

✅ Theses: ~3-5 (sample thesis)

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
- Testing fitur dengan data lengkap (fakultas, departments, lecturers, thesis)

### Cara Menjalankan:
```bash
npm run seed:basic
```

---

## 📊 Perbandingan Lengkap

| Aspek | seed-default.js | seed.js |
|-------|-----------------|---------|
| **Tujuan** | Production deploy | Development Univ Garut |
| **Research Methods** | 3 | 3 |
| **Faculties** | **0** ❌ | 1 (FKOMINFO) |
| **Departments** | **0** ❌ | 2 |
| **Lecturers** | **0** ❌ | ~20 |
| **Theses** | **0** ❌ | ~5 |
| **Users** | **1** (superadmin) | 2 (superadmin + admin) |
| **Password** | ChangeMe123!SuperSecure | admin123 |
| **Ukuran DB** | Minimal | Small-Medium |
| **Waktu Seed** | < 5 detik | ~10 detik |
| **NPM Command** | `npm run seed` ⭐ | `npm run seed:basic` |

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

### 🧪 Development Lokal → `seed.js`
```bash
# Development dengan data Univ Garut:
npm run seed:basic
```

**Alasan:**
- Punya data lengkap untuk testing (fakultas, departments, lecturers, thesis)
- Data real dari Universitas Garut
- Testing fitur dengan context yang realistis
- 2 users (superadmin + admin) untuk testing role-based access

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
  "seed:basic": "node prisma/seed.js"           // Dev Univ Garut
}
```

---

## ❓ FAQ

### Q: Kenapa hanya ada 2 seed files?
**A:** Karena untuk production cukup minimal (seed-default.js), dan untuk development cukup 1 file dengan data lengkap (seed.js). Tidak perlu banyak variasi seed file yang membingungkan.

### Q: Dimana seed-enhanced.js dan seed-dummy.js?
**A:** File-file tersebut sudah dihapus karena tidak memiliki implementasi (hanya throw error). Jika butuh data banyak untuk testing, gunakan `seed.js` yang sudah cukup lengkap.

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

### Q: Apakah bisa membuat seed file custom sendiri?
**A:** Ya! Copy `seed.js` sebagai template, modifikasi data sesuai kebutuhan, lalu jalankan dengan:
```bash
node prisma/your-custom-seed.js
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
✅ **Gunakan:** `seed.js` via `npm run seed:basic`
✅ **Data sudah lengkap** dengan fakultas, departments, lecturers, thesis
✅ **2 users** (superadmin + admin) untuk testing role access

---

## 🚫 Files Removed

File-file seed berikut sudah **DIHAPUS** karena tidak memiliki implementasi:
- ❌ `seed-enhanced.js` - Hanya throw error, tidak ada kode
- ❌ `seed-dummy.js` - Hanya throw error, tidak ada kode
- ❌ `seed-production.js` - Sudah diganti dengan seed-default.js

Jika butuh data untuk testing, `seed.js` sudah cukup lengkap.

---

**File ini:** `docs/seed-files-comparison.md`
**Last updated:** 2025-11-26
**Version:** 3.0 (Simplified to 2 seed files only)
