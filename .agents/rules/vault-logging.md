# Vault Logging Rule — thesis-repo

Setiap kali menyelesaikan task atau sesi di proyek `thesis-repo` (SUAKA), agent WAJIB mencatat hasilnya ke Obsidian vault di folder:
`C:\vault\01-Projects\thesis-repo\`

> **Sumber kebenaran format**: file ini. Konvensi umum vault: `C:\vault\AGENTS.md`.

## File Target & Format:

### 1. Session Log (`C:\vault\01-Projects\thesis-repo\session-log.md`)
Tambahkan entry terbaru di bagian file yang relevan, format:
```markdown
### [YYYY-MM-DD HH:MM] — [Ringkasan 1 Baris Task]

**Task:** [Apa yang diminta user]
**Hasil:** [Apa yang berhasil dikerjakan]
**Files changed:** [Daftar file yang dibuat/diubah]
**Blocker:** [Jika ada kendala / -]
**Next:** [Langkah lanjutan yang disarankan / -]
```

### 2. Changelog (`C:\vault\01-Projects\thesis-repo\changelog.md`)
Tambahkan 1 baris riwayat perubahan:
```markdown
- [YYYY-MM-DD] `[feat/fix/refactor/docs]` — [Deskripsi ringkas perubahan + commit hash jika ada]
```

### 3. Decisions Log (`C:\vault\01-Projects\thesis-repo\decisions.md`)
HANYA jika ada keputusan teknis/arsitektur/desain baru (format ADR):
```markdown
### ADR-XXX: [Judul Keputusan]
- **Status**: Accepted
- **Tanggal**: YYYY-MM-DD
- **Konteks**: [Masalah yang dihadapi]
- **Keputusan**: [Solusi yang dipilih]
- **Alasan**: [Mengapa memilih opsi ini dibanding alternatif lain]
- **Dampak**: [Konsekuensi teknis/arsitektur]
```

### 4. Index / Hub (`C:\vault\01-Projects\thesis-repo\index.md`)
Ringkasan proyek menjadi hub utama (BUKAN `spec.md`). Seluruh dokumen pendukung menunjuk balik ke `index.md`.

## Aturan:
- Wajib setelah task yang menghasilkan perubahan file kode/konfigurasi/dokumen. Task read-only (investigasi, review, brainstorming) tidak wajib.
- Tulis ringkas, padat, dan jelas (HANYA ringkasan poin penting, JANGAN copy-paste full transcript percakapan mentah).
- Gunakan wikilink `[[...]]`, frontmatter YAML wajib pada note baru, hub = `index.md`.
