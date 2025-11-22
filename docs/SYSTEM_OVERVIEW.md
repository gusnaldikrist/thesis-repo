# Panduan Sistem Repository Thesis

## Tentang Sistem

**Repository Thesis** adalah sistem perpustakaan digital untuk menyimpan dan berbagi karya ilmiah mahasiswa (skripsi/thesis) secara online.

### Manfaat Sistem

✅ **Mudah Diakses** - Cari dan baca thesis dari mana saja, kapan saja
✅ **Aman Tersimpan** - Karya ilmiah tersimpan permanen dan terlindungi
✅ **Mudah Dicari** - Temukan thesis berdasarkan topik, penulis, atau kata kunci
✅ **Statistik Lengkap** - Lihat tren penelitian dan topik populer
✅ **Gratis** - Akses gratis untuk semua orang

---

## Siapa yang Bisa Menggunakan?

### 👨‍💼 Administrator
**Apa yang bisa dilakukan:**
- Upload dan kelola thesis baru
- Approve thesis untuk dipublikasikan
- Kelola data fakultas, departemen, dan dosen
- Lihat statistik dan laporan
- Atur konten website (logo, kontak, FAQ)

**Panduan:** Baca [Panduan Admin](./guides/README.md)

### 🎓 Mahasiswa & Peneliti
**Apa yang bisa dilakukan:**
- Cari thesis berdasarkan topik
- Download file thesis (PDF)
- Lihat statistik publikasi
- Export sitasi untuk referensi

**Panduan:** Baca [Panduan Pencarian Thesis](./guides/public-search-browse.md)

### 👥 Masyarakat Umum
**Apa yang bisa dilakukan:**
- Browse koleksi thesis
- Baca abstrak dan informasi thesis
- Download file yang tersedia publik
- Lihat statistik publikasi

---

## Fitur Utama

### 🔍 1. Pencarian & Browse

**Cara Mencari Thesis:**
- Ketik kata kunci di kotak pencarian
- Filter berdasarkan fakultas, departemen, atau tahun
- Urutkan hasil (terbaru, terpopuler, paling banyak didownload)

**Cara Browse:**
- Lihat semua thesis per fakultas
- Lihat semua thesis per departemen
- Lihat thesis berdasarkan tahun kelulusan

**Apa yang Ditampilkan:**
- Judul thesis (Bahasa Indonesia & Inggris)
- Nama penulis
- Dosen pembimbing
- Abstrak lengkap
- Kata kunci
- File PDF untuk download

📖 **Panduan Lengkap:** [Cara Mencari & Download Thesis](./guides/public-search-browse.md)

---

### 📚 2. Upload & Kelola Thesis (Admin)

**Langkah Upload Thesis:**

**Step 1: Informasi Penulis**
- Nama penulis
- Tahun kelulusan
- Dosen pembimbing
- Tim penguji

**Step 2: Informasi Thesis**
- Judul (Indonesia & Inggris)
- Abstrak (Indonesia & Inggris)
- Kata kunci
- Metode penelitian
- Fakultas & Departemen

**Step 3: Upload File**
- Upload file PDF
- Pilih jenis file (Full Text, Abstrak, Cover, dll)
- Atur akses (Publik, Embargo, atau Terbatas)

**Step 4: Review & Publish**
- Preview semua informasi
- Publish thesis agar bisa dicari publik

📖 **Panduan Lengkap:** [Cara Upload Thesis](./guides/thesis-upload.md)

---

### 🔒 3. Sistem Embargo

**Apa itu Embargo?**

Embargo adalah pembatasan waktu untuk mengakses file thesis. File yang di-embargo tidak bisa didownload sampai tanggal tertentu.

**Kenapa Digunakan?**
- Menunggu publikasi jurnal
- Proses paten sedang berjalan
- Data sensitif perusahaan
- Permintaan khusus penulis

**Jenis Akses:**

| Jenis | Keterangan |
|-------|------------|
| **Publik** | Semua orang bisa download |
| **Embargo** | Dibatasi waktu, otomatis terbuka pada tanggal tertentu |
| **Terbatas** | Hanya admin yang bisa akses |

**Fitur Embargo:**
- Set tanggal embargo saat upload
- Sistem otomatis release embargo setiap hari
- Admin bisa release embargo lebih awal jika perlu
- Monitor dashboard untuk track embargo yang akan berakhir

