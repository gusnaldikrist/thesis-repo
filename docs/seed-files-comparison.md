# Perbandingan File Seed di Folder Prisma

## 📋 Daftar File Seed

Ada **4 file seed** di folder `prisma/`:

1. ✅ **`seed-production.js`** - **DIGUNAKAN UNTUK DEPLOY PERTAMA KALI**
2. 🧪 **`seed.js`** - Minimal data untuk development
3. 🎯 **`seed-enhanced.js`** - Data komprehensif untuk testing
4. 🎲 **`seed-dummy.js`** - 110 thesis dummy untuk performance testing

---

## 1️⃣ seed-production.js ⭐ (UNTUK DEPLOY AWS)

### Tujuan:
**File yang WAJIB digunakan saat deploy pertama kali ke production/AWS**

### Isi Data:
```
✅ Research Methods: 3
   - Qualitative (Kualitatif)
   - Quantitative (Kuantitatif)
   - Mixed Method (Mix-Method)

✅ Users: 2
   - superadmin (SUPER_ADMIN role)
   - admin (ADMIN role)

❌ Faculties: 0 (TIDAK ADA)
❌ Departments: 0 (TIDAK ADA)
❌ Lecturers: 0 (TIDAK ADA)
❌ Theses: 0 (TIDAK ADA)
```

### Mengapa Minimal?
Karena ini untuk **production deployment**:
- Setiap universitas punya struktur fakultas/jurusan berbeda
- Admin akan **create manual** sesuai kebutuhan real universitas
- Lebih aman (tidak ada data dummy di production)
- Database clean dan siap digunakan

### Password Default:
```javascript
// Di code:
const defaultPassword = process.env.ADMIN_DEFAULT_PASSWORD || 'ChangeMe123!SecurePassword';

// Jika tidak set environment variable:
Username: superadmin
Password: ChangeMe123!SecurePassword

Username: admin
Password: ChangeMe123!SecurePassword
```

### Cara Menjalankan:
```bash
# Di AWS saat pertama kali deploy:
cd /var/www/thesis-repo
node prisma/seed-production.js

# Atau dengan custom password:
ADMIN_DEFAULT_PASSWORD="MySecurePass123!" node prisma/seed-production.js
```

### Output Saat Run:
```
🌱 Seeding production database...
Creating default research methods...
Creating admin users...

✅ Production seeding completed!

📊 Summary:
- Research Methods: 3 (Qualitative, Quantitative, Mix-Method)
- Admin Users: 2 (superadmin, admin)

🔐 Login credentials:
- Username: superadmin | Password: ChangeMe123!SecurePassword
- Username: admin | Password: ChangeMe123!SecurePassword

⚠️  IMPORTANT SECURITY STEPS:
1. Login to admin panel immediately
2. Change default passwords for both accounts
3. Update contact settings with real information
4. Configure branding (logo, site name, etc.)

💡 Next steps:
1. Create faculties and departments
2. Add lecturers
3. Start uploading theses
```

### Setelah Seeding:
Admin harus **manual create** via web admin panel:
1. Login sebagai superadmin
2. Buat fakultas (misal: Fakultas Teknik, Fakultas Ekonomi)
3. Buat departments untuk setiap fakultas
4. Buat data lecturer
5. Upload thesis

---

## 2️⃣ seed.js (Minimal Development)

### Tujuan:
Quick testing untuk development lokal

### Isi Data:
```
✅ Research Methods: 3
✅ Faculties: 3
   - Fakultas Teknik (FT)
   - Fakultas Ekonomi dan Bisnis (FEB)
   - Fakultas Ilmu Sosial dan Politik (FISIP)

✅ Departments: 15
   - 5 departments per faculty

✅ Lecturers: 20

✅ Theses: 3 (sample)

✅ Users: 7
   - 2 admins (superadmin, admin)
   - 5 students (user1-user5)
```

### Password:
```
Admins:
- Username: superadmin / Password: admin123
- Username: admin / Password: admin123

Students:
- Username: user1-user5 / Password: student123
```

### Kapan Digunakan:
- Development lokal
- Quick testing feature baru
- CI/CD testing

### Cara Menjalankan:
```bash
npm run seed
```

---

## 3️⃣ seed-enhanced.js (Comprehensive)

### Tujuan:
Data realistis dan lengkap untuk testing UI/UX dan performance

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
   - 20 students
