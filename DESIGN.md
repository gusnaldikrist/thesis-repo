---
name: SUAKA
description: Classical Academic Repository Design Foundation (Incumbent System Reference)
colors:
  primary: "#0f172a"
  primary-light: "#1e293b"
  accent: "#4f46e5"
  accent-hover: "#4338ca"
  accent-light: "#eef2ff"
  accent-blue: "#2563eb"
  accent-blue-hover: "#1d4ed8"
  neutral-bg: "#f8fafc"
  neutral-surface: "#ffffff"
  neutral-subtle: "#f1f5f9"
  border: "#e2e8f0"
  border-strong: "#cbd5e1"
  text-main: "#0f172a"
  text-body: "#334155"
  text-muted: "#64748b"
  text-faint: "#94a3b8"
  status-public: "#059669"
  status-public-bg: "#ecfdf5"
  status-embargo: "#d97706"
  status-embargo-bg: "#fffbeb"
  status-restricted: "#e11d48"
  status-restricted-bg: "#fff1f2"
typography:
  display:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "clamp(2rem, 4vw, 2.5rem)"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "normal"
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.05em"
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "12px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  xxl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.neutral-surface}"
    rounded: "{rounded.lg}"
    padding: "10px 20px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  card-repository:
    backgroundColor: "{colors.neutral-surface}"
    rounded: "{rounded.lg}"
    padding: "24px"
  badge-public:
    backgroundColor: "{colors.status-public-bg}"
    textColor: "{colors.status-public}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
  badge-embargo:
    backgroundColor: "{colors.status-embargo-bg}"
    textColor: "{colors.status-embargo}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
  badge-restricted:
    backgroundColor: "{colors.status-restricted-bg}"
    textColor: "{colors.status-restricted}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
---

# Fondasi Desain Repositori Ilmiah SUAKA (Incumbent Design System)

Dokumen ini adalah **acuan tunggal (*single source of truth*)** untuk seluruh proses penyempurnaan (*polish*) antarmuka SUAKA. Sistem ini diekstraksi langsung dari struktur visual asli yang sudah berjalan, dengan tujuan mempertahankan identitas autentik repositori kampus, meningkatkan kenyamanan baca, dan memperkuat keterbacaan data akademik tanpa merombak tata letak asli.

---

## 1. Prinsip Filosofi Desain

1. **Institusional, Tenang, dan Fungsional**:
   - Menghindari tren visual yang cepat usang (*gimmick*, Bento grid acak, efek melayang berlebihan).
   - Mengutamakan keterbacaan teks naskah akademik panjang, perataan data tabular, dan kecepatan pencarian.
2. **Refinement Preserves, Polish Elevates**:
   - Mempertahankan tata letak asli yang telah familiar bagi sivitas akademika.
   - Menyempurnakan kontras, ritme tipografi, konsistensi sudut (*border-radius*), dan kerapian status akses dokumen.
3. **Keterbukaan Akses & Status Dokumen yang Transparan**:
   - Setiap berkas skripsi harus menunjukkan status keterbacaan yang lugas: Terbuka (Publik), Embargo, atau Akses Terbatas.

---

## 2. Palet Warna & Semantik

| Token | Nilai Hex / Tailwind | Penggunaan Utama |
|---|---|---|
| **Canvas Background** | `#f8fafc` (`slate-50`) | Latar dasar halaman agar mata tidak cepat lelah |
| **Card Surface** | `#ffffff` (`white`) | Permukaan kartu naskah, panel detail, modal |
| **Subtle Surface** | `#f1f5f9` (`slate-100`) | Latar belakang input form, header tabel, chip tag |
| **Border / Divider** | `#e2e8f0` (`slate-200`) | Garis pemisah 1px yang tenang dan konsisten |
| **Border Strong** | `#cbd5e1` (`slate-300`) | Garis batas input aktif atau elemen fokus |
| **Teks Utama** | `#0f172a` (`slate-900`) | Judul, nama naskah, heading |
| **Teks Bodi** | `#334155` (`slate-700`) | Paragraf abstrak, deskripsi |
| **Teks Pendukung** | `#64748b` (`slate-500`) | Metadata (NIM, NIDN, tanggal, departemen) |
| **Accent / Brand** | `#4f46e5` (`indigo-600`) | Tombol cari, aksen identitas utama repositori |
| **Action Accent** | `#2563eb` (`blue-600`) | Tautan naskah, tombol unduh dokumen |
| **Status Publik** | `#059669` / `#ecfdf5` | Berkas bebas unduh (Open Access) |
| **Status Embargo** | `#d97706` / `#fffbeb` | Berkas berjangka waktu embargo |
| **Status Terbatas** | `#e11d48` / `#fff1f2` | Berkas tertutup / butuh izin sirkulasi |