📖 **Panduan Lengkap:** [Kelola Embargo](./guides/embargo-management.md)

---

### 📊 4. Statistik & Analytics

**Apa yang Bisa Dilihat:**

**Statistik Umum:**
- Total thesis terpublikasi
- Total views (berapa kali dilihat)
- Total downloads
- Jumlah fakultas & departemen

**Grafik & Visualisasi:**
- Distribusi thesis per fakultas (grafik batang)
- Distribusi per departemen (grafik batang)
- Timeline publikasi per tahun (grafik garis)
- Metode penelitian yang paling banyak digunakan (grafik pie)

**Top Thesis:**
- 10 thesis paling banyak dilihat
- 10 thesis paling banyak didownload
- Trending thesis (naik/turun popularitas)

**Analisis Kata Kunci:**
- Word cloud kata kunci populer
- Tren kata kunci dari tahun ke tahun
- Kata kunci yang sedang naik daun
- Kata kunci yang sering dipakai bersamaan

**Insight Otomatis:**
- Topik penelitian yang sedang populer
- Fakultas/departemen paling produktif
- Pola publikasi (bulan/tahun ramai)

📊 **Lihat Statistik:** Kunjungi halaman `/statistics`
📖 **Panduan Lengkap:** [Dashboard Statistik](./guides/statistics-dashboard.md)

---

### ⚙️ 5. Pengaturan Sistem (Super Admin)

**Yang Bisa Diatur:**

**Branding:**
- Nama institusi
- Nama repository
- Logo institusi
- Tagline homepage

**Konten:**
- Halaman "Tentang Kami"
- Halaman "Kontak"
- FAQ (Pertanyaan yang Sering Ditanyakan)
- Daftar layanan

**Kontak:**
- Email
- Nomor telepon
- Alamat
- Social media links

**Master Data:**
- Kelola fakultas
- Kelola departemen
- Kelola data dosen

**User Management:**
- Tambah/hapus admin
- Reset password admin
- Atur role (Admin / Super Admin)

📖 **Panduan Lengkap:** [Ubah Branding Sistem](./guides/system-branding.md)

---

## Cara Download Thesis

### Langkah-langkah:

1. **Cari Thesis**
   - Buka homepage
   - Ketik kata kunci di kotak pencarian
   - Atau browse berdasarkan fakultas/departemen

2. **Lihat Detail**
   - Klik judul thesis
   - Baca abstrak dan informasi lengkap

3. **Preview PDF** (Optional)
   - Klik tombol "Preview"
   - Lihat isi file sebelum download

4. **Download File**
   - Klik tombol "Download"
   - File akan terdownload ke komputer Anda

**Catatan:**
- Jika file di-embargo, akan muncul pesan "File Embargoed" dengan tanggal kapan bisa diakses
- Jika file restricted, hanya admin yang bisa download

---

## Cara Mengutip Thesis (Citation)

Setiap halaman detail thesis menyediakan **format kutipan otomatis** dalam format APA 7th Edition.

**Contoh:**
```
Santoso, A. B. (2024). Implementasi deep learning untuk
klasifikasi citra medis [Undergraduate thesis, Universitas XYZ].
Repository Skripsi Pascasarjana.
```

**Export ke Citation Manager:**
- Klik tombol "Export to RIS"
- File `.ris` akan terdownload
- Import ke Mendeley, Zotero, atau EndNote

---

## Keamanan & Privacy

**Sistem ini AMAN karena:**

✅ **Data Terenkripsi** - Password dan data sensitif dienkripsi
✅ **Privacy Terjaga** - IP address di-hash, tidak menyimpan data pribadi
✅ **File Aman** - File PDF divalidasi, bebas virus
✅ **Akses Terkontrol** - Sistem embargo dan restricted access
✅ **Backup Rutin** - Data di-backup secara berkala

**Sesuai Standar:**
- GDPR compliant (privasi data)
- Tidak ada tracking cookies
- Statistik anonymized

---

## Bahasa

Sistem mendukung **2 bahasa:**
- 🇮🇩 **Bahasa Indonesia** (default)
- 🇬🇧 **English**

