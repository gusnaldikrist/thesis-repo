import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import {
  createMockRequest,
  createMockResponse,
} from "../helpers/testHelpers.js";
import prisma from "../../src/config/database.js";
import { aboutPage } from "../../src/controllers/publicController.js";
import { refreshAboutSettings } from "../../src/services/systemSettingsService.js";
import fs from "fs";
import path from "path";
import ejs from "ejs";

describe("Public About Page Suite (Ponytail & Classical Academic Repository)", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    if (prisma?.systemSetting?.findMany) {
      jest.spyOn(prisma.systemSetting, "findMany").mockResolvedValue([]);
    }
    await refreshAboutSettings();
  });

  describe("1. Controller aboutPage", () => {
    it("should fetch settings and render public/about with correct payload", async () => {
      const mockSettings = [
        { settingKey: "about.heading", settingValue: "About SUAKA Repository" },
        {
          settingKey: "about.content",
          settingValue:
            "Preserving academic works.\n\nOpen to all researchers.",
        },
        {
          settingKey: "about.services",
          settingValue: JSON.stringify([
            "Thesis preservation",
            "Open search discovery",
          ]),
        },
      ];

      jest
        .spyOn(prisma.systemSetting, "findMany")
        .mockResolvedValue(mockSettings);
      await refreshAboutSettings();

      const req = createMockRequest();
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await aboutPage(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith("public/about", {
        title: "About",
        about: {
          heading: "About SUAKA Repository",
          content: "Preserving academic works.\n\nOpen to all researchers.",
          services: ["Thesis preservation", "Open search discovery"],
        },
        offline: false,
      });
      expect(next).not.toHaveBeenCalled();
    });

    it("should fallback to DEFAULT_ABOUT when database returns empty records", async () => {
      jest.spyOn(prisma.systemSetting, "findMany").mockResolvedValue([]);
      await refreshAboutSettings();

      const req = createMockRequest();
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await aboutPage(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "public/about",
        expect.objectContaining({
          title: "About",
          about: expect.objectContaining({
            heading: "About SUAKA",
            content: expect.stringContaining("Suaka diambil dari makna KBBI"),
            services: expect.arrayContaining([
              expect.stringContaining(
                "Preserving and indexing approved theses",
              ),
            ]),
          }),
          offline: false,
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it("should pass error to next if renderWithLayout throws", async () => {
      const req = createMockRequest();
      const res = createMockResponse();
      const renderError = new Error("Template render failed");
      res.renderWithLayout = jest.fn().mockImplementation(() => {
        throw renderError;
      });
      const next = jest.fn();

      await aboutPage(req, res, next);

      expect(next).toHaveBeenCalledWith(renderError);
    });
  });

  describe("2. Ponytail Template Guard & Semantics (views/public/about.ejs)", () => {
    const templatePath = path.resolve("views", "public", "about.ejs");
    const templateRaw = fs.readFileSync(templatePath, "utf8");

    it("should have ZERO inline <style> tags (Ponytail Rung 1 & 4)", () => {
      expect(templateRaw).not.toMatch(/<style[\s>]/i);
    });

    it("should NOT have nested <main> tags", () => {
      expect(templateRaw).not.toMatch(/<main[\s>]/i);
      expect(templateRaw).toMatch(/<article[\s>]/i);
    });

    it("should NOT have hardcoded hex colors or arbitrary text sizes", () => {
      expect(templateRaw).not.toMatch(/#[0-9a-fA-F]{3,6}/);
      expect(templateRaw).not.toMatch(/text-\[1[01]px\]/);
    });

    it("should NOT contain custom CSS keyframe animations", () => {
      expect(templateRaw).not.toMatch(/@keyframes/i);
      expect(templateRaw).not.toMatch(/fadeUp/i);
    });
  });

  describe("3. Dynamic Rendering & Functional Contract", () => {
    const templatePath = path.resolve("views", "public", "about.ejs");
    const templateRaw = fs.readFileSync(templatePath, "utf8");

    const render = (locals = {}) => {
      return ejs.render(templateRaw, {
        about: {
          heading: "Default Heading",
          content: "Default paragraph one.\\n\\nDefault paragraph two.",
          services: ["Service A", "Service B"],
        },
        offline: false,
        branding: {
          motto: "Knowledge for everyone.",
          universityName: "Universitas Suaka",
        },
        t: (key, fallback) => fallback,
        ...locals,
      });
    };

    it("should correctly render dynamic heading, motto, and paragraphs", () => {
      const html = render({
        about: {
          heading: "Tentang Repositori Suaka",
          content:
            "Paragraf pertama mandat repositori.\\n\\nParagraf kedua keterbukaan akses.",
          services: ["Layanan Digital", "Layanan Sirkulasi"],
        },
        branding: {
          motto: "Motto Institusi Kami",
        },
      });

      expect(html).toContain("Tentang Repositori Suaka");
      expect(html).toContain("Motto Institusi Kami");
      expect(html).toContain("Paragraf pertama mandat repositori.");
      expect(html).toContain("Paragraf kedua keterbukaan akses.");
      expect(html).toContain("Layanan Digital");
      expect(html).toContain("Layanan Sirkulasi");
    });

    it("should render fallback text when content or services are empty", () => {
      const html = render({
        about: {
          heading: "Profil Kosong",
          content: "",
          services: [],
        },
      });

      expect(html).toContain(
        "Informasi profil repositori belum tersedia saat ini.",
      );
      expect(html).toContain(
        "Daftar layanan perpustakaan belum dikonfigurasi.",
      );
    });

    it("should render offline alert when offline is true", () => {
      const html = render({
        offline: true,
      });

      expect(html).toContain("Mode Luring Aktif");
      expect(html).toContain("basis data sedang dalam pemeliharaan berkala");
      // Konten utama tidak dirender saat offline
      expect(html).not.toContain("Profil &amp; Mandat Repositori");
    });

    it("should correctly split paragraphs with CRLF (Windows) and spaced line breaks", () => {
      const html = render({
        about: {
          heading: "Tentang Repositori",
          content: "Paragraf Satu\r\n\r\nParagraf Dua\r\n   \r\nParagraf Tiga",
          services: ["Layanan Satu"],
        },
      });

      expect(html).toContain("<p class=\"text-justify whitespace-pre-line\">Paragraf Satu</p>");
      expect(html).toContain("<p class=\"text-justify whitespace-pre-line\">Paragraf Dua</p>");
      expect(html).toContain("<p class=\"text-justify whitespace-pre-line\">Paragraf Tiga</p>");
    });

    it("should handle null or non-string content gracefully without error", () => {
      expect(() => {
        render({
          about: {
            heading: "Tanpa Konten",
            content: null,
            services: null,
          },
        });
      }).not.toThrow();

      const html = render({
        about: {
          heading: "Konten Angka",
          content: 12345,
          services: "bukan array",
        },
      });
      expect(html).toContain("Informasi profil repositori belum tersedia saat ini.");
      expect(html).toContain("Daftar layanan perpustakaan belum dikonfigurasi.");
    });

    it("should enforce content-agnostic dynamic rendering without fake static micro-cards", () => {
      const html = render();

      expect(html).not.toContain("Digital Archive");
      expect(html).not.toContain("Bebas Plagiasi");
      expect(html).toContain("Profil &amp; Mandat Repositori");
      expect(html).toContain("text-justify whitespace-pre-line");
    });

    it("should render repository services catalog link and contact assistance CTA", () => {
      const html = render();

      expect(html).toContain('href="/services"');
      expect(html).toContain("Semua Layanan");
      expect(html).toContain('href="/contact"');
    });

    it("should handle completely empty locals without throwing ReferenceError", () => {
      let html = "";
      expect(() => {
        html = ejs.render(templateRaw, {});
      }).not.toThrow();

      expect(html).toContain("Tentang Repositori");
      expect(html).toContain("Informasi profil repositori belum tersedia saat ini.");
      expect(html).toContain("Daftar layanan perpustakaan belum dikonfigurasi.");
      expect(html).toContain("Hubungi Pustakawan");
    });

    it("should trim and fallback when heading or motto are whitespace-only", () => {
      const html = render({
        about: {
          heading: "   ",
          content: "Valid content.",
          services: ["Service A"],
        },
        branding: {
          motto: "   ",
        },
      });

      expect(html).toContain("Tentang Repositori");
      expect(html).toContain("Discover groundbreaking research across every faculty.");
      expect(html).not.toMatch(/<h1[^>]*>\s*<\/h1>/);
    });

    it("should render service count pill badge with accredited styling", () => {
      const html = render({
        about: {
          heading: "Layanan Repository",
          content: "Deskripsi",
          services: ["Layanan 1", "Layanan 2", "Layanan 3"],
        },
      });

      expect(html).toMatch(/rounded-full[^"]*bg-indigo-50[^"]*text-indigo-700[^"]*tabular-nums/);
      expect(html).toContain("3 Layanan");
    });

    it("should render centered anonymous guest notice and responsive flex-wrap strips", () => {
      const html = render();

      expect(html).toContain("text-center");
      expect(html).toContain("flex-wrap");
    });

    it("should safely parse services when passed as a JSON string", () => {
      const html = render({
        about: {
          heading: "Dynamic Services",
          content: "Valid content.",
          services: JSON.stringify(["Layanan Preservasi", "Konsultasi Skripsi"]),
        },
      });

      expect(html).toContain("2 Layanan");
      expect(html).toContain("Layanan Preservasi");
      expect(html).toContain("Konsultasi Skripsi");
    });

    it("should trim and fallback to SUAKA when university names are whitespace-only", () => {
      const html = render({
        branding: {
          citationUniversityName: "   ",
          universityName: "   ",
        },
      });

      expect(html).toContain("SUAKA");
      expect(html).not.toMatch(/<span[^>]*class="[^"]*uppercase[^"]*"[^>]*>\s*<\/span>/);
    });

    it("should display fallback when content is whitespace-only with newlines", () => {
      const html = render({
        about: {
          heading: "Judul",
          content: "   \n\n   \r\n\r\n   ",
          services: [],
        },
      });

      expect(html).toContain("Informasi profil repositori belum tersedia saat ini.");
    });

    it("should have contact assistance link to /contact with general help text and NO public login buttons", () => {
      const html = render();

      expect(html).toContain('href="/contact"');
      expect(html).toContain("Hubungi Pustakawan");
      expect(html).toContain(
        "Hubungi staf perpustakaan untuk bantuan penelusuran referensi, konsultasi riset, atau permohonan akses naskah akademik."
      );
      // Memastikan batasan mutlak SUAKA: tidak ada login publik
      expect(html).not.toMatch(/href="\/auth\/login"/i);
      expect(html).not.toMatch(/<button[^>]*>\s*Login/i);
    });
  });
});
