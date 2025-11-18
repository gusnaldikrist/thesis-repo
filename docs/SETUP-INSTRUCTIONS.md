# Setup Instructions untuk Seed Dummy Data

## Langkah-langkah di Lokal (Windows):

### 1. Pull perubahan terbaru
```bash
git pull origin claude/pasca-statistic-011CV5F42UD5wYQAZKevNy5M
```

### 2. Install dependencies
```bash
npm install
```

### 3. Generate Prisma Client
```bash
npx prisma generate
```

### 4. (OPTIONAL) Backup database Anda
```bash
# Jika Anda ingin backup database production
pg_dump your_database_name > backup.sql
```

### 5A. OPSI 1 - Reset Database & Seed (Database Bersih)
```bash
# ⚠️ PERINGATAN: Ini akan MENGHAPUS semua data!
npx prisma migrate reset

# Jalankan seed dummy
npm run seed:dummy
```

### 5B. OPSI 2 - Seed ke Database yang Ada
```bash
# Ini akan MENAMBAHKAN data, bukan mengganti
npm run seed:dummy
```

**CATATAN:** Jika Anda pilih Opsi 2 dan sudah ada data fakultas/department yang sama, akan terjadi error duplicate key. Pilih Opsi 1 untuk database bersih.

---

## Login Credentials Setelah Seed

Seed script akan otomatis membuat 2 user:

**Super Admin:**
- Username: `superadmin`
- Password: `password`
- Role: `SUPER_ADMIN`

**Admin:**
- Username: `admin`
- Password: `password`
- Role: `ADMIN`

⚠️ **PENTING:** Segera ganti password setelah login pertama kali!

---

## Verifikasi Data Berhasil

Setelah seed selesai, Anda akan melihat output:
```
📊 Seed Summary:
   Users: 2 (1 Super Admin, 1 Admin)
   Faculty: 1
   Departments: 2
   Lecturers: ~52
   Theses: 110
   Thesis Files: 770 (7 files per thesis)
   Status: All APPROVED & Published
   Years: 2014-2024 (10 avg per year)

🔒 Embargo Distribution (per thesis):
   PUBLIC: ~66 theses (60%)
   EMBARGOED: ~33 theses (30%)
   RESTRICTED: ~11 theses (10%)

👤 Default Login Credentials:
   Super Admin: superadmin / password
   Admin: admin / password

✅ Seed completed successfully!
```

---

## Data yang Dihasilkan

### Thesis Files dengan Embargo Settings

Setiap thesis akan memiliki **7 file PDF** yang terpisah per chapter:
1. **COVER** - Cover & Approval Pages
2. **CHAPTER_1** - Chapter 1: Introduction
3. **CHAPTER_2** - Chapter 2: Literature Review
4. **CHAPTER_3** - Chapter 3: Methodology
5. **CHAPTER_4** - Chapter 4: Results
6. **CHAPTER_5** - Chapter 5: Conclusion
7. **BIBLIOGRAPHY** - Bibliography

**Semua file dari 1 thesis menggunakan embargo setting yang sama** (random per thesis):

**PUBLIC (60%):**
- Akses terbuka untuk semua pengguna
- Tidak ada batasan embargo
- Dapat didownload langsung

**EMBARGOED (30%):**
- Akses dibatasi hingga tanggal tertentu
- Embargo duration: 6-24 bulan dari sekarang
- Alasan embargo (random):
  - Permintaan penulis untuk perlindungan data sensitif
  - Mengandung data penelitian yang akan dipublikasikan di jurnal
  - Berisi informasi yang belum dipatenkan
  - Perlindungan privasi responden penelitian
  - Menunggu publikasi hasil penelitian di konferensi internasional
  - Data penelitian masih dalam tahap analisis lanjutan

**RESTRICTED (10%):**
- Akses terbatas berdasarkan kebijakan institusi
- Memerlukan permission khusus

---

## Troubleshooting

### Error: "Prisma Client could not locate Query Engine"
**Solusi:** Jalankan `npx prisma generate` lagi di environment Anda.

### Error: "Unique constraint failed on Faculty"
**Solusi:** Database Anda sudah punya fakultas "Fakultas Komunikasi dan Informasi". Gunakan `npx prisma migrate reset` untuk reset database.

### Super Admin hilang
**Solusi:** Login dengan `admin/password`, lalu buat SUPER_ADMIN baru dari admin panel.
