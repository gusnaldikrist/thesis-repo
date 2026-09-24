# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users & Authentication Model

- **Publik / Tamu (Mahasiswa, Dosen, Peneliti Luar) [100% ANONIM / GUEST]**:
  - **TIDAK MEMILIKI AKUN & TIDAK PERLU LOGIN**: Sistem ini murni portal akses terbuka publik tanpa fitur registrasi mandiri.
  - Kebutuhan: Pencarian literatur cepat, penjelajahan katalog (fakultas/tahun/metodologi), membaca abstrak dwibahasa, mengunduh PDF berkas publik, dan menyalin sitasi (APA 7th/BibTeX). Jika butuh berkas embargo, mengajukan permohonan ke petugas sirkulasi perpustakaan kampus.
- **Pustakawan & Administrator (`ADMIN` & `SUPER_ADMIN`) [SATU-SATUNYA AKUN LOGIN]**:
  - Pengguna internal perpustakaan yang mengelola kurasi naskah (`DRAFT` → `APPROVED` → `PUBLISHED`), mengatur masa embargo berkas, mengelola master data, dan pemeliharaan backup/restore.
  - Akses masuk (*login*) bersifat administratif internal dan tidak diekspos di navbar publik demi alasan keamanan.


## Product Purpose

SUAKA (Sistem Unggah-Akses Karya Akademik) adalah repositori institusi mandiri perguruan tinggi yang dirancang untuk mengarsipkan, mengamankan, mempublikasikan, dan menyebarluaskan karya akhir/skripsi mahasiswa secara terstruktur, terpercaya, dan terhubung dengan ekosistem rujukan nasional (RAMA BRIN).

## Positioning

Berbeda dari perangkat lunak repositori monolitik klasik yang kaku dan lambat (seperti DSpace atau EPrints konvensional), SUAKA menawarkan repositori berbasis Server-Side Rendered (SSR) modern yang cepat, mandiri, tanpa dependensi CDN luar, dilengkapi analitik tren metodologi visual, sistem kontrol akses berjenjang (Public, Embargoed, Restricted) dengan audit otomatis, serta kepatuhan penuh pada protokol OAI-PMH v2.0 untuk agregasi nasional.

## Operating Context

- Digunakan oleh sivitas akademika melalui berbagai perangkat: PC/katalog terminal perpustakaan kampus, laptop pribadi mahasiswa, dan peramban ponsel pintar (*mobile web*).
- Berjalan di lingkungan produksi Linux VPS (Ubuntu + PM2 + Node.js 24) dengan database PostgreSQL 16 dan Redis cache, serta replikasi staging lokal di Windows WSL2.
- Mengelola ribuan berkas dokumen naskah tugas akhir (Cover, Bab 1–5, Daftar Pustaka, Lampiran) dengan integritas checksum SHA-256.

## Capabilities and Constraints

- **Integritas Data Mutlak (*Zero Schema Breakage*)**: Seluruh pembaruan antarmuka dilarang mengubah skema Prisma atau merusak 447 data skripsi terverifikasi dan 3.328 berkas fisik PDF di penyimpanan.
- **Kemandirian Aset (*Zero External CDN*)**: Seluruh aset CSS (Tailwind minified build), ikon (Lucide lokal), pustaka interaktivitas (Alpine.js), komponen tampilan PDF (PDF.js lokal), dan grafik (Chart.js) tersaji 100% dari direktori lokal (`/vendor` dan `/fonts`).
- **Keamanan & Privasi**: Proteksi akses langsung berkas via *route guard* 404, perlindungan mutasi data via CSRF token (*header & body*), rate limiting administratif, dan Content Security Policy (CSP) ketat via Helmet.
- **Standar Eksternal**: Endpoint OAI-PMH v2.0 (`/oai`) mendukung 6 kata kerja standar metadata Dublin Core untuk interoperabilitas repositori nasional.

## Brand Commitments

- **Nama Resmi**: SUAKA — Sistem Unggah-Akses Karya Akademik.
- **Identitas Visual**: *Modern Academic Editorial* — mencerminkan prestise akademik, ketelitian ilmiah, struktur tajam, dan keterbacaan tinggi tanpa elemen dekoratif berlebihan.
- **Aset Identitas**: Menggunakan logo institusi resmi yang tersimpan pada `public/uploads/branding/`.
- **Bahasa**: Antarmuka primer menggunakan Bahasa Indonesia baku yang lugas dan berstandar akademik, dengan dukungan metadata dan abstrak Bahasa Inggris.

## Evidence on Hand

- Database riil terisi: 447 karya skripsi berstatus `APPROVED` lintas fakultas dan program studi.
- 3.328 dokumen PDF tugas akhir nyata di `public/uploads/theses/temp/` siap diakses dan dipulihkan.
- Font resmi berkarakter bersih: *Inter Variable Font* (`public/fonts/inter-latin-var.woff2`) terpasang lokal.

## Product Principles

1. **Speed to Content**: Akses ke teks abstrak dan dokumen naskah skripsi harus menjadi tujuan utama, tanpa halangan hierarki menu yang berbelit atau pop-up yang mengganggu.
2. **Scholarly Authority**: Tampilan antarmuka harus memancarkan wibawa dan kerapian institusi akademis melalui tipografi berdisiplin tinggi, spasi terukur, dan kontras yang nyaman bagi mata.
3. **Data Integrity First**: Antarmuka mencerminkan status akses dokumen (Publik, Embargo, atau Terbatas) secara transparan dan jujur, tanpa membingungkan mahasiswa ataupun pengunjung umum.
4. **Resilient & Offline-Ready**: Setiap halaman harus dapat dimuat dengan andal dan cepat tanpa ketergantungan pada jaringan luar/CDN pihak ketiga.

## Accessibility & Inclusion

- Rasio kontras teks terhadap latar belakang wajib memenuhi standar WCAG AA (minimal 4.5:1 untuk teks normal).
- Komponen interaktif (pencarian, navigasi, drawer berkas) dapat dioperasikan penuh melalui keyboard dan memiliki fokus visual yang jelas.
- Dokumen naskah dan abstrak ditata dengan lebar baris optimal (`max-w-prose`) dan perataan teks rata kanan-kiri yang tertata rapi (*justified*) untuk kenyamanan pembacaan teks panjang.
