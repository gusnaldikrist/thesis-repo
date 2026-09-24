# Git Convention — thesis-repo

- **Format Commit**: Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`).
- **Branching**: `feat/nama-fitur` (saat ini: `feat/ui-redesign`), `fix/nama-bug`.
- **Atomic Commits**: Satu commit untuk satu perubahan logis terverifikasi.
- **Safety Rule (Kritikal)**:
  - Tanpa persetujuan eksplisit pengguna, **JANGAN lakukan commit/push** (ADR-005).
  - Jangan lakukan force push ke branch utama (`main`/`master`).
  - Selalu pastikan verifikasi otomatis lolos sebelum commit (lihat `AGENTS.md` poin 2.6).