---

## 3. Tipografi & Ikonografi

- **Keluarga Font**: `Inter, system-ui, sans-serif` (terpasang lokal di `/fonts/inter.css`).
- **Ikonografi**: `Lucide Icons` (terpasang lokal via `/vendor/lucide.min.js`).
- **Skala Ukuran**:
  - `Display` (`text-3xl` s.d. `text-4xl`, `font-bold`): Judul hero di halaman beranda.
  - `Headline` (`text-2xl`, `font-semibold`): Judul karya skripsi di halaman detail.
  - `Title` (`text-base` s.d. `text-lg`, `font-semibold`): Judul kartu naskah pada grid beranda/pencarian.
  - `Body` (`text-sm` s.d. `text-base`, `font-normal`, `leading-relaxed`): Abstrak naskah.
  - `Caption` (`text-xs` s.d. `text-sm`, `font-medium`): NIM, tahun, program studi.
- **Angka Tabular**: Seluruh angka metrik dan statistik wajib menggunakan kelas `tabular-nums` agar sejajar rapi.

---

## 4. Standar Bentuk & Spacing

- **Radius Kartu & Kontainer**: `rounded-lg` (8px) standar di seluruh kartu naskah dan panel form.
- **Radius Tombol**: `rounded-lg` (8px) untuk tombol navigasi dan form input.
- **Radius Badge / Tag**: `rounded-full` khusus untuk chip status akses dan kata kunci.
- **Elevasi**: Menghindari bayangan tebal. Hanya gunakan `border border-slate-200` halus dengan `hover:border-slate-300` dan `hover:shadow-sm` saat interaksi pointer.

---

## 5. Komponen Utama (Blueprint Acuan Polish)

### A. Navbar & Header Shell
- Latar putih murni (`bg-white`), batas bawah tipis (`border-b border-slate-200`), sticky top.
- Logo institusi di kiri, navigasi berjarak konsisten di tengah, dan tombol aksi/masuk di kanan.

### B. Kotak Pencarian Hero
- Input terpusat dengan ikon pencarian Lucide di kiri, tombol *Submit* terintegrasi di kanan, dan strip 3 metrik cepat (Total Skripsi, Fakultas, Departemen) yang dipisahkan garis vertikal halus.

### C. Kartu Naskah (Thesis Card Grid)
- Layout 3-kolom di desktop (`grid gap-6 md:grid-cols-2 lg:grid-cols-3`).
- Kartu putih `rounded-lg border border-slate-200 p-6`, departemen di atas, judul naskah maksimal 2 baris (`line-clamp-2`), cuplikan abstrak maksimal 3 baris (`line-clamp-3`), dan baris metadata penulis + tahun di bawah.

### D. Dossier Detail Skripsi
- Tata letak 2 kolom asli: Kolom kiri untuk metadata penulis, dewan pembimbing, dan kotak sitasi APA; Kolom kanan untuk teks naskah abstrak lengkap dan laci unduh berkas per bab.
- Daftar berkas menampilkan format file, nama berkas asli, ukuran nyata, dan badge status akses (Publik vs Embargo).

---

## 6. Aturan Disiplin (Anti-Patterns / Banned)

- ❌ **Dilarang memasukkan Bento Grid asimetris** yang mengubah tata letak asli aplikasi.
- ❌ **Dilarang menggunakan gradien warna** dekoratif yang tidak fungsional.
- ❌ **Dilarang memakai ukuran font di luar skala Tailwind** (seperti `text-[10px]` atau `text-[11px]`).
- ❌ **Dilarang menggunakan teks abu-abu redup di atas latar belakang berwarna**.
