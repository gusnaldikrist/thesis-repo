# Workflow: New Feature / UI Polish — thesis-repo

1. **Brainstorming & Klarifikasi**: Pahami intent pengguna dan batasan sistem (ingat: publik = 100% anonim guest).
2. **Implementation Plan**: Buat rencana terukur sebelum melakukan perubahan besar.
3. **Eksekusi Bertahap (Surgical)**: Terapkan perubahan ke kode asli dengan pendekatan minimal diff / anti-overengineering.
4. **Verifikasi Otomatis**:
   - Jalankan `npm run build:css` (rebuild Tailwind).
   - Jalankan `npm test` (55/55 test suites wajib passing).
5. **Review & Konfirmasi**: Tampilkan hasil perubahan kepada pengguna sebelum meminta persetujuan commit.
6. **Logging ke Vault**: Catat ringkasan hasil kerja ke `C:\vault\01-Projects\thesis-repo\session-log.md` dan `changelog.md`.