**Cara Ganti Bahasa:**
- Klik icon bendera di pojok kanan atas
- Pilih bahasa yang diinginkan
- Website akan berganti bahasa otomatis

**Konten Bilingual:**
- Judul thesis (Indonesia & English)
- Abstrak (Indonesia & English)
- Kata kunci (Indonesia & English)
- Interface website (Indonesia & English)

---

## Akses Mobile

Website **responsif** dan bisa diakses dari:
- 📱 Smartphone (Android/iOS)
- 💻 Laptop/Desktop
- 📱 Tablet

**Fitur Mobile:**
- Layout otomatis menyesuaikan ukuran layar
- Touch-friendly buttons
- Mobile PDF viewer
- Swipe gestures untuk navigasi

---

## FAQ (Pertanyaan Umum)

### Umum

**Q: Apakah gratis?**
A: Ya, akses sepenuhnya gratis untuk semua orang.

**Q: Perlu registrasi untuk download?**
A: Tidak, bisa langsung download tanpa login.

**Q: Format file apa yang didukung?**
A: Hanya PDF untuk saat ini.

**Q: Berapa maksimal ukuran file?**
A: 50 MB per file (bisa diubah oleh admin).

### Pencarian & Download

**Q: Thesis tidak muncul di pencarian, kenapa?**
A: Kemungkinan thesis masih berstatus DRAFT (belum dipublikasi oleh admin).

**Q: Tidak bisa download, kenapa?**
A: Cek apakah file di-embargo atau restricted. Lihat pesan error untuk detail.

**Q: Bagaimana cara download banyak thesis sekaligus?**
A: Saat ini belum support bulk download. Download satu per satu.

### Sitasi & Referensi

**Q: Format sitasi apa yang digunakan?**
A: APA 7th Edition (bisa copy langsung dari halaman detail).

**Q: Apakah bisa export ke Mendeley?**
A: Ya, klik "Export to RIS" lalu import ke Mendeley.

**Q: Bagaimana cara sitasi file yang di-embargo?**
A: Tetap bisa sitasi menggunakan metadata thesis (judul, penulis, tahun).

### Admin

**Q: Lupa password admin, bagaimana?**
A: Hubungi super admin untuk reset password.

**Q: Berapa lama proses approve thesis?**
A: Tergantung admin, biasanya 1-2 hari kerja.

**Q: Bisa ubah thesis yang sudah dipublish?**
A: Ya, admin bisa edit thesis kapan saja.

---

## Bantuan & Dukungan

### Butuh Bantuan?

**1. Baca Dokumentasi**
- [Panduan Pencarian](./guides/public-search-browse.md) - Untuk pencari thesis
- [Panduan Admin](./guides/admin-login.md) - Untuk administrator
- [Panduan Upload](./guides/thesis-upload.md) - Cara upload thesis
- [FAQ Lengkap](./guides/README.md) - Pertanyaan umum

**2. Kontak**

📧 **Email:** gusnaldikrist@gmail.com

---

## Dokumen Terkait

### Untuk Pengguna
- 📖 [Cara Mencari & Download Thesis](./guides/public-search-browse.md)
- 📊 [Panduan Statistik](./guides/statistics-dashboard.md)

### Untuk Admin
- 🔐 [Login & Keamanan](./guides/admin-login.md)
- 📤 [Upload Thesis](./guides/thesis-upload.md)
- 🔒 [Kelola Embargo](./guides/embargo-management.md)
- ⚙️ [Pengaturan Branding](./guides/system-branding.md)

### Untuk Developer
- 💻 [Technical Documentation](./api.md)
- 🗄️ [Database Schema](./database.md)
- 🚀 [Deployment Guide](./deployment.md)

---

## Tentang Versi Ini

**Versi Sistem:** 1.0
**Terakhir Diperbarui:** November 2025

**Fitur Terbaru:**
- ✅ Dashboard statistik lengkap
- ✅ Word cloud kata kunci
- ✅ Embargo otomatis
- ✅ Support 2 bahasa (ID/EN)
- ✅ Mobile responsive

**Yang Akan Datang:**
- 📧 Email notifications
- 🔔 Alert sistem
- 📱 Mobile app
- 🤖 AI recommendations
- 📊 Advanced analytics

---

**Terima kasih telah menggunakan Thesis Repository System!** 🎓
