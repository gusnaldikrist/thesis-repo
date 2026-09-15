import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import fs from "fs";
import path from "path";
import {
  createMockRequest,
  createMockResponse,
} from "../helpers/testHelpers.js";
import prisma from "../../src/config/database.js";
import facultyController from "../../src/controllers/facultyController.js";
import departmentController from "../../src/controllers/departmentController.js";
import * as lecturerController from "../../src/controllers/lecturerController.js";
import researchMethodController from "../../src/controllers/researchMethodController.js";

describe("Admin Master Data Suite (Fase 3 Ponytail & DESIGN.md Guard)", () => {
  const masterDataViews = [
    "views/admin/faculties/index.ejs",
    "views/admin/faculties/form.ejs",
    "views/admin/departments/index.ejs",
    "views/admin/departments/form.ejs",
    "views/admin/lecturers/index.ejs",
    "views/admin/lecturers/form.ejs",
    "views/admin/research-methods/index.ejs",
    "views/admin/research-methods/form.ejs",
  ];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("1. Template Guard & DESIGN.md Conformance across Master Data Views", () => {
    it("should have ZERO inline <style> tags across all 8 master data templates", () => {
      masterDataViews.forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        const styleTagMatches = content.match(/<style\b[^>]*>([\s\S]*?)<\/style>/gi);
        expect(styleTagMatches).toBeNull();
      });
    });

    it("should have ZERO inline style='...' attributes across all 8 master data templates", () => {
      masterDataViews.forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        const inlineStyleMatches = content.match(/\bstyle\s*=\s*["'][^"']*["']/gi);
        expect(inlineStyleMatches).toBeNull();
      });
    });

    it("should have ZERO excessive corner radii (rounded-3xl, rounded-2xl) adhering to DESIGN.md", () => {
      masterDataViews.forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toMatch(/\brounded-3xl\b/);
        expect(content).not.toMatch(/\brounded-2xl\b/);
      });
    });

    it("should have ZERO forbidden gradients (bg-gradient-to-*) across all 8 templates", () => {
      masterDataViews.forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toMatch(/bg-gradient-to-[trbl]+/i);
      });
    });

    it("should include tabular-nums on all master data index views for numeric clarity", () => {
      const indexViews = [
        "views/admin/faculties/index.ejs",
        "views/admin/departments/index.ejs",
        "views/admin/lecturers/index.ejs",
        "views/admin/research-methods/index.ejs",
      ];

      indexViews.forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).toContain("tabular-nums");
      });
    });
  });

  describe("2. Controller Foreign Key Deletion Guards & Logic", () => {
    describe("facultyController.destroy", () => {
      it("should prevent deletion when faculty still has associated departments", async () => {
        const req = createMockRequest();
        req.params = { id: "fac-1" };
        req.session = { flash: {} };
        const res = createMockResponse();
        const next = jest.fn();

        jest.spyOn(prisma.faculty, "findUnique").mockResolvedValue({ id: "fac-1", name: "Fakultas Teknik" });
        jest.spyOn(prisma.department, "count").mockResolvedValue(3);
        const deleteSpy = jest.spyOn(prisma.faculty, "delete").mockResolvedValue({});

        await facultyController.destroy(req, res, next);

        expect(deleteSpy).not.toHaveBeenCalled();
        expect(req.session.flash.error).toMatch(/existing departments/i);
        expect(res.redirect).toHaveBeenCalledWith("/admin/faculties");
      });

      it("should successfully delete faculty when no associated departments exist", async () => {
        const req = createMockRequest();
        req.params = { id: "fac-2" };
        req.session = { flash: {} };
        const res = createMockResponse();
        const next = jest.fn();

        jest.spyOn(prisma.faculty, "findUnique").mockResolvedValue({ id: "fac-2", name: "Fakultas Hukum" });
        jest.spyOn(prisma.department, "count").mockResolvedValue(0);
        const deleteSpy = jest.spyOn(prisma.faculty, "delete").mockResolvedValue({ id: "fac-2" });

        await facultyController.destroy(req, res, next);

        expect(deleteSpy).toHaveBeenCalledWith({ where: { id: "fac-2" } });
        expect(req.session.flash.success).toMatch(/deleted successfully/i);
        expect(res.redirect).toHaveBeenCalledWith("/admin/faculties");
      });
    });

    describe("departmentController.destroy", () => {
      it("should prevent deletion when department still has associated theses", async () => {
        const req = createMockRequest();
        req.params = { id: "dept-1" };
        req.session = { flash: {} };
        const res = createMockResponse();
        const next = jest.fn();

        jest.spyOn(prisma.department, "findUnique").mockResolvedValue({ id: "dept-1", name: "Teknik Informatika" });
        jest.spyOn(prisma.thesis, "count").mockResolvedValue(42);
        const deleteSpy = jest.spyOn(prisma.department, "delete").mockResolvedValue({});

        await departmentController.destroy(req, res, next);

        expect(deleteSpy).not.toHaveBeenCalled();
        expect(req.session.flash.error).toMatch(/existing theses/i);
        expect(res.redirect).toHaveBeenCalledWith("/admin/departments");
      });

      it("should successfully delete department when no theses are linked", async () => {
        const req = createMockRequest();
        req.params = { id: "dept-2" };
        req.session = { flash: {} };
        const res = createMockResponse();
        const next = jest.fn();

        jest.spyOn(prisma.department, "findUnique").mockResolvedValue({ id: "dept-2", name: "Departemen Baru" });
        jest.spyOn(prisma.thesis, "count").mockResolvedValue(0);
        const deleteSpy = jest.spyOn(prisma.department, "delete").mockResolvedValue({ id: "dept-2" });

        await departmentController.destroy(req, res, next);

        expect(deleteSpy).toHaveBeenCalledWith({ where: { id: "dept-2" } });
        expect(req.session.flash.success).toMatch(/deleted successfully/i);
        expect(res.redirect).toHaveBeenCalledWith("/admin/departments");
      });
    });

    describe("lecturerController.destroy", () => {
      it("should prevent deletion when lecturer is referenced as advisor or examiner", async () => {
        const req = createMockRequest();
        req.params = { id: "lec-1" };
        req.session = { flash: {} };
        const res = createMockResponse();
        const next = jest.fn();

        jest.spyOn(prisma.lecturer, "findUnique").mockResolvedValue({ id: "lec-1", name: "Prof. Dr. Syah" });
        jest.spyOn(prisma.thesis, "count").mockResolvedValue(5);
        const deleteSpy = jest.spyOn(prisma.lecturer, "delete").mockResolvedValue({});

        await lecturerController.destroy(req, res, next);

        expect(deleteSpy).not.toHaveBeenCalled();
        expect(req.session.flash.error).toMatch(/referenced in theses/i);
        expect(res.redirect).toHaveBeenCalledWith("/admin/lecturers");
      });

      it("should successfully delete lecturer when no theses reference them", async () => {
        const req = createMockRequest();
        req.params = { id: "lec-2" };
        req.session = { flash: {} };
        const res = createMockResponse();
        const next = jest.fn();

        jest.spyOn(prisma.lecturer, "findUnique").mockResolvedValue({ id: "lec-2", name: "Dosen Baru" });
        jest.spyOn(prisma.thesis, "count").mockResolvedValue(0);
        const deleteSpy = jest.spyOn(prisma.lecturer, "delete").mockResolvedValue({ id: "lec-2" });

        await lecturerController.destroy(req, res, next);

        expect(deleteSpy).toHaveBeenCalledWith({ where: { id: "lec-2" } });
        expect(req.session.flash.success).toMatch(/deleted successfully/i);
        expect(res.redirect).toHaveBeenCalledWith("/admin/lecturers");
      });
    });

    describe("researchMethodController.toggleStatus", () => {
      it("should invert isActive state and redirect to research methods list", async () => {
        const req = createMockRequest();
        req.params = { code: "QUALITATIVE" };
        req.session = { flash: {} };
        const res = createMockResponse();
        const next = jest.fn();

        jest.spyOn(prisma.researchMethod, "findUnique").mockResolvedValue({
          code: "QUALITATIVE",
          name: "Kualitatif",
          isActive: true,
        });
        const updateSpy = jest.spyOn(prisma.researchMethod, "update").mockResolvedValue({
          code: "QUALITATIVE",
          name: "Kualitatif",
          isActive: false,
        });

        await researchMethodController.toggleStatus(req, res, next);

        expect(updateSpy).toHaveBeenCalledWith({
          where: { code: "QUALITATIVE" },
          data: { isActive: false },
        });
        expect(req.session.flash.success).toMatch(/deactivated successfully/i);
        expect(res.redirect).toHaveBeenCalledWith("/admin/research-methods");
      });
    });
  });
});
