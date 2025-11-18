# 🚀 Quick Start Guide - Menjalankan Seed Dummy Data

Panduan lengkap untuk pull perubahan terbaru dan menjalankan seed dummy data di komputer lokal Anda.

---

## ✅ Prerequisites

Pastikan Anda sudah memiliki:
- [x] Node.js (versi 18 atau lebih baru)
- [x] PostgreSQL database yang sudah running
- [x] File `.env` sudah dikonfigurasi dengan `DATABASE_URL` yang benar
- [x] Git sudah terinstall

---

## 📥 Langkah 1: Pull Perubahan Terbaru

Buka terminal di direktori project Anda, lalu jalankan:

```bash
# Pastikan Anda berada di branch yang benar
git checkout claude/pasca-statistic-011CV5F42UD5wYQAZKevNy5M

# Pull perubahan terbaru dari remote
git pull origin claude/pasca-statistic-011CV5F42UD5wYQAZKevNy5M
```

**Expected Output:**
```
From https://github.com/tristiadis/thesis-repo
 * branch            claude/pasca-statistic-011CV5F42UD5wYQAZKevNy5M -> FETCH_HEAD
Updating 8a5bf2f..de30480
Fast-forward
 SETUP-INSTRUCTIONS.md   | 55 +++++++++++++++++++++++++++++++++++++++
 prisma/seed-dummy.js    | 143 +++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++
 2 files changed, 198 insertions(+)
```

---

## 📦 Langkah 2: Install Dependencies

Jalankan npm install untuk memastikan semua dependencies ter-update:

```bash
npm install
```

**Expected Output:**
```
added 0 packages, and audited 316 packages in 5s
```

---

## 🔧 Langkah 3: Generate Prisma Client

**PENTING:** Prisma Client harus di-generate ulang di environment lokal Anda (Windows/Mac/Linux).

```bash
npx prisma generate
```

**Expected Output:**
```
Prisma schema loaded from prisma\schema.prisma
✔ Generated Prisma Client (5.22.0) to .\node_modules\@prisma\client in 245ms
```

---

## 🗄️ Langkah 4: Setup Database

### Opsi A: Database Baru / Reset Database (Recommended)

Jika Anda ingin **database yang benar-benar bersih**:

```bash
npx prisma migrate reset
```

**Peringatan:** Ini akan:
- ❌ **MENGHAPUS SEMUA DATA** yang ada di database
- ✅ Menjalankan semua migration dari awal
- ✅ Database siap untuk di-seed

**Expected Output:**
```
? Are you sure you want to reset your database? All data will be lost. › (y/N)
```

Ketik `y` dan Enter.

```
Database reset successful

The following migration(s) have been applied:
✔ 20230101000000_init
✔ 20230102000000_add_theses
...

Running seed command `node prisma/seed.js` ...
✅ Seeding completed
```

### Opsi B: Database Existing (Berisiko Duplikat)

Jika Anda ingin **mempertahankan data yang ada** tapi menambahkan data dummy:

```bash
# Skip langkah ini, langsung ke Langkah 5
```

**⚠️ Warning:** Jika sudah ada data fakultas/department yang sama, akan error:
```
Error: Unique constraint failed on the fields: (`name`)
```

---

## 🌱 Langkah 5: Jalankan Seed Dummy

Sekarang jalankan seed script untuk mengisi database dengan data dummy:

```bash
npm run seed:dummy
```

**Expected Output (lengkap):**

