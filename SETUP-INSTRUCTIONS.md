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
   Faculty: 1
   Departments: 2
   Lecturers: ~52
   Theses: 110
   Status: All APPROVED & Published
   Years: 2014-2024 (10 avg per year)

✅ Seed completed successfully!
```

---

## Troubleshooting

### Error: "Prisma Client could not locate Query Engine"
**Solusi:** Jalankan `npx prisma generate` lagi di environment Anda.

### Error: "Unique constraint failed on Faculty"
**Solusi:** Database Anda sudah punya fakultas "Fakultas Komunikasi dan Informasi". Gunakan `npx prisma migrate reset` untuk reset database.

### Super Admin hilang
**Solusi:** Login dengan `admin/password`, lalu buat SUPER_ADMIN baru dari admin panel.