```

### Kapan Digunakan:
- Demo ke client/stakeholder
- Testing search & filter
- Testing pagination
- UI/UX review dengan data realistis
- Performance testing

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

| Aspek | seed-production.js | seed.js | seed-enhanced.js | seed-dummy.js |
|-------|-------------------|---------|------------------|---------------|
| **Tujuan** | Production deploy | Quick dev | Realistic testing | Performance test |
| **Research Methods** | 3 | 3 | 3 | 3 |
| **Faculties** | **0** ❌ | 3 | 8 | 8 |
| **Departments** | **0** ❌ | 15 | 32 | 32 |
| **Lecturers** | **0** ❌ | 20 | 60 | 60 |
| **Theses** | **0** ❌ | 3 | 60 | **110** |
| **Users** | 2 | 7 | 22 | 22 |
| **Password** | ChangeMe123! | admin123 | admin123 | admin123 |
| **Ukuran DB** | Minimal | Small | Medium | Large |
| **Waktu Seed** | < 5 detik | ~10 detik | ~30 detik | ~60 detik |

---

## 🎯 Kapan Menggunakan Apa?

### ✅ Deploy AWS Pertama Kali → `seed-production.js`
```bash
# Di AWS:
cd /var/www/thesis-repo
node prisma/seed-production.js
```

**Alasan:**
- Hanya buat user admin
- Tidak ada data dummy
- Database bersih untuk data real
- Admin create fakultas/jurusan sesuai struktur real universitas

**Setelah seeding:**
1. Login admin panel
2. **Ganti password superadmin & admin** (security!)
3. Create fakultas manual (1 fakultas saja atau sesuai kebutuhan)
4. Create departments manual (2 departments atau sesuai kebutuhan)
5. Create lecturers
6. Upload thesis real

---

### 🧪 Development Lokal → `seed.js` atau `seed-enhanced.js`
```bash
# Quick testing:
npm run seed

# Realistic data:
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

# Seed production (minimal data)
node prisma/seed-production.js
```

### Step 2: Login & Setup Manual
1. Browser: http://your-ec2-ip:3000
2. Login superadmin (password: ChangeMe123!SecurePassword)
3. **WAJIB:** Change password via menu "Change Password"
4. Settings → Update branding (logo, nama universitas)
5. Settings → Update contact info

### Step 3: Create Master Data
1. **Faculties** → Create manual via admin panel
   - Contoh: Fakultas Teknik, Fakultas Ekonomi
2. **Departments** → Create manual untuk setiap fakultas
   - Contoh di FT: Teknik Informatika, Teknik Sipil
3. **Lecturers** → Create manual dosen-dosen real
4. **Theses** → Upload thesis yang sudah approved

---

## 🔒 Security Notes

### seed-production.js (Production):
```javascript
// Default password jika tidak set env var:
'ChangeMe123!SecurePassword'

// Recommended: Set via environment variable
ADMIN_DEFAULT_PASSWORD="Your-Very-Strong-Password-Here-2024!" node prisma/seed-production.js
```

### WAJIB Dilakukan Setelah Deploy:
1. ✅ Login sebagai superadmin
2. ✅ Change password (gunakan fitur Change Password yang baru dibuat!)
3. ✅ Login sebagai admin, change password juga
4. ✅ Jangan gunakan password default!

### Password Recommendation:
- Minimal 12 karakter (bukan 8)
- Kombinasi uppercase + lowercase + angka + simbol
- Contoh: `Un1gA@2024#Sup3rAdm1n!`

---

## ❓ FAQ

### Q: Kenapa seed-production.js tidak ada fakultas/department?
**A:** Karena setiap universitas punya struktur berbeda. Lebih baik admin create manual sesuai struktur real.

### Q: File mana yang digunakan saat pertama kali deploy AWS?
**A:** `seed-production.js` - file ini yang paling minimal dan aman untuk production.

### Q: Bagaimana jika saya ingin 1 fakultas dan 2 departments otomatis saat deploy?
**A:** Bisa modifikasi `seed-production.js` untuk menambahkan:
```javascript
// Tambahkan setelah create users:
const fakultasTeknik = await prisma.faculty.create({
  data: {
    code: 'FT',
    name: 'Fakultas Teknik',
    nameEn: 'Faculty of Engineering',
  }
});

await prisma.department.createMany({
  data: [
    {
      code: 'TIF',
      name: 'Teknik Informatika',
      nameEn: 'Informatics Engineering',
      facultyId: fakultasTeknik.id,
    },
    {
      code: 'TSI',
      name: 'Teknik Sipil',
      nameEn: 'Civil Engineering',
      facultyId: fakultasTeknik.id,
    }
  ]
});
```

### Q: Password default seed-production.js terlalu panjang, bisa diubah?
**A:** Ya, set environment variable:
```bash
ADMIN_DEFAULT_PASSWORD="admin123" node prisma/seed-production.js
```

### Q: Bagaimana reset database dan seed ulang?
**A:**
```bash
# Reset semua (WARNING: hapus semua data!)
npx prisma migrate reset

# Seed ulang
node prisma/seed-production.js
```

---

## 📝 Rekomendasi

### Untuk Production AWS:
✅ **Gunakan:** `seed-production.js`
✅ **Set password via env var**
✅ **Change password immediately after login**
✅ **Create master data manual via admin panel**

### Untuk Development Lokal:
✅ **Quick test:** `seed.js` (npm run seed)
✅ **Demo/UI test:** `seed-enhanced.js`
✅ **Load test:** `seed-dummy.js`

---

**File ini:** `docs/seed-files-comparison.md`
**Last updated:** 2025-11-26