```
> thesis-repo@1.0.0 seed:dummy
> node prisma/seed-dummy.js

🌱 Starting seed process...

📄 Parsing CSV data...
   Found header at line 5
   Parsed 738 lines, found 718 valid theses (2014-2024)
   Found 718 theses and 52 unique lecturers

🎲 Selecting 10 theses per year (2014-2024)...
   Selected 110 theses

👤 Creating/finding users...
   ✓ Created Super Admin: Super Administrator
   ✓ Created Admin: System Admin

🏛️  Creating Faculty...
   ✓ Created: Fakultas Komunikasi dan Informasi

📚 Creating Departments...
   ✓ Created: Ilmu Komunikasi (Public Relations)
   ✓ Created: Ilmu Komunikasi (Jurnalistik)

👨‍🏫 Creating Lecturers...
   ✓ Created 52 lecturers

📖 Creating Theses...
   Total theses to create: 110
   Progress: 10/110 theses created
   Progress: 20/110 theses created
   Progress: 30/110 theses created
   Progress: 40/110 theses created
   Progress: 50/110 theses created
   Progress: 60/110 theses created
   Progress: 70/110 theses created
   Progress: 80/110 theses created
   Progress: 90/110 theses created
   Progress: 100/110 theses created
   Progress: 110/110 theses created
   ✓ Created 110 theses

📊 Seed Summary:
   Users: 2 (1 Super Admin, 1 Admin)
   Faculty: 1
   Departments: 2
   Lecturers: 52
   Theses: 110
   Thesis Files: 770 (7 files per thesis)
   Status: All APPROVED & Published
   Years: 2014-2024 (10 avg per year)

🔒 Embargo Distribution (per thesis):
   PUBLIC: 68 theses (62%)
   EMBARGOED: 31 theses (28%)
   RESTRICTED: 11 theses (10%)

👤 Default Login Credentials:
   Super Admin: superadmin / password
   Admin: admin / password

✅ Seed completed successfully!
```

---

## 🎉 Langkah 6: Verifikasi Data

### A. Cek Database dengan Prisma Studio

```bash
npx prisma studio
```

Browser akan terbuka otomatis di `http://localhost:5555`.

**Verifikasi:**
- ✅ User: Harus ada 2 users (superadmin, admin)
- ✅ Faculty: Harus ada 1 faculty
- ✅ Department: Harus ada 2 departments
- ✅ Lecturer: Harus ada ~52 lecturers
- ✅ Thesis: Harus ada 110 theses
- ✅ ThesisFile: Harus ada 770 files (110 × 7)

### B. Login ke Aplikasi

Jalankan aplikasi Anda:

```bash
npm run dev
```

**Login dengan kredensial berikut:**

**Super Admin:**
- Username: `superadmin`
- Password: `password`

**Admin:**
- Username: `admin`
- Password: `password`

⚠️ **PENTING:** Segera ganti password setelah login pertama kali!

---

## 📊 Detail Data yang Dihasilkan

### 1. Users (2)
- 1 Super Admin (superadmin / password)
- 1 Admin (admin / password)

### 2. Organizational Structure
- **1 Faculty:** Fakultas Komunikasi dan Informasi (FKI)
- **2 Departments:**
  - Ilmu Komunikasi (Public Relations) - Kode: PR
  - Ilmu Komunikasi (Jurnalistik) - Kode: JRN

### 3. Lecturers (~52)
- Extracted dari data CSV asli
- **Nama di-normalize ke Title Case** (hindari duplikat karena perbedaan case)
  - Contoh: "JOHN DOE", "john doe", "John Doe" → semua jadi "John Doe"
- `departmentId = null` (tidak dikaitkan dengan jurusan)
- Format citation: "Last, First"
- Format display: "First Last"
- **Case-insensitive duplicate check** saat create lecturer

### 4. Theses (110)
- **Period:** 2014-2024 (10 theses per year)
- **Status:** Semua APPROVED & Published
- **Distribution:**
  - ~70% Qualitative (~77 theses)
  - ~20% Quantitative (~22 theses)
  - ~10% Mix-Method (~11 theses)
- **Departments:**
  - ~50% Public Relations (~55 theses)
  - ~50% Jurnalistik (~55 theses)

### 5. Thesis Files (770)
Setiap thesis memiliki **7 file PDF terpisah:**
1. **COVER** - Cover & Approval Pages (~0.5-2.5 MB)
2. **CHAPTER_1** - Chapter 1: Introduction (~0.5-2.5 MB)
3. **CHAPTER_2** - Chapter 2: Literature Review (~0.5-2.5 MB)
4. **CHAPTER_3** - Chapter 3: Methodology (~0.5-2.5 MB)
5. **CHAPTER_4** - Chapter 4: Results (~0.5-2.5 MB)
6. **CHAPTER_5** - Chapter 5: Conclusion (~0.5-2.5 MB)
7. **BIBLIOGRAPHY** - Bibliography (~0.5-2.5 MB)

### 6. Embargo Settings (Random per Thesis)

