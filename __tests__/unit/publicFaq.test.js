import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import {
  createMockRequest,
  createMockResponse,
} from "../helpers/testHelpers.js";
import prisma from "../../src/config/database.js";
import { index as faqIndex } from "../../src/controllers/publicFaqController.js";
import fs from "fs";
import path from "path";
import ejs from "ejs";

describe("Public FAQ Page Suite (Ponytail & Content-Agnostic)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("1. Controller publicFaqController.index", () => {
    it("should fetch active FAQs and render public/faq/index with correct payload", async () => {
      const mockFaqs = [
        { id: "faq-1", question: "Apa itu SUAKA?", answer: "<p>Sistem Unggah Karya.</p>", displayOrder: 1 },
        { id: "faq-2", question: "Bagaimana cara akses?", answer: "<p>Akses terbuka.</p>", displayOrder: 2 },
      ];

      jest.spyOn(prisma.fAQ, "findMany").mockResolvedValue(mockFaqs);

      const req = createMockRequest();
      req.t = jest.fn().mockReturnValue("Pertanyaan Umum");
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await faqIndex(req, res, next);

      expect(prisma.fAQ.findMany).toHaveBeenCalledWith({
        where: { isActive: true },
        orderBy: [{ displayOrder: "asc" }, { createdAt: "desc" }],
        select: {
          id: true,
          question: true,
          answer: true,
          displayOrder: true,
        },
      });

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "public/faq/index",
        {
          title: "Pertanyaan Umum",
          faqs: mockFaqs,
        },
        "layouts/main"
      );
      expect(next).not.toHaveBeenCalled();
    });

    it("should pass error to next if prisma query throws", async () => {
      const dbError = new Error("Database connection failed");
      jest.spyOn(prisma.fAQ, "findMany").mockRejectedValue(dbError);

      const req = createMockRequest();
      const res = createMockResponse();
      const next = jest.fn();

      await faqIndex(req, res, next);

      expect(next).toHaveBeenCalledWith(dbError);
    });

    it("should safely default faqs to empty array when null returned", async () => {
      jest.spyOn(prisma.fAQ, "findMany").mockResolvedValue(null);

      const req = createMockRequest();
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await faqIndex(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "public/faq/index",
        expect.objectContaining({ faqs: [] }),
        "layouts/main"
      );
    });
  });

  describe("2. Ponytail Template Guard & Semantics (views/public/faq/index.ejs)", () => {
    const templatePath = path.resolve(process.cwd(), "views/public/faq/index.ejs");
    const templateContent = fs.readFileSync(templatePath, "utf-8");

    it("should have ZERO inline <style> tags (Ponytail Rung 2 & 4)", () => {
      expect(templateContent).not.toMatch(/<style[^>]*>/i);
      expect(templateContent).not.toMatch(/<\/style>/i);
    });

    it("should NOT have nested <main> tags", () => {
      expect(templateContent).not.toMatch(/<main[^>]*>/i);
      expect(templateContent).not.toMatch(/<\/main>/i);
      expect(templateContent).toMatch(/<article/i);
    });

    it("should NOT have hardcoded non-standard hex colors (#2563EB or #1D293D)", () => {
      expect(templateContent).not.toContain("#2563EB");
      expect(templateContent).not.toContain("#1D293D");
      expect(templateContent).not.toContain("#64748B");
    });

    it("should use accessible semantic <button> elements with :aria-expanded for accordion toggling", () => {
      expect(templateContent).toMatch(/<button[^>]+type="button"/i);
      expect(templateContent).toMatch(/:aria-expanded=/i);
      expect(templateContent).toMatch(/aria-controls=/i);
    });
  });

  describe("3. Dynamic Rendering & Functional Contract", () => {
    const templatePath = path.resolve(process.cwd(), "views/public/faq/index.ejs");
    const templateContent = fs.readFileSync(templatePath, "utf-8");

    it("should correctly render dynamic questions, answers, and branding name", () => {
      const mockFaqs = [
        { id: "1", question: "Bagaimana cara mengunggah skripsi?", answer: "<p>Melalui staf perpustakaan.</p>" },
        { id: "2", question: "Apakah akses terbuka untuk publik?", answer: "<p>Ya, 100% anonim dan terbuka.</p>" },
      ];

      const rendered = ejs.render(templateContent, {
        faqs: mockFaqs,
        branding: { universityName: "Universitas Garut" },
        t: (k, fallback) => fallback || k,
      });

      expect(rendered).toContain("Bagaimana cara mengunggah skripsi?");
      expect(rendered).toContain("Melalui staf perpustakaan.");
      expect(rendered).toContain("Apakah akses terbuka untuk publik?");
      expect(rendered).toContain("Ya, 100% anonim dan terbuka.");
      expect(rendered).toContain("Temukan jawaban atas pertanyaan yang sering diajukan");
      expect(rendered).not.toContain("Belum Ada FAQ");
    });

    it("should render clean empty state when faqs array is empty", () => {
      const rendered = ejs.render(templateContent, {
        faqs: [],
        branding: { universityName: "SUAKA" },
        t: (k, fallback) => fallback || k,
      });

      expect(rendered).toContain("Belum Ada FAQ");
      expect(rendered).toContain("Daftar pertanyaan dan jawaban umum belum tersedia saat ini.");
    });

    it("should handle completely empty locals gracefully without throwing ReferenceError", () => {
      expect(() => {
        ejs.render(templateContent, {});
      }).not.toThrow();
    });

    it("should render rich text elements safely with proper formatting classes", () => {
      const mockFaqs = [
        {
          id: "1",
          question: "Format apa saja yang didukung?",
          answer: '<p>Dokumen <strong>PDF</strong> dan <em>DOCX</em>. Kunjungi <a href="/services">Layanan</a>.</p>',
        },
      ];

      const rendered = ejs.render(templateContent, {
        faqs: mockFaqs,
        branding: {},
        t: (k, fallback) => fallback || k,
      });

      expect(rendered).toContain("<strong>PDF</strong>");
      expect(rendered).toContain('<a href="/services">Layanan</a>');
      expect(rendered).toContain("[&_a]:text-indigo-600");
    });

    it("should render English UI text when locale is en", () => {
      const rendered = ejs.render(templateContent, {
        faqs: [],
        branding: { universityName: "SUAKA" },
        locale: "en",
        t: (k, fallback) => fallback || k,
      });

      expect(rendered).toContain("Looking for Answers?");
      expect(rendered).toContain("FAQ");
      expect(rendered).toContain("No FAQs Available");
      expect(rendered).toContain("Frequently asked questions are currently not available.");
      expect(rendered).not.toContain("Ada Pertanyaan?");
      expect(rendered).not.toContain("Pertanyaan Umum");
    });
  });
});

