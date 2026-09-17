import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import fs from "fs";
import path from "path";
import {
  createMockRequest,
  createMockResponse,
} from "../helpers/testHelpers.js";
import prisma from "../../src/config/database.js";
import * as adminThesisController from "../../src/controllers/adminThesisController.js";
import * as embargoController from "../../src/controllers/embargoController.js";

describe("Admin Thesis Workflow Suite (Fase 5 Ponytail & Security Guard)", () => {
  const thesisViews = [
    "views/admin/theses/index.ejs",
    "views/admin/theses/create.ejs",
    "views/admin/theses/files.ejs",
    "views/admin/embargo-report.ejs",
    "views/admin/review/index.ejs",
    "views/admin/review/show.ejs",
  ];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("1. Template Guard & DESIGN.md Conformance", () => {
    it("should have ZERO inline <style> tags across all thesis, embargo, and review templates", () => {
      thesisViews.forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        const styleTagMatches = content.match(/<style\b[^>]*>([\s\S]*?)<\/style>/gi);
        expect(styleTagMatches).toBeNull();
      });
    });

    it("should have ZERO forbidden gradients (bg-gradient-to-*) across all thesis templates", () => {
      thesisViews.forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toMatch(/bg-gradient-to-[trbl]+/i);
      });
    });

    it("should have ZERO rounded-3xl classes across thesis and embargo templates", () => {
      [
        "views/admin/theses/index.ejs",
        "views/admin/theses/create.ejs",
        "views/admin/theses/files.ejs",
        "views/admin/embargo-report.ejs",
      ].forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toContain("rounded-3xl");
      });
    });

    it("should have ZERO rounded-2xl classes in core active views (theses and embargo)", () => {
      [
        "views/admin/theses/index.ejs",
        "views/admin/theses/create.ejs",
        "views/admin/theses/files.ejs",
        "views/admin/embargo-report.ejs",
      ].forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toContain("rounded-2xl");
      });
    });

    it("should use tabular-nums on numeric, count, and date elements across active views", () => {
      [
        "views/admin/theses/index.ejs",
        "views/admin/theses/files.ejs",
        "views/admin/embargo-report.ejs",
      ].forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).toContain("tabular-nums");
      });
    });
  });

  describe("2. Admin Thesis Controller Workflow Guards", () => {
    it("should reject publish action when thesis has no associated documents", async () => {
      const req = createMockRequest();
      req.params = { id: "thesis-without-files-id" };
      req.session = { flash: {} };
      const res = createMockResponse();

      jest.spyOn(prisma.thesis, "findUnique").mockResolvedValueOnce({
        id: "thesis-without-files-id",
        status: "DRAFT",
        files: [],
      });

      await adminThesisController.publish(req, res);

      expect(req.session.flash.error).toMatch(/at least one thesis document/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/theses/thesis-without-files-id/files");
    });

    it("should reject publish action when a document has an empty label or missing file source", async () => {
      const req = createMockRequest();
      req.params = { id: "thesis-invalid-file-id" };
      req.session = { flash: {} };
      const res = createMockResponse();

      jest.spyOn(prisma.thesis, "findUnique").mockResolvedValueOnce({
        id: "thesis-invalid-file-id",
        status: "DRAFT",
        files: [
          {
            id: "file-1",
            label: "   ",
            filePath: "uploads/doc.pdf",
            accessLevel: "PUBLIC",
          },
        ],
      });

      await adminThesisController.publish(req, res);

      expect(req.session.flash.error).toMatch(/missing a name|review the documents/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/theses/thesis-invalid-file-id/files");
    });

    it("should successfully approve and publish a valid thesis with documents", async () => {
      const req = createMockRequest();
      req.params = { id: "thesis-valid-id" };
      req.user = { id: "admin-user-id" };
      req.session = { flash: {} };
      const res = createMockResponse();

      jest.spyOn(prisma.thesis, "findUnique").mockResolvedValueOnce({
        id: "thesis-valid-id",
        status: "DRAFT",
        submittedAt: new Date(),
        files: [
          {
            id: "file-valid-1",
            label: "Full Text",
            filePath: "uploads/thesis.pdf",
            accessLevel: "PUBLIC",
            isExternal: false,
          },
        ],
      });

      jest.spyOn(prisma.thesis, "update").mockResolvedValueOnce({
        id: "thesis-valid-id",
        status: "APPROVED",
      });

      await adminThesisController.publish(req, res);

      expect(prisma.thesis.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "thesis-valid-id" },
          data: expect.objectContaining({
            status: "APPROVED",
            reviewedById: "admin-user-id",
          }),
        })
      );
      expect(req.session.flash.success).toMatch(/published successfully/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/theses/thesis-valid-id/files");
    });

    it("should distinguish republishing an already approved thesis", async () => {
      const req = createMockRequest();
      req.params = { id: "thesis-approved-id" };
      req.user = { id: "admin-user-id" };
      req.session = { flash: {} };
      const res = createMockResponse();

      jest.spyOn(prisma.thesis, "findUnique").mockResolvedValueOnce({
        id: "thesis-approved-id",
        status: "APPROVED",
        submittedAt: new Date(),
        files: [
          {
            id: "file-valid-1",
            label: "Full Text",
            filePath: "uploads/thesis.pdf",
            accessLevel: "PUBLIC",
            isExternal: false,
          },
        ],
      });

      jest.spyOn(prisma.thesis, "update").mockResolvedValueOnce({
        id: "thesis-approved-id",
        status: "APPROVED",
      });

      await adminThesisController.publish(req, res);

      expect(req.session.flash.success).toMatch(/publication updated successfully/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/theses/thesis-approved-id/files");
    });
  });

  describe("3. Embargo Controller Guards & Actions", () => {
    it("should reject releaseSingle when fileId fails Zod schema validation", async () => {
      const req = createMockRequest();
      req.params = { fileId: "   " };
      req.session = { flash: {} };
      const res = createMockResponse();
      const next = jest.fn();

      await embargoController.releaseSingle(req, res, next);

      expect(req.session.flash.error).toMatch(/invalid file identifier/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/embargo/report");
    });

    it("should successfully release single embargoed file when id is valid", async () => {
      const req = createMockRequest();
      req.params = { fileId: "file-embargo-123" };
      req.user = { id: "admin-1", email: "admin@example.com", role: "ADMIN" };
      req.session = { flash: {} };
      const res = createMockResponse();
      const next = jest.fn();

      jest.spyOn(prisma.thesisFile, "findUnique").mockResolvedValueOnce({
        id: "file-embargo-123",
        accessLevel: "RESTRICTED",
      });

      jest.spyOn(prisma.thesisFile, "update").mockResolvedValueOnce({
        id: "file-embargo-123",
        thesisId: "thesis-1",
        fileType: "CHAPTER_1",
        accessLevel: "PUBLIC",
        embargoUntil: null,
        embargoReason: null,
      });

      if (prisma.auditLog?.create) {
        jest.spyOn(prisma.auditLog, "create").mockResolvedValueOnce({});
      }

      await embargoController.releaseSingle(req, res, next);

      expect(prisma.thesisFile.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "file-embargo-123" },
          data: expect.objectContaining({
            accessLevel: "PUBLIC",
            embargoUntil: null,
          }),
        })
      );
      expect(req.session.flash.success).toMatch(/embargo released for the selected file/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/embargo/report");
    });

    it("should successfully handle bulk release when no files are expired", async () => {
      const req = createMockRequest();
      req.user = { id: "superadmin-1", email: "super@example.com", role: "SUPER_ADMIN" };
      req.session = { flash: {} };
      const res = createMockResponse();
      const next = jest.fn();

      jest.spyOn(prisma, "$transaction").mockImplementationOnce(async (callback) => {
        return callback(prisma);
      });

      jest.spyOn(prisma.thesisFile, "findMany").mockResolvedValueOnce([]);

      if (prisma.auditLog?.create) {
        jest.spyOn(prisma.auditLog, "create").mockResolvedValueOnce({});
      }

      await embargoController.releaseExpired(req, res, next);

      expect(req.session.flash.info).toMatch(/no embargoed files were eligible/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/embargo/report");
    });

    it("should successfully handle bulk release of expired embargoes", async () => {
      const req = createMockRequest();
      req.user = { id: "superadmin-1", email: "super@example.com", role: "SUPER_ADMIN" };
      req.session = { flash: {} };
      const res = createMockResponse();
      const next = jest.fn();

      jest.spyOn(prisma, "$transaction").mockImplementationOnce(async (callback) => {
        return callback(prisma);
      });

      jest.spyOn(prisma.thesisFile, "findMany")
        .mockResolvedValueOnce([{ id: "file-exp-1" }, { id: "file-exp-2" }])
        .mockResolvedValueOnce([
          { id: "file-exp-1", thesisId: "t-1", fileType: "CHAPTER_1" },
          { id: "file-exp-2", thesisId: "t-2", fileType: "CHAPTER_2" },
        ]);

      jest.spyOn(prisma.thesisFile, "updateMany").mockResolvedValueOnce({ count: 2 });

      if (prisma.auditLog?.create) {
        jest.spyOn(prisma.auditLog, "create").mockResolvedValueOnce({});
      }

      await embargoController.releaseExpired(req, res, next);

      expect(req.session.flash.success).toMatch(/released 2 embargoed files/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/embargo/report");
    });
  });

  describe("4. Zero Breadcrumbs Conformance across admin/theses", () => {
    it("should have ZERO inline breadcrumb nav tags in all admin thesis views", () => {
      [
        "views/admin/theses/index.ejs",
        "views/admin/theses/create.ejs",
        "views/admin/theses/files.ejs",
        "views/admin/embargo-report.ejs"
      ].forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toMatch(/<nav[^>]*aria-label=["']Breadcrumb["']/i);
      });
    });

    it("should pass empty breadcrumbs array [] from embargoController.report", async () => {
      const req = createMockRequest();
      req.query = { page: "1" };
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      jest.spyOn(prisma.thesisFile, "findMany").mockResolvedValueOnce([]);

      await embargoController.report(req, res, next);
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/embargo-report",
        expect.objectContaining({ breadcrumbs: [] }),
        "layouts/admin"
      );
    });

    it("should pass empty breadcrumbs array [] from adminThesisController index, create, files, and edit methods", async () => {
      const req = createMockRequest();
      req.user = { id: "admin-1", username: "admin01", role: "ADMIN" };
      req.params = { id: "thesis-123" };
      const next = jest.fn();

      // 1. index
      const resIndex = createMockResponse();
      resIndex.renderWithLayout = jest.fn();
      jest.spyOn(prisma.thesis, "count").mockResolvedValueOnce(0);
      jest.spyOn(prisma.thesis, "findMany").mockResolvedValueOnce([]);
      await adminThesisController.index(req, resIndex, next);
      expect(resIndex.renderWithLayout).toHaveBeenCalledWith(
        "admin/theses/index",
        expect.objectContaining({ breadcrumbs: [] }),
        "layouts/admin"
      );

      // 2. create
      const resCreate = createMockResponse();
      resCreate.renderWithLayout = jest.fn();
      jest.spyOn(prisma.faculty, "findMany").mockResolvedValueOnce([]);
      jest.spyOn(prisma.lecturer, "findMany").mockResolvedValueOnce([]);
      jest.spyOn(prisma.researchMethod, "findMany").mockResolvedValueOnce([]);
      await adminThesisController.create(req, resCreate, next);
      expect(resCreate.renderWithLayout).toHaveBeenCalledWith(
        "admin/theses/create",
        expect.objectContaining({ breadcrumbs: [] }),
        "layouts/admin"
      );

      // 3. files
      const resFiles = createMockResponse();
      resFiles.renderWithLayout = jest.fn();
      jest.spyOn(prisma.thesis, "findUnique").mockResolvedValueOnce({
        id: "thesis-123",
        title: "Test Thesis",
        status: "DRAFT",
        department: null,
        submitter: null,
        files: []
      });
      await adminThesisController.files(req, resFiles, next);
      expect(resFiles.renderWithLayout).toHaveBeenCalledWith(
        "admin/theses/files",
        expect.objectContaining({ breadcrumbs: [] }),
        "layouts/admin"
      );

      // 4. edit
      const resEdit = createMockResponse();
      resEdit.renderWithLayout = jest.fn();
      jest.spyOn(prisma.thesis, "findUnique").mockResolvedValueOnce({
        id: "thesis-123",
        title: "Test Thesis",
        status: "DRAFT",
        department: null,
        submitter: null
      });
      jest.spyOn(prisma.faculty, "findMany").mockResolvedValueOnce([]);
      jest.spyOn(prisma.lecturer, "findMany").mockResolvedValueOnce([]);
      jest.spyOn(prisma.researchMethod, "findMany").mockResolvedValueOnce([]);
      await adminThesisController.edit(req, resEdit, next);
      expect(resEdit.renderWithLayout).toHaveBeenCalledWith(
        "admin/theses/create",
        expect.objectContaining({ breadcrumbs: [] }),
        "layouts/admin"
      );
    });
  });

  describe("5. Thesis Management Clean Filter & Ponytail Conformance", () => {
    it("should eliminate status filter dropdown and dedicated status column from index.ejs", () => {
      const templatePath = path.resolve(process.cwd(), "views/admin/theses/index.ejs");
      const content = fs.readFileSync(templatePath, "utf-8");

      expect(content).not.toMatch(/id=["']status["']/i);
      expect(content).not.toMatch(/name=["']status["']/i);
      expect(content).not.toMatch(/<th[^>]*>\s*Status\s*<\/th>/i);
      expect(content).toMatch(/id=["']search["']/i);
      expect(content).toMatch(/name=["']search["']/i);
    });

    it("should not pass statusOptions or filterStatus from adminThesisController.index", async () => {
      const req = createMockRequest();
      req.query = { search: "machine learning", page: "1" };
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      jest.spyOn(prisma.thesis, "findMany").mockResolvedValueOnce([]);
      jest.spyOn(prisma.thesis, "count").mockResolvedValueOnce(0).mockResolvedValueOnce(447);

      await adminThesisController.index(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/theses/index",
        expect.objectContaining({
          searchTerm: "machine learning",
          breadcrumbs: [],
          totalTheses: 447
        }),
        "layouts/admin"
      );

      const renderData = res.renderWithLayout.mock.calls[0][1];
      expect(renderData.statusOptions).toBeUndefined();
      expect(renderData.filterStatus).toBeUndefined();
    });
  });

  describe("6. Embargo Management Search & Ponytail Conformance", () => {
    it("should filter embargo records by title, author, or studentId when search param is supplied", async () => {
      const req = createMockRequest();
      req.query = { search: "Budi", page: "1" };
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      jest.spyOn(prisma.thesisFile, "findMany").mockResolvedValueOnce([
        {
          id: "file-1",
          fileType: "FULL_TEXT",
          label: "Full Text",
          accessLevel: "RESTRICTED",
          embargoUntil: new Date("2027-01-01"),
          thesis: {
            id: "thesis-1",
            title: "Sistem Informasi Manajemen Perpustakaan",
            titleEn: "Library Management System",
            authorName: "Budi Santoso",
            studentId: "12345678",
            graduationYear: 2024,
            department: { name: "Informatika", faculty: { name: "Teknik" } }
          }
        },
        {
          id: "file-2",
          fileType: "FULL_TEXT",
          label: "Full Text",
          accessLevel: "RESTRICTED",
          embargoUntil: new Date("2027-01-01"),
          thesis: {
            id: "thesis-2",
            title: "Pengenalan Pola Citra",
            titleEn: "Pattern Recognition",
            authorName: "Siti Aminah",
            studentId: "87654321",
            graduationYear: 2024,
            department: { name: "Informatika", faculty: { name: "Teknik" } }
          }
        }
      ]);

      await embargoController.report(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/embargo-report",
        expect.objectContaining({
          searchTerm: "Budi",
          embargoedFiles: expect.arrayContaining([
            expect.objectContaining({ authorName: "Budi Santoso" })
          ]),
          pagination: expect.objectContaining({
            total: 1
          })
        }),
        "layouts/admin"
      );

      const renderCall = res.renderWithLayout.mock.calls[0][1];
      expect(renderCall.embargoedFiles.length).toBe(1);
      expect(renderCall.embargoedFiles[0].authorName).toBe("Budi Santoso");
    });

    it("should conform views/admin/embargo-report.ejs to Ponytail clean standards", () => {
      const templatePath = path.resolve(process.cwd(), "views/admin/embargo-report.ejs");
      const content = fs.readFileSync(templatePath, "utf-8");

      // Search bar present
      expect(content).toMatch(/name=["']search["']/i);
      expect(content).toMatch(/id=["']search["']/i);

      // Title link ergonomics present
      expect(content).toMatch(/href=["']\/admin\/theses\/<%= file\.thesisId %>\/files["']/);

      // Bloat removed: No developer cron expression string or node-cron missing notice
      expect(content).not.toMatch(/node-cron is not installed/i);
      expect(content).not.toMatch(/Cron expression:/i);
      expect(content).not.toMatch(/View Thesis/i);

      // Release-expired bulk action form present
      expect(content).toMatch(/action=["']\/admin\/embargo\/release-expired["']/);

      // Raw inline SVGs removed and standardized to Lucide icons
      expect(content).not.toMatch(/<svg\b[^>]*>/i);
      expect(content).toContain('data-lucide="chevron-left"');
      expect(content).toContain('data-lucide="chevron-right"');
      expect(content).toContain('data-lucide="x"');
    });
  });
});

