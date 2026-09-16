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
});
