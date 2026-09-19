import { describe, it, expect } from "@jest/globals";
import fs from "fs";
import path from "path";
import ejs from "ejs";

const enLocales = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), "src/locales/en.json"), "utf-8")
);
const idLocales = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), "src/locales/id.json"), "utf-8")
);

function makeT(locales) {
  return function (key, fallback, vars = {}) {
    const parts = key.split(".");
    let curr = locales;
    for (const p of parts) {
      if (!curr || typeof curr !== "object") {
        curr = undefined;
        break;
      }
      curr = curr[p];
    }
    let res = typeof curr === "string" ? curr : fallback || key;
    if (vars && typeof vars === "object") {
      Object.entries(vars).forEach(([k, v]) => {
        res = res.replace(new RegExp(`{{${k}}}`, "g"), String(v ?? ""));
      });
    }
    return res;
  };
}

describe("Admin Backup Management Suite (i18n & Template Guard)", () => {
  const backupViewPath = path.resolve(process.cwd(), "views/admin/backups/index.ejs");
  const backupViewContent = fs.readFileSync(backupViewPath, "utf-8");

  const mockBackups = [
    {
      id: "backup-1",
      backupType: "FULL",
      status: "COMPLETED",
      fileSizeFormatted: "25.4 MB",
      filePath: "/backups/backup-1.tar.gz",
      createdAt: "2026-03-15T10:30:00.000Z",
      triggeredBy: {
        id: "admin-1",
        name: "Admin Perpustakaan",
        username: "adminperpus",
      },
    },
    {
      id: "backup-2",
      backupType: "DATABASE_ONLY",
      status: "IN_PROGRESS",
      fileSizeFormatted: "5.1 MB",
      filePath: null,
      createdAt: "2026-03-15T11:00:00.000Z",
      triggeredBy: null, // System
    },
    {
      id: "backup-3",
      backupType: "FILES_ONLY",
      status: "FAILED",
      fileSizeFormatted: "0 B",
      filePath: null,
      createdAt: "2026-03-15T11:15:00.000Z",
      triggeredBy: {
        id: "admin-2",
        name: null,
        username: "superadmin",
      },
    },
  ];

  const mockPagination = {
    page: 1,
    limit: 10,
    total: 3,
    totalPages: 2,
    hasPrev: false,
    hasNext: true,
  };

  const defaultFilters = {
    type: "",
    status: "",
    sortBy: "createdAt",
  };

  describe("1. Template Guard & DESIGN.md Conformance", () => {
    it("should have ZERO inline <style> tags in index.ejs", () => {
      const styleMatches = backupViewContent.match(/<style\b[^>]*>([\s\S]*?)<\/style>/gi);
      expect(styleMatches).toBeNull();
    });

    it("should have ZERO inline style attributes in index.ejs", () => {
      const inlineStyleMatches = backupViewContent.match(/\sstyle\s*=\s*["'][^"']*["']/gi);
      expect(inlineStyleMatches).toBeNull();
    });

    it("should have ZERO forbidden background gradients (bg-gradient-*, from-[color]-*, to-[color]-*)", () => {
      expect(backupViewContent).not.toMatch(/\bbg-gradient-/i);
      expect(backupViewContent).not.toMatch(/\b(?:from|to|via)-(?:slate|indigo|blue|emerald|rose|amber|violet|cyan|sky)-\d+/i);
    });

    it("should use tabular-nums on numeric elements (file size, timestamp, pagination)", () => {
      expect(backupViewContent).toContain("tabular-nums");
      const tabularMatches = backupViewContent.match(/tabular-nums/g) || [];
      expect(tabularMatches.length).toBeGreaterThanOrEqual(4);
    });

    it("should have ZERO raw static SVG tags (Lucide icons via data-lucide only)", () => {
      const svgMatches = backupViewContent.match(/<svg\b[^>]*>/gi) || [];
      expect(svgMatches.length).toBe(0);
      expect(backupViewContent).toContain("data-lucide");
    });
  });

  describe("2. Indonesian (id-ID) Localization", () => {
    it("should render Indonesian labels, headers, filter options, badges, and actions", () => {
      const html = ejs.render(backupViewContent, {
        backups: mockBackups,
        pagination: mockPagination,
        filters: defaultFilters,
        locale: "id",
        t: makeT(idLocales),
      });

      // Header & Actions
      expect(html).toContain("Backup");
      expect(html).toContain("Restore");
      expect(html).toContain("Buat, validasi, dan kelola cadangan");
      expect(html).toContain("Buat Cadangan");
      expect(html).toContain("Pulihkan dari Berkas");
      expect(html).toContain("Bersihkan Cadangan Lama");

      // Filter Toolbar
      expect(html).toContain("Filter");
      expect(html).toContain("Semua Jenis");
      expect(html).toContain("Cadangan Penuh");
      expect(html).toContain("Hanya Database");
      expect(html).toContain("Hanya Berkas");
      expect(html).toContain("Semua Status");
      expect(html).toContain("Selesai");
      expect(html).toContain("Gagal");
      expect(html).toContain("Sedang Berjalan");
      expect(html).toContain("Urutkan: Tanggal");
      expect(html).toContain("Urutkan: Ukuran");
      expect(html).toContain("Urutkan: Jenis");
      expect(html).toContain("Terapkan Filter");

      // Table Headers
      expect(html).toContain("Jenis");
      expect(html).toContain("Status");
      expect(html).toContain("Ukuran");
      expect(html).toContain("Dibuat");
      expect(html).toContain("Dipicu Oleh");
      expect(html).toContain("Aksi");

      // Row Badges & Data
      expect(html).toContain("Penuh");
      expect(html).toContain("Database");
      expect(html).toContain("Berkas");
      expect(html).toContain("Sistem");
      expect(html).toContain("Detail");
      expect(html).toContain("Unduh");
      expect(html).toContain("Pulihkan");

      // Pagination
      expect(html).toContain("Menampilkan");
      expect(html).toContain("cadangan");
      expect(html).toContain("Selanjutnya");

      // JS Confirmation & Feedback Strings
      expect(html).toContain("Bersihkan cadangan lama sesuai kebijakan retensi?");
      expect(html).toContain("Hapus cadangan ini secara permanen?");
    });

    it("should render Indonesian empty state when backups list is empty", () => {
      const html = ejs.render(backupViewContent, {
        backups: [],
        pagination: { page: 1, limit: 10, total: 0, totalPages: 0, hasPrev: false, hasNext: false },
        filters: defaultFilters,
        locale: "id",
        t: makeT(idLocales),
      });

      expect(html).toContain("Belum ada cadangan");
      expect(html).toContain("Buat cadangan pertama Anda untuk menyimpan salinan database dan berkas dengan aman.");
      expect(html).toContain("Buat Cadangan");
    });
  });

  describe("3. English (en-GB) Localization", () => {
    it("should render English labels, headers, filter options, badges, and actions", () => {
      const html = ejs.render(backupViewContent, {
        backups: mockBackups,
        pagination: { ...mockPagination, hasPrev: true, page: 2 },
        filters: { type: "FULL", status: "COMPLETED", sortBy: "createdAt" },
        locale: "en",
        t: makeT(enLocales),
      });

      // Header & Actions
      expect(html).toContain("Backup");
      expect(html).toContain("Restore");
      expect(html).toContain("Create, validate, and manage backups for the database and uploaded files.");
      expect(html).toContain("Create Backup");
      expect(html).toContain("Restore from File");
      expect(html).toContain("Cleanup Old");

      // Filter Toolbar
      expect(html).toContain("Filters");
      expect(html).toContain("All Types");
      expect(html).toContain("Full Backup");
      expect(html).toContain("Database Only");
      expect(html).toContain("Files Only");
      expect(html).toContain("All Statuses");
      expect(html).toContain("Completed");
      expect(html).toContain("Failed");
      expect(html).toContain("In Progress");
      expect(html).toContain("Sort: Date");
      expect(html).toContain("Sort: Size");
      expect(html).toContain("Sort: Type");
      expect(html).toContain("Apply Filters");
      expect(html).toContain("Reset");

      // Table Headers
      expect(html).toContain("Type");
      expect(html).toContain("Status");
      expect(html).toContain("Size");
      expect(html).toContain("Created");
      expect(html).toContain("Triggered By");
      expect(html).toContain("Actions");

      // Row Badges & Actions
      expect(html).toContain("Full");
      expect(html).toContain("Database");
      expect(html).toContain("Files");
      expect(html).toContain("System");
      expect(html).toContain("Detail");
      expect(html).toContain("Download");
      expect(html).toContain("Restore");

      // Pagination
      expect(html).toContain("Showing");
      expect(html).toContain("backups");
      expect(html).toContain("Previous");

      // JS Confirmation & Feedback Strings
      expect(html).toContain("Cleanup old backups according to retention policy?");
      expect(html).toContain("Delete this backup permanently? This action cannot be undone.");
    });

    it("should render English empty state when backups list is empty", () => {
      const html = ejs.render(backupViewContent, {
        backups: [],
        pagination: { page: 1, limit: 10, total: 0, totalPages: 0, hasPrev: false, hasNext: false },
        filters: defaultFilters,
        locale: "en",
        t: makeT(enLocales),
      });

      expect(html).toContain("No backups yet");
      expect(html).toContain("Create your first backup to safely store a snapshot of the database and files.");
      expect(html).toContain("Create Backup");
    });
  });
});