**PUBLIC (60% - ~66 theses):**
- Semua 7 file dapat diakses publik
- Tidak ada batasan download
- `embargoUntil = null`

**EMBARGOED (30% - ~33 theses):**
- Semua 7 file di-embargo hingga tanggal tertentu
- Embargo duration: Random 6-24 bulan dari sekarang
- Alasan embargo (random):
  - "Permintaan penulis untuk perlindungan data sensitif"
  - "Mengandung data penelitian yang akan dipublikasikan di jurnal"
  - "Berisi informasi yang belum dipatenkan"
  - "Perlindungan privasi responden penelitian"
  - "Menunggu publikasi hasil penelitian di konferensi internasional"
  - "Data penelitian masih dalam tahap analisis lanjutan"

**RESTRICTED (10% - ~11 theses):**
- Semua 7 file akses terbatas
- Memerlukan permission khusus
- Tidak ada tanggal expired
- Reason: "Akses terbatas berdasarkan kebijakan institusi"

### 7. Generated Data

**Keywords:**
- Extracted otomatis dari judul thesis menggunakan NLP
- Bilingual (Indonesian ≠ English)
- 3-6 keywords per thesis
- Contoh: `framing, berita, media → framing, news, media`

**Abstracts:**
- Lorem ipsum (3 paragraphs)
- Bilingual (Indonesian ≠ English)
- Random combination dari 8 paragraphs pool

---

## ❌ Troubleshooting

### Error: "Prisma Client could not locate Query Engine"

**Penyebab:** Prisma Client di-generate di environment berbeda (Windows vs Linux).

**Solusi:**
```bash
npx prisma generate
```

### Error: "Unique constraint failed on Faculty"

**Penyebab:** Database sudah memiliki fakultas "Fakultas Komunikasi dan Informasi".

**Solusi:** Reset database
```bash
npx prisma migrate reset
npm run seed:dummy
```

### Error: "Invalid fileType: FULL_TEXT"

**Penyebab:** Menggunakan versi seed script yang lama.

**Solusi:** Pull perubahan terbaru
```bash
git pull origin claude/pasca-statistic-011CV5F42UD5wYQAZKevNy5M
npm run seed:dummy
```

### Seed Berhasil Tapi Data Kosong

**Penyebab:** CSV parsing error atau Prisma Client issue.

**Solusi:**
```bash
# Check CSV file ada
ls -la "data dummy.csv"

# Re-generate Prisma Client
npx prisma generate

# Run seed dengan verbose error
npm run seed:dummy
```

### Error: "Cannot find module 'data dummy.csv'"

**Penyebab:** File CSV tidak ada di root directory.

**Solusi:** Pastikan file `data dummy.csv` ada di root project (sejajar dengan `package.json`).

---

## 🔄 Menjalankan Seed Ulang

Jika Anda ingin menjalankan seed lagi dengan data berbeda (embargo distribution akan berbeda):

```bash
# Reset database
npx prisma migrate reset

# Run seed lagi
npm run seed:dummy
```

**Note:** Setiap kali seed dijalankan, embargo distribution akan **random** sehingga hasilnya berbeda.

---

## 📝 Next Steps

Setelah seed berhasil:

1. ✅ Login dengan kredensial default
2. ✅ Ganti password Super Admin dan Admin
3. ✅ Explore data di Prisma Studio
4. ✅ Test fitur embargo di aplikasi
5. ✅ Test fitur statistics
6. ✅ Verify data sesuai requirements

---

## 💡 Tips

- **Backup Database:** Sebelum seed, backup database production Anda
  ```bash
  pg_dump your_database_name > backup_$(date +%Y%m%d).sql
  ```

- **Test di Database Terpisah:** Gunakan database testing untuk seed pertama kali
  ```bash
  # .env.test
  DATABASE_URL="postgresql://user:password@localhost:5432/thesis_test"
  ```

- **Verify Data Count:**
  ```bash
  npx prisma studio
  # Check jumlah records sesuai summary
  ```

---

## 🆘 Butuh Bantuan?

Jika ada masalah:
1. Check error message di terminal
2. Lihat section Troubleshooting di atas
3. Pastikan semua prerequisites terpenuhi
4. Check file `.env` sudah benar

---

**Selamat! Data dummy Anda siap digunakan! 🎉**
