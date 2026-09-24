# Code Style Guidelines — thesis-repo

- **JavaScript / Node.js**: ES Modules (`import`/`export`), 2-space indent, `const`/`let`, hindari `var`.
- **EJS Views**: Gunakan layout standar `views/layouts/main.ejs`. Gunakan helper translasi `t('key', 'Fallback')` bila tersedia.
- **Tailwind CSS & Styling**:
  - Ikuti `DESIGN.md`: Palet Slate (`slate-900`, `slate-600`, `slate-200`) dan Indigo (`indigo-600`, `indigo-50`).
  - Seluruh angka metrik, tanggal, NIM, counter facet wajib menggunakan kelas `tabular-nums`.
  - Hindari inline style dan hex color acak di luar token desain.
- **Prisma**: Gunakan relasi Prisma secara efisien, gunakan pagination untuk list query besar.
- **Comments**: Tulis komentar ringkas hanya pada logika bisnis/keamanan yang kompleks.
