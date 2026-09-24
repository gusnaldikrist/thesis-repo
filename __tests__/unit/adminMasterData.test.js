import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import fs from "fs";
import path from "path";
import ejs from "ejs";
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

    it("should standardize all static UI icons to Lucide icons with ZERO raw static SVG tags", () => {
      masterDataViews.forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        const svgMatches = content.match(/<svg\b[^>]*>/gi) || [];
        svgMatches.forEach((svgTag) => {
          expect(svgTag).toContain("animate-spin");
        });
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

  describe("3. Faculty Views Breadcrumbs Removal & Bilingual (i18n) Guard", () => {
    const enLocales = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), "src/locales/en.json"), "utf-8")
    );
    const idLocales = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), "src/locales/id.json"), "utf-8")
    );

    const resolveKey = (obj, pathStr) => {
      return pathStr.split(".").reduce((acc, part) => acc && acc[part], obj);
    };

    const makeT = (locales) => (key, fallback, vars) => {
      let val = resolveKey(locales, key) || fallback || key;
      if (vars && typeof val === "string") {
        Object.entries(vars).forEach(([k, v]) => {
          val = val.replace(new RegExp(`{{${k}}}`, "g"), v);
        });
      }
      return val;
    };

    it("should have ZERO inline breadcrumb navigation tags in views/admin/faculties/form.ejs", () => {
      const formPath = path.resolve(process.cwd(), "views/admin/faculties/form.ejs");
      const content = fs.readFileSync(formPath, "utf-8");
      expect(content).not.toMatch(/<nav\b[^>]*class="[^"]*text-sm[^"]*">[\s\S]*?Fakultas[\s\S]*?<\/nav>/i);
    });

    it("facultyController index, create, and edit should pass empty breadcrumbs and use i18n", async () => {
      const req = createMockRequest();
      req.t = jest.fn((key, fallback) => fallback || key);
      const res = createMockResponse();
      res.renderWithLayout = jest.fn().mockReturnThis();

      // create
      facultyController.create(req, res);
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/faculties/form",
        expect.objectContaining({
          breadcrumbs: [],
        }),
        "layouts/admin"
      );

      // edit
      jest.spyOn(prisma.faculty, "findUnique").mockResolvedValue({
        id: "fac-1",
        name: "Fakultas Teknik",
        nameEn: "Faculty of Engineering",
        code: "FT",
        description: "Deskripsi",
      });
      req.params = { id: "fac-1" };
      await facultyController.edit(req, res, jest.fn());
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/faculties/form",
        expect.objectContaining({
          breadcrumbs: [],
        }),
        "layouts/admin"
      );

      // index
      jest.spyOn(prisma.faculty, "findMany").mockResolvedValue([]);
      jest.spyOn(prisma.faculty, "count").mockResolvedValue(0);
      req.query = { page: "1" };
      await facultyController.index(req, res, jest.fn());
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/faculties/index",
        expect.objectContaining({
          breadcrumbs: [],
        }),
        "layouts/admin"
      );
    });

    it("should render English UI content on views/admin/faculties/index.ejs when t() uses en", () => {
      const indexPath = path.resolve(process.cwd(), "views/admin/faculties/index.ejs");
      const template = fs.readFileSync(indexPath, "utf-8");
      const tEn = makeT(enLocales);

      const html = ejs.render(
        template,
        {
          t: tEn,
          csrfToken: "test-csrf-token",
          faculties: [
            {
              id: "fac-1",
              name: "Fakultas Teknik",
              nameEn: "Faculty of Engineering",
              code: "FT",
              description: "Deskripsi Teknik",
              departmentsCount: 3,
            },
          ],
          pagination: null,
        },
        { filename: indexPath }
      );

      expect(html).toContain("Faculty Management");
      expect(html).toContain("Manage faculty master data and monitor connected departments/programs.");
      expect(html).toContain("Add Faculty");
      expect(html).toContain("Search faculties by name or code...");
      expect(html).toContain("Departments");
      expect(html).toContain("Actions");
      expect(html).toContain("Edit");
      expect(html).toContain("Delete");
    });

    it("should render English UI content on views/admin/faculties/form.ejs when creating or editing", () => {
      const formPath = path.resolve(process.cwd(), "views/admin/faculties/form.ejs");
      const template = fs.readFileSync(formPath, "utf-8");
      const tEn = makeT(enLocales);

      // Create mode
      const createHtml = ejs.render(
        template,
        {
          t: tEn,
          csrfToken: "test-csrf-token",
          formMethod: "POST",
          formAction: "/admin/faculties",
          pageTitle: "Create Faculty",
          submitLabel: "Create Faculty",
          formData: {},
        },
        { filename: formPath }
      );

      expect(createHtml).toContain("Create Faculty");
      expect(createHtml).toContain("Complete the details below to add a new faculty.");
      expect(createHtml).toContain("Faculty Name (Indonesian)");
      expect(createHtml).toContain("Required");
      expect(createHtml).toContain("Faculty Name (English)");
      expect(createHtml).toContain("Faculty Code");
      expect(createHtml).toContain("Short Description");
      expect(createHtml).toContain("Cancel");
      expect(createHtml).toContain("e.g., Faculty of Humanities");

      // Edit mode
      const editHtml = ejs.render(
        template,
        {
          t: tEn,
          csrfToken: "test-csrf-token",
          formMethod: "PUT",
          formAction: "/admin/faculties/fac-1",
          pageTitle: "Edit Faculty",
          submitLabel: "Update Faculty",
          formData: {
            name: "Fakultas Teknik",
            nameEn: "Faculty of Engineering",
            code: "FT",
            description: "Deskripsi",
          },
        },
        { filename: formPath }
      );

      expect(editHtml).toContain("Edit Faculty");
      expect(editHtml).toContain("Complete the details below to update faculty data.");
      expect(editHtml).toContain("Update Faculty");
    });
  });

  describe("4. Department Views Breadcrumbs Removal & Bilingual (i18n) Guard", () => {
    const enLocales = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), "src/locales/en.json"), "utf-8")
    );

    const resolveKey = (obj, pathStr) => {
      return pathStr.split(".").reduce((acc, part) => acc && acc[part], obj);
    };

    const makeT = (locales) => (key, fallback, vars) => {
      let val = resolveKey(locales, key) || fallback || key;
      if (vars && typeof val === "string") {
        Object.entries(vars).forEach(([k, v]) => {
          val = val.replace(new RegExp(`{{${k}}}`, "g"), v);
        });
      }
      return val;
    };

    it("should have ZERO inline breadcrumb navigation tags in views/admin/departments/form.ejs", () => {
      const formPath = path.resolve(process.cwd(), "views/admin/departments/form.ejs");
      const content = fs.readFileSync(formPath, "utf-8");
      expect(content).not.toMatch(/<nav\b[^>]*class="[^"]*text-sm[^"]*">[\s\S]*?Departemen[\s\S]*?<\/nav>/i);
    });

    it("departmentController index, create, and edit should pass empty breadcrumbs and use i18n", async () => {
      const req = createMockRequest();
      req.t = jest.fn((key, fallback) => fallback || key);
      const res = createMockResponse();
      res.renderWithLayout = jest.fn().mockReturnThis();

      // create
      jest.spyOn(prisma.faculty, "findMany").mockResolvedValue([
        { id: "fac-1", name: "Fakultas Teknik", nameEn: "Faculty of Engineering" },
      ]);
      await departmentController.create(req, res, jest.fn());
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/departments/form",
        expect.objectContaining({
          breadcrumbs: [],
        }),
        "layouts/admin"
      );

      // edit
      jest.spyOn(prisma.department, "findUnique").mockResolvedValue({
        id: "dept-1",
        facultyId: "fac-1",
        name: "Teknik Informatika",
        nameEn: "Informatics Engineering",
        code: "TIF",
      });
      req.params = { id: "dept-1" };
      await departmentController.edit(req, res, jest.fn());
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/departments/form",
        expect.objectContaining({
          breadcrumbs: [],
        }),
        "layouts/admin"
      );

      // index
      jest.spyOn(prisma.department, "findMany").mockResolvedValue([]);
      jest.spyOn(prisma.department, "count").mockResolvedValue(0);
      req.query = { page: "1" };
      await departmentController.index(req, res, jest.fn());
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/departments/index",
        expect.objectContaining({
          breadcrumbs: [],
        }),
        "layouts/admin"
      );
    });

    it("should render English UI content on views/admin/departments/index.ejs when t() uses en", () => {
      const indexPath = path.resolve(process.cwd(), "views/admin/departments/index.ejs");
      const template = fs.readFileSync(indexPath, "utf-8");
      const tEn = makeT(enLocales);

      const html = ejs.render(
        template,
        {
          t: tEn,
          csrfToken: "test-csrf-token",
          departments: [
            {
              id: "dept-1",
              name: "Teknik Informatika",
              nameEn: "Informatics Engineering",
              code: "TIF",
              facultyName: "Fakultas Teknik",
              thesesCount: 15,
            },
          ],
          pagination: null,
        },
        { filename: indexPath }
      );

      expect(html).toContain("Department Management");
      expect(html).toContain("Manage departments/programs under faculties and monitor research paper distribution.");
      expect(html).toContain("Add Department");
      expect(html).toContain("Search departments by name or code...");
      expect(html).toContain("Department Name");
      expect(html).toContain("Faculty");
      expect(html).toContain("Code");
      expect(html).toContain("Theses");
      expect(html).toContain("Actions");
      expect(html).toContain("Edit");
      expect(html).toContain("Delete");
    });

    it("should render English UI content on views/admin/departments/form.ejs when creating or editing", () => {
      const formPath = path.resolve(process.cwd(), "views/admin/departments/form.ejs");
      const template = fs.readFileSync(formPath, "utf-8");
      const tEn = makeT(enLocales);

      // Create mode
      const createHtml = ejs.render(
        template,
        {
          t: tEn,
          csrfToken: "test-csrf-token",
          formMethod: "POST",
          formAction: "/admin/departments",
          pageTitle: "Create Department",
          submitLabel: "Create Department",
          faculties: [{ id: "fac-1", name: "Fakultas Teknik" }],
          formData: {},
        },
        { filename: formPath }
      );

      expect(createHtml).toContain("Create Department");
      expect(createHtml).toContain("Complete the form below to register a new department/program.");
      expect(createHtml).toContain("Parent Faculty");
      expect(createHtml).toContain("Select faculty");
      expect(createHtml).toContain("Required");
      expect(createHtml).toContain("Department Name (Indonesian)");
      expect(createHtml).toContain("Department Name (English)");
      expect(createHtml).toContain("Department Code");
      expect(createHtml).toContain("Cancel");
      expect(createHtml).toContain("e.g., Library and Information Science");

      // Edit mode
      const editHtml = ejs.render(
        template,
        {
          t: tEn,
          csrfToken: "test-csrf-token",
          formMethod: "PUT",
          formAction: "/admin/departments/dept-1",
          pageTitle: "Edit Department",
          submitLabel: "Update Department",
          faculties: [{ id: "fac-1", name: "Fakultas Teknik" }],
          formData: {
            facultyId: "fac-1",
            name: "Teknik Informatika",
            nameEn: "Informatics Engineering",
            code: "TIF",
          },
        },
        { filename: formPath }
      );

      expect(editHtml).toContain("Edit Department");
      expect(editHtml).toContain("Complete the form below to update department/program data.");
      expect(editHtml).toContain("Update Department");
    });
  });

  describe("5. Lecturer Views Breadcrumbs Removal & Bilingual (i18n) Guard", () => {
    const enLocales = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), "src/locales/en.json"), "utf-8")
    );

    const resolveKey = (obj, pathStr) => {
      return pathStr.split(".").reduce((acc, part) => acc && acc[part], obj);
    };

    const makeT = (locales) => (key, fallback, vars) => {
      let val = resolveKey(locales, key) || fallback || key;
      if (vars && typeof val === "string") {
        Object.entries(vars).forEach(([k, v]) => {
          val = val.replace(new RegExp(`{{${k}}}`, "g"), v);
        });
      }
      return val;
    };

    it("should have ZERO inline breadcrumb navigation tags in views/admin/lecturers/form.ejs", () => {
      const formPath = path.resolve(process.cwd(), "views/admin/lecturers/form.ejs");
      const content = fs.readFileSync(formPath, "utf-8");
      expect(content).not.toMatch(/<nav\b[^>]*class="[^"]*text-sm[^"]*">[\s\S]*?Dosen[\s\S]*?<\/nav>/i);
    });

    it("lecturerController index, create, and edit should pass empty breadcrumbs and use i18n", async () => {
      const req = createMockRequest();
      req.t = jest.fn((key, fallback) => fallback || key);
      const res = createMockResponse();
      res.renderWithLayout = jest.fn().mockReturnThis();

      // create
      jest.spyOn(prisma.department, "findMany").mockResolvedValue([]);
      await lecturerController.create(req, res, jest.fn());
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/lecturers/form",
        expect.objectContaining({
          breadcrumbs: [],
        }),
        "layouts/admin"
      );

      // edit
      jest.spyOn(prisma.lecturer, "findUnique").mockResolvedValue({
        id: "lec-1",
        nidn: "0012058001",
        name: "Syah, Gusnaldi Kristiadi",
        displayName: "Gusnaldi Kristiadi Syah",
        email: "dosen@unilak.ac.id",
        department: null,
      });
      req.params = { id: "lec-1" };
      await lecturerController.edit(req, res, jest.fn());
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/lecturers/form",
        expect.objectContaining({
          breadcrumbs: [],
        }),
        "layouts/admin"
      );

      // index
      jest.spyOn(prisma.lecturer, "findMany").mockResolvedValue([]);
      jest.spyOn(prisma.lecturer, "count").mockResolvedValue(0);
      req.query = { page: "1" };
      await lecturerController.index(req, res, jest.fn());
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/lecturers/index",
        expect.objectContaining({
          breadcrumbs: [],
        }),
        "layouts/admin"
      );
    });

    it("should render English UI content on views/admin/lecturers/index.ejs when t() uses en", () => {
      const indexPath = path.resolve(process.cwd(), "views/admin/lecturers/index.ejs");
      const template = fs.readFileSync(indexPath, "utf-8");
      const tEn = makeT(enLocales);

      const html = ejs.render(
        template,
        {
          t: tEn,
          csrfToken: "test-csrf-token",
          lecturers: [
            {
              id: "lec-1",
              nidn: "0012058001",
              name: "Syah, Gusnaldi Kristiadi",
              displayName: "Gusnaldi Kristiadi Syah",
              email: "dosen@unilak.ac.id",
              departmentName: "Teknik Informatika",
            },
          ],
          searchQuery: "",
          pagination: null,
          buildPaginationUrl: (p) => `/admin/lecturers?page=${p}`,
        },
        { filename: indexPath }
      );

      expect(html).toContain("Lecturer Management");
      expect(html).toContain("Manage advisor and examiner lecturer data");
      expect(html).toContain("+ Add Lecturer");
      expect(html).toContain("Search by name, title, NIDN, or email...");
      expect(html).toContain("NIDN");
      expect(html).toContain("Name &amp; Contact");
      expect(html).toContain("Email");
      expect(html).toContain("Department");
      expect(html).toContain("Actions");
      expect(html).toContain("Edit");
      expect(html).toContain("Delete");
    });

    it("should render English UI content on views/admin/lecturers/form.ejs when creating or editing", () => {
      const formPath = path.resolve(process.cwd(), "views/admin/lecturers/form.ejs");
      const template = fs.readFileSync(formPath, "utf-8");
      const tEn = makeT(enLocales);

      // Create mode
      const createHtml = ejs.render(
        template,
        {
          t: tEn,
          csrfToken: "test-csrf-token",
          formMethod: "POST",
          formAction: "/admin/lecturers",
          methodOverride: null,
          pageTitle: "Create Lecturer",
          submitLabel: "Create Lecturer",
          departments: [{ id: "dept-1", name: "Teknik Informatika" }],
          formData: {},
        },
        { filename: formPath }
      );

      expect(createHtml).toContain("Create Lecturer");
      expect(createHtml).toContain("Ensure lecturer citation name follows standard format");
      expect(createHtml).toContain("Lecturer Details");
      expect(createHtml).toContain("NIDN");
      expect(createHtml).toContain("(optional)");
      expect(createHtml).toContain("Institutional Email");
      expect(createHtml).toContain("Citation Format Name");
      expect(createHtml).toContain("Required");
      expect(createHtml).toContain("Public Display Name");
      expect(createHtml).toContain("Auto");
      expect(createHtml).toContain("Department / Study Program");
      expect(createHtml).toContain("Unassigned");
      expect(createHtml).toContain("Cancel");

      // Edit mode
      const editHtml = ejs.render(
        template,
        {
          t: tEn,
          csrfToken: "test-csrf-token",
          formMethod: "POST",
          formAction: "/admin/lecturers/lec-1",
          methodOverride: "PUT",
          pageTitle: "Edit Lecturer",
          submitLabel: "Update Lecturer",
          departments: [{ id: "dept-1", name: "Teknik Informatika" }],
          formData: {
            nidn: "0012058001",
            name: "Syah, Gusnaldi Kristiadi",
            displayName: "Gusnaldi Kristiadi Syah",
            email: "dosen@unilak.ac.id",
            departmentId: "dept-1",
          },
        },
        { filename: formPath }
      );

      expect(editHtml).toContain("Edit Lecturer");
      expect(editHtml).toContain("Update Lecturer");
    });
  });

  describe("6. Research Method Views Breadcrumbs Removal & Bilingual (i18n) Guard", () => {
    const enLocales = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), "src/locales/en.json"), "utf-8")
    );

    const resolveKey = (obj, pathStr) => {
      return pathStr.split(".").reduce((acc, part) => acc && acc[part], obj);
    };

    const makeT = (locales) => (key, fallback, vars) => {
      let val = resolveKey(locales, key) || fallback || key;
      if (vars && typeof val === "string") {
        Object.entries(vars).forEach(([k, v]) => {
          val = val.replace(new RegExp(`{{${k}}}`, "g"), v);
        });
      }
      return val;
    };

    it("should have ZERO inline breadcrumb navigation tags in views/admin/research-methods/form.ejs", () => {
      const formPath = path.resolve(process.cwd(), "views/admin/research-methods/form.ejs");
      const content = fs.readFileSync(formPath, "utf-8");
      expect(content).not.toMatch(/<nav\b[^>]*class="[^"]*text-sm[^"]*">[\s\S]*?Metode Riset[\s\S]*?<\/nav>/i);
    });

    it("researchMethodController index, create, and edit should pass empty breadcrumbs and use i18n", async () => {
      const req = createMockRequest();
      req.t = jest.fn((key, fallback) => fallback || key);
      const res = createMockResponse();
      res.renderWithLayout = jest.fn().mockReturnThis();

      // create
      await researchMethodController.create(req, res, jest.fn());
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/research-methods/form",
        expect.objectContaining({
          breadcrumbs: [],
        }),
        "layouts/admin"
      );

      // edit
      jest.spyOn(prisma.researchMethod, "findUnique").mockResolvedValue({
        code: "QUALITATIVE",
        name: "Kualitatif",
        nameEn: "Qualitative",
        isDefault: false,
        isActive: true,
        sortOrder: 1,
      });
      req.params = { code: "QUALITATIVE" };
      await researchMethodController.edit(req, res, jest.fn());
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/research-methods/form",
        expect.objectContaining({
          breadcrumbs: [],
        }),
        "layouts/admin"
      );

      // index
      jest.spyOn(prisma.researchMethod, "findMany").mockResolvedValue([]);
      await researchMethodController.index(req, res, jest.fn());
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/research-methods/index",
        expect.objectContaining({
          breadcrumbs: [],
        }),
        "layouts/admin"
      );
    });

    it("should render English UI content on views/admin/research-methods/index.ejs when t() uses en", () => {
      const indexPath = path.resolve(process.cwd(), "views/admin/research-methods/index.ejs");
      const template = fs.readFileSync(indexPath, "utf-8");
      const tEn = makeT(enLocales);

      const html = ejs.render(
        template,
        {
          t: tEn,
          csrfToken: "test-csrf-token",
          methods: [
            {
              code: "QUALITATIVE",
              name: "Kualitatif",
              nameEn: "Qualitative",
              isDefault: true,
              isActive: true,
              sortOrder: 1,
            },
          ],
        },
        { filename: indexPath }
      );

      expect(html).toContain("Research Methods");
      expect(html).toContain("Manage research methodology taxonomy");
      expect(html).toContain("Add Method");
      expect(html).toContain("Code");
      expect(html).toContain("Name (ID)");
      expect(html).toContain("Name (EN)");
      expect(html).toContain("Type");
      expect(html).toContain("Status");
      expect(html).toContain("Actions");
      expect(html).toContain("Edit");
      expect(html).toContain("Default");
      expect(html).toContain("Active");
      expect(html).toContain("Deactivate");
    });

    it("should render English UI content on views/admin/research-methods/form.ejs when creating or editing", () => {
      const formPath = path.resolve(process.cwd(), "views/admin/research-methods/form.ejs");
      const template = fs.readFileSync(formPath, "utf-8");
      const tEn = makeT(enLocales);

      // Create mode
      const createHtml = ejs.render(
        template,
        {
          t: tEn,
          csrfToken: "test-csrf-token",
          mode: "create",
          formMethod: "POST",
          formAction: "/admin/research-methods",
          formMethodOverride: null,
          validationErrors: {},
          formData: {
            code: "",
            name: "",
            nameEn: "",
            isDefault: false,
            isActive: true,
            sortOrder: 0,
          },
        },
        { filename: formPath }
      );

      expect(createHtml).toContain("Add Research Method");
      expect(createHtml).toContain("Register a new research method to be used in thesis forms and search filters.");
      expect(createHtml).toContain("Research Method Details");
      expect(createHtml).toContain("Configure identification code and bilingual naming.");
      expect(createHtml).toContain("Method Code");
      expect(createHtml).toContain("Required");
      expect(createHtml).toContain("Display Order");
      expect(createHtml).toContain("(number)");
      expect(createHtml).toContain("Method Name (Indonesian)");
      expect(createHtml).toContain("Method Name (English)");
      expect(createHtml).toContain("(optional)");
      expect(createHtml).toContain("Standard Method (Default)");
      expect(createHtml).toContain("Active Status");
      expect(createHtml).toContain("Cancel");
      expect(createHtml).toContain("Create Method");

      // Edit mode
      const editHtml = ejs.render(
        template,
        {
          t: tEn,
          csrfToken: "test-csrf-token",
          mode: "edit",
          formMethod: "POST",
          formAction: "/admin/research-methods/QUALITATIVE",
          formMethodOverride: "PUT",
          validationErrors: {},
          formData: {
            code: "QUALITATIVE",
            name: "Kualitatif",
            nameEn: "Qualitative",
            isDefault: true,
            isActive: true,
            sortOrder: 1,
          },
        },
        { filename: formPath }
      );

      expect(editHtml).toContain("Update Research Method");
      expect(editHtml).toContain("Save Changes");
    });
  });
});
