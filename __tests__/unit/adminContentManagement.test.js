import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import fs from "fs";
import path from "path";
import ejs from "ejs";
import {
  createMockRequest,
  createMockResponse,
} from "../helpers/testHelpers.js";
import prisma from "../../src/config/database.js";
import * as adminServiceController from "../../src/controllers/adminServiceController.js";
import * as adminFaqController from "../../src/controllers/adminFaqController.js";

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
    let res = typeof curr === "string" ? curr : (fallback || key);
    if (vars && typeof vars === "object") {
      Object.entries(vars).forEach(([k, v]) => {
        res = res.replace(new RegExp(`{{${k}}}`, "g"), v);
      });
    }
    return res;
  };
}

describe("Admin Content Management Suite (Fase 4 Ponytail & Security Guard)", () => {
  const contentViews = [
    "views/admin/services/index.ejs",
    "views/admin/services/create.ejs",
    "views/admin/services/edit.ejs",
    "views/admin/faqs/index.ejs",
    "views/admin/faqs/create.ejs",
    "views/admin/faqs/edit.ejs",
  ];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("1. Template Guard & DESIGN.md Conformance", () => {
    it("should have ZERO inline <style> tags across all 6 service and FAQ templates", () => {
      contentViews.forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        const styleTagMatches = content.match(/<style\b[^>]*>([\s\S]*?)<\/style>/gi);
        expect(styleTagMatches).toBeNull();
      });
    });

    it("should have ZERO forbidden gradients (bg-gradient-to-*) across all 6 templates", () => {
      contentViews.forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toMatch(/bg-gradient-to-[trbl]+/i);
      });
    });

    it("should use tabular-nums on index tables for display order numbers", () => {
      ["views/admin/services/index.ejs", "views/admin/faqs/index.ejs"].forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).toContain("tabular-nums");
      });
    });

    it("should standardize all static UI icons to Lucide with ZERO raw static SVG tags", () => {
      contentViews.forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        const svgMatches = content.match(/<svg\b[^>]*>/gi) || [];
        svgMatches.forEach((svgTag) => {
          expect(svgTag).toContain("animate-spin");
        });
      });
    });
  });

  describe("2. Admin Services Controller Logic & Security Guards", () => {
    it("should reject base64 image payloads in store to protect against database bloat", async () => {
      const req = createMockRequest();
      req.body = {
        title: "Layanan Scan",
        content: '<p>Foto: <img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==" /></p>',
        displayOrder: 1,
        isActive: "true",
      };
      req.session = { flash: {} };
      const res = createMockResponse();

      await adminServiceController.store(req, res);

      expect(req.session.flash.error).toMatch(/base64/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/services/create");
    });

    it("should sanitize and safely parse displayOrder in store when input is NaN", async () => {
      const req = createMockRequest();
      req.body = {
        title: "Layanan Bebas Pustaka",
        content: "<p>Persyaratan bebas pustaka untuk wisuda.</p>",
        displayOrder: "invalid-number",
        isActive: "true",
      };
      req.session = { flash: {} };
      const res = createMockResponse();

      jest.spyOn(prisma.service, "findUnique").mockResolvedValue(null);
      const createSpy = jest.spyOn(prisma.service, "create").mockResolvedValue({ id: "srv-1" });

      await adminServiceController.store(req, res);

      expect(createSpy).toHaveBeenCalledWith({
        data: expect.objectContaining({
          displayOrder: 0,
          title: "Layanan Bebas Pustaka",
        }),
      });
      expect(res.redirect).toHaveBeenCalledWith("/admin/services");
    });

    it("should handle destroy when service does not exist gracefully", async () => {
      const req = createMockRequest();
      req.params = { id: "non-existent-id" };
      req.session = { flash: {} };
      const res = createMockResponse();

      jest.spyOn(prisma.service, "delete").mockRejectedValue(new Error("Database error"));

      await adminServiceController.destroy(req, res);

      expect(req.session.flash.error).toMatch(/failed to delete service/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/services");
    });

    it("should successfully delete service when record exists", async () => {
      const req = createMockRequest();
      req.params = { id: "srv-10" };
      req.session = { flash: {} };
      const res = createMockResponse();

      const deleteSpy = jest.spyOn(prisma.service, "delete").mockResolvedValue({ id: "srv-10" });

      await adminServiceController.destroy(req, res);

      expect(deleteSpy).toHaveBeenCalledWith({ where: { id: "srv-10" } });
      expect(req.session.flash.success).toMatch(/deleted successfully/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/services");
    });
  });

  describe("3. Admin FAQ Controller Logic & Security Guards", () => {
    it("should reject base64 image payloads in FAQ store to prevent database bloat", async () => {
      const req = createMockRequest();
      req.body = {
        question: "Bagaimana cara pinjam buku?",
        answer: '<p>Scan barcode ini: <img src="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD..." /></p>',
        displayOrder: 1,
        isActive: "true",
      };
      req.session = { flash: {} };
      const res = createMockResponse();

      await adminFaqController.store(req, res);

      expect(req.session.flash.error).toMatch(/base64/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/faqs/create");
    });

    it("should reject base64 image payloads in FAQ update", async () => {
      const req = createMockRequest();
      req.params = { id: "faq-1" };
      req.body = {
        question: "Pertanyaan baru?",
        answer: '<p><img src="data:image/png;base64,iVBORw0KGgoAAA..." /></p>',
        displayOrder: 2,
        isActive: "true",
      };
      req.session = { flash: {} };
      const res = createMockResponse();

      await adminFaqController.update(req, res);

      expect(req.session.flash.error).toMatch(/base64/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/faqs/faq-1/edit");
    });

    it("should safely default displayOrder to 0 when input is non-numeric in FAQ store", async () => {
      const req = createMockRequest();
      req.body = {
        question: "Berapa lama masa peminjaman?",
        answer: "<p>Masa peminjaman adalah 7 hari kerja.</p>",
        displayOrder: "not-a-number",
        isActive: "true",
      };
      req.session = { flash: {} };
      const res = createMockResponse();

      const createSpy = jest.spyOn(prisma.fAQ, "create").mockResolvedValue({ id: "faq-2" });

      await adminFaqController.store(req, res);

      expect(createSpy).toHaveBeenCalledWith({
        data: expect.objectContaining({
          displayOrder: 0,
          question: "Berapa lama masa peminjaman?",
        }),
      });
      expect(res.redirect).toHaveBeenCalledWith("/admin/faqs");
    });

    it("should handle destroy when deletion fails gracefully", async () => {
      const req = createMockRequest();
      req.params = { id: "missing-faq" };
      req.session = { flash: {} };
      const res = createMockResponse();

      jest.spyOn(prisma.fAQ, "delete").mockRejectedValue(new Error("Database error"));

      await adminFaqController.destroy(req, res);

      expect(req.session.flash.error).toMatch(/failed to delete faq/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/faqs");
    });

    it("should successfully delete FAQ when record exists", async () => {
      const req = createMockRequest();
      req.params = { id: "faq-3" };
      req.session = { flash: {} };
      const res = createMockResponse();

      const deleteSpy = jest.spyOn(prisma.fAQ, "delete").mockResolvedValue({ id: "faq-3" });

      await adminFaqController.destroy(req, res);

      expect(deleteSpy).toHaveBeenCalledWith({ where: { id: "faq-3" } });
      expect(req.session.flash.success).toMatch(/deleted successfully/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/faqs");
    });
  });

  describe("4. Admin Services Views Breadcrumbs Removal, Bilingual (i18n), and Single Icon Guard", () => {
    const serviceViews = [
      "views/admin/services/index.ejs",
      "views/admin/services/create.ejs",
      "views/admin/services/edit.ejs",
    ];

    it("should have ZERO inline <nav> breadcrumb elements across all services templates", () => {
      serviceViews.forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toMatch(/<nav\b[^>]*>/i);
        expect(content).not.toContain("Layanan / Tambah Layanan");
        expect(content).not.toContain("Layanan / Edit Layanan");
      });
    });

    it("should have only a single SVG plus icon without duplicate '+' text in index.ejs add button", () => {
      const fullPath = path.resolve(process.cwd(), "views/admin/services/index.ejs");
      const content = fs.readFileSync(fullPath, "utf-8");
      expect(content).not.toMatch(/\+\s*<%=\s*translate/);
      expect(content).not.toContain("+ Tambah Layanan Baru");
      expect(content).toContain("<%= translate('admin.services.addService', 'Tambah Layanan Baru') %>");
    });

    it("should pass empty breadcrumbs array from adminServiceController actions", async () => {
      const req = createMockRequest({ session: {} });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();

      // index
      jest.spyOn(prisma.service, "findMany").mockResolvedValue([]);
      await adminServiceController.index(req, res);
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/services/index",
        expect.objectContaining({ breadcrumbs: [] }),
        "layouts/admin"
      );

      // create
      adminServiceController.create(req, res);
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/services/create",
        expect.objectContaining({ breadcrumbs: [] }),
        "layouts/admin"
      );

      // edit
      jest.spyOn(prisma.service, "findUnique").mockResolvedValue({
        id: "srv-1",
        title: "Test Service",
        slug: "test-service",
        content: "<p>Hello</p>",
        externalLink: null,
        displayOrder: 0,
        isActive: true,
      });
      req.params = { id: "srv-1" };
      await adminServiceController.edit(req, res);
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/services/edit",
        expect.objectContaining({ breadcrumbs: [] }),
        "layouts/admin"
      );
    });

    it("should render English UI content on views/admin/services/index.ejs when t() uses en", () => {
      const indexPath = path.resolve(process.cwd(), "views/admin/services/index.ejs");
      const template = fs.readFileSync(indexPath, "utf-8");
      const tEn = makeT(enLocales);

      const html = ejs.render(
        template,
        {
          t: tEn,
          csrfToken: "test-csrf-token",
          services: [
            {
              id: "srv-1",
              title: "Turnitin Plagiarism Check",
              slug: "turnitin-plagiarism-check",
              displayOrder: 1,
              isActive: true,
            },
          ],
        },
        { filename: indexPath }
      );

      expect(html).toContain("Library Services Management");
      expect(html).toContain("Manage the library services catalog");
      expect(html).toContain("Add New Service");
      expect(html).toContain("Order");
      expect(html).toContain("Service Title");
      expect(html).toContain("URL Slug");
      expect(html).toContain("Status");
      expect(html).toContain("Actions");
      expect(html).toContain("Active");
      expect(html).toContain("View");
      expect(html).toContain("Edit");
      expect(html).toContain("Delete");
      expect(html).toContain("Delete Library Service?");
      expect(html).toContain("Yes, Delete");
    });

    it("should render English UI content on views/admin/services/create.ejs when t() uses en", () => {
      const createPath = path.resolve(process.cwd(), "views/admin/services/create.ejs");
      const template = fs.readFileSync(createPath, "utf-8");
      const tEn = makeT(enLocales);

      const html = ejs.render(
        template,
        {
          t: tEn,
          csrfToken: "test-csrf-token",
        },
        { filename: createPath }
      );

      expect(html).toContain("Add Library Service");
      expect(html).toContain("Create a new library service page");
      expect(html).toContain("Service Title");
      expect(html).toContain("Required");
      expect(html).toContain("e.g., Turnitin Plagiarism &amp; Clearance Check");
      expect(html).toContain("The public URL slug will be automatically generated from this service title.");
      expect(html).toContain("Content &amp; Service Procedure");
      expect(html).toContain("External Service Link");
      expect(html).toContain("(optional)");
      expect(html).toContain("Display Order");
      expect(html).toContain("(number)");
      expect(html).toContain("Publication Status");
      expect(html).toContain("Active (Publicly Visible)");
      expect(html).toContain("Inactive (Hidden)");
      expect(html).toContain("Cancel");
      expect(html).toContain("Create Service");
    });

    it("should render English UI content on views/admin/services/edit.ejs when t() uses en", () => {
      const editPath = path.resolve(process.cwd(), "views/admin/services/edit.ejs");
      const template = fs.readFileSync(editPath, "utf-8");
      const tEn = makeT(enLocales);

      const html = ejs.render(
        template,
        {
          t: tEn,
          csrfToken: "test-csrf-token",
          service: {
            id: "srv-2",
            title: "Repository Access Card",
            slug: "repository-access-card",
            content: "<p>Requirements for access card</p>",
            externalLink: "https://library.unilak.ac.id/card",
            displayOrder: 2,
            isActive: true,
          },
        },
        { filename: editPath }
      );

      expect(html).toContain("Update Library Service");
      expect(html).toContain("Update library service details");
      expect(html).toContain("Current URL slug:");
      expect(html).toContain("/services/repository-access-card");
      expect(html).toContain("Cancel");
      expect(html).toContain("Save Changes");
    });
  });

  describe("5. Admin FAQ Views Breadcrumbs Removal, Bilingual (i18n), and Single Icon Guard", () => {
    const faqViews = [
      "views/admin/faqs/index.ejs",
      "views/admin/faqs/create.ejs",
      "views/admin/faqs/edit.ejs",
    ];

    it("should have ZERO inline <nav> breadcrumb elements across all FAQ templates", () => {
      faqViews.forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toMatch(/<nav\b[^>]*>/i);
        expect(content).not.toContain("FAQ / Tambah FAQ");
        expect(content).not.toContain("FAQ / Edit FAQ");
      });
    });

    it("should have only a single SVG plus icon without duplicate '+' text in index.ejs add button", () => {
      const fullPath = path.resolve(process.cwd(), "views/admin/faqs/index.ejs");
      const content = fs.readFileSync(fullPath, "utf-8");
      expect(content).not.toMatch(/\+\s*<%=\s*translate/);
      expect(content).not.toContain("+ Tambah FAQ Baru");
      expect(content).toContain("<%= translate('admin.faqs.addFaq', 'Tambah FAQ Baru') %>");
    });

    it("should pass empty breadcrumbs array from adminFaqController actions", async () => {
      const req = createMockRequest({ session: {} });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();

      // index
      jest.spyOn(prisma.fAQ, "findMany").mockResolvedValue([]);
      await adminFaqController.index(req, res);
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/faqs/index",
        expect.objectContaining({ breadcrumbs: [] }),
        "layouts/admin"
      );

      // create
      adminFaqController.create(req, res);
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/faqs/create",
        expect.objectContaining({ breadcrumbs: [] }),
        "layouts/admin"
      );

      // edit
      jest.spyOn(prisma.fAQ, "findUnique").mockResolvedValue({
        id: "faq-1",
        question: "Berapa lama batas peminjaman buku?",
        answer: "<p>Batas waktu adalah 7 hari kalender.</p>",
        displayOrder: 1,
        isActive: true,
      });
      req.params = { id: "faq-1" };
      await adminFaqController.edit(req, res);
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/faqs/edit",
        expect.objectContaining({ breadcrumbs: [] }),
        "layouts/admin"
      );
    });

    it("should render English UI content on views/admin/faqs/index.ejs when t() uses en", () => {
      const indexPath = path.resolve(process.cwd(), "views/admin/faqs/index.ejs");
      const template = fs.readFileSync(indexPath, "utf-8");
      const tEn = makeT(enLocales);

      const html = ejs.render(
        template,
        {
          t: tEn,
          csrfToken: "test-csrf-token",
          faqs: [
            {
              id: "faq-1",
              question: "How do I submit my thesis?",
              answer: "<p>Submit via self-upload portal.</p>",
              displayOrder: 1,
              isActive: true,
            },
          ],
        },
        { filename: indexPath }
      );

      expect(html).toContain("FAQ Management");
      expect(html).toContain("Manage frequently asked questions");
      expect(html).toContain("Add New FAQ");
      expect(html).toContain("Order");
      expect(html).toContain("Question");
      expect(html).toContain("Status");
      expect(html).toContain("Actions");
      expect(html).toContain("Active");
      expect(html).toContain("Edit");
      expect(html).toContain("Delete");
      expect(html).toContain("Delete FAQ Item?");
      expect(html).toContain("Yes, Delete");
    });

    it("should render English UI content on views/admin/faqs/create.ejs when t() uses en", () => {
      const createPath = path.resolve(process.cwd(), "views/admin/faqs/create.ejs");
      const template = fs.readFileSync(createPath, "utf-8");
      const tEn = makeT(enLocales);

      const html = ejs.render(
        template,
        {
          t: tEn,
          csrfToken: "test-csrf-token",
        },
        { filename: createPath }
      );

      expect(html).toContain("Add New FAQ Item");
      expect(html).toContain("Create a new question-and-answer item");
      expect(html).toContain("Question");
      expect(html).toContain("Required");
      expect(html).toContain("Detailed Answer");
      expect(html).toContain("Display Order");
      expect(html).toContain("(number)");
      expect(html).toContain("Publication Status");
      expect(html).toContain("Active (Publicly Visible)");
      expect(html).toContain("Inactive (Hidden)");
      expect(html).toContain("Cancel");
      expect(html).toContain("Create FAQ");
    });

    it("should render English UI content on views/admin/faqs/edit.ejs when t() uses en", () => {
      const editPath = path.resolve(process.cwd(), "views/admin/faqs/edit.ejs");
      const template = fs.readFileSync(editPath, "utf-8");
      const tEn = makeT(enLocales);

      const html = ejs.render(
        template,
        {
          t: tEn,
          csrfToken: "test-csrf-token",
          faq: {
            id: "faq-1",
            question: "How do I renew library membership?",
            answer: "<p>Visit library desk with student card.</p>",
            displayOrder: 2,
            isActive: true,
          },
        },
        { filename: editPath }
      );

      expect(html).toContain("Update FAQ Item");
      expect(html).toContain("Update question and answer contents");
      expect(html).toContain("Cancel");
      expect(html).toContain("Save Changes");
    });
  });
});
