import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import {
  createMockRequest,
  createMockResponse,
} from "../helpers/testHelpers.js";
import prisma from "../../src/config/database.js";
import { refreshContactSettings } from "../../src/services/systemSettingsService.js";
import { contactPage } from "../../src/controllers/publicController.js";
import fs from "fs";
import path from "path";
import ejs from "ejs";

describe("Public Contact Page Suite (Ponytail & Bilingual)", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    if (prisma?.systemSetting?.findMany) {
      jest.spyOn(prisma.systemSetting, "findMany").mockResolvedValue([]);
    }
    await refreshContactSettings();
  });

  describe("1. Controller publicController.contactPage", () => {
    it("should fetch contact settings and render public/contact with dynamic localized title", async () => {
      const mockSettings = [
        { settingKey: "contact.heading", settingValue: "Hubungi Perpustakaan" },
        { settingKey: "contact.subheading", settingValue: "Silakan hubungi kami untuk bantuan naskah." },
        { settingKey: "contact.address", settingValue: "Jl. Rektorat No. 1" },
        { settingKey: "contact.phone", settingValue: "+6281234567890" },
        { settingKey: "contact.email", settingValue: "perpustakaan@universitas.ac.id" },
        { settingKey: "contact.hours", settingValue: "Senin - Jumat 08:00 - 16:00" },
        { settingKey: "contact.mapUrl", settingValue: "https://maps.google.com/?q=garut" },
      ];

      jest.spyOn(prisma.systemSetting, "findMany").mockResolvedValue(mockSettings);
      await refreshContactSettings();

      const req = createMockRequest();
      req.getLocale = jest.fn().mockReturnValue("id");
      req.t = jest.fn().mockReturnValue("Hubungi Kami");
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await contactPage(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "public/contact",
        {
          title: "Hubungi Kami",
          contact: {
            heading: "Hubungi Perpustakaan",
            subheading: "Silakan hubungi kami untuk bantuan naskah.",
            address: "Jl. Rektorat No. 1",
            phone: "+6281234567890",
            email: "perpustakaan@universitas.ac.id",
            hours: "Senin - Jumat 08:00 - 16:00",
            mapUrl: "https://maps.google.com/?q=garut",
          },
          offline: false,
        }
      );
      expect(next).not.toHaveBeenCalled();
    });

    it("should pass error to next if renderWithLayout throws", async () => {
      const renderError = new Error("Rendering template failed");
      const req = createMockRequest();
      const res = createMockResponse();
      res.renderWithLayout = jest.fn().mockImplementation(() => {
        throw renderError;
      });
      const next = jest.fn();

      await contactPage(req, res, next);

      expect(next).toHaveBeenCalledWith(renderError);
    });

    it("should use English title when locale is en", async () => {
      const req = createMockRequest();
      req.getLocale = jest.fn().mockReturnValue("en");
      req.t = jest.fn().mockReturnValue("Contact Us");
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await contactPage(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "public/contact",
        expect.objectContaining({
          title: "Contact Us",
        })
      );
    });
  });

  describe("2. Ponytail Template Guard & Semantics (views/public/contact.ejs)", () => {
    const templatePath = path.resolve(process.cwd(), "views/public/contact.ejs");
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

    it("should NOT have hardcoded non-standard hex colors", () => {
      expect(templateContent).not.toMatch(/#2563EB/i);
      expect(templateContent).not.toMatch(/#0F172A/i);
      expect(templateContent).not.toMatch(/#DBEAFE/i);
      expect(templateContent).not.toMatch(/#FEF3C7/i);
      expect(templateContent).not.toMatch(/#FDE68A/i);
    });

    it("should use semantic Tailwind layout classes matching DESIGN.md", () => {
      expect(templateContent).toMatch(/grid-cols-1/);
      expect(templateContent).toMatch(/lg:grid-cols-12/);
      expect(templateContent).toMatch(/rounded-xl/);
      expect(templateContent).toMatch(/border-slate-200/);
      expect(templateContent).toMatch(/text-indigo-600/);
    });
  });

  describe("3. Dynamic Rendering & Functional Contract", () => {
    const templatePath = path.resolve(process.cwd(), "views/public/contact.ejs");

    it("should correctly render contact info (email, address, phone, hours)", () => {
      const mockContact = {
        heading: "Hubungi Layanan",
        subheading: "Layanan informasi skripsi",
        address: "Gedung Perpustakaan Lt. 2\nJl. Raya No. 123",
        phone: "+62 812 3456 7890",
        email: "perpus@kampus.ac.id",
        hours: "Senin - Jumat\n08.00 - 16.00 WIB",
        mapUrl: "https://www.google.com/maps/embed?pb=xxx",
      };

      const html = ejs.render(
        fs.readFileSync(templatePath, "utf-8"),
        {
          contact: mockContact,
          offline: false,
          locale: "id",
          t: (key, fallback) => fallback || key,
        },
        { filename: templatePath }
      );

      expect(html).toContain("Hubungi Layanan");
      expect(html).toContain("Layanan informasi skripsi");
      expect(html).toContain("perpus@kampus.ac.id");
      expect(html).toContain('href="mailto:perpus@kampus.ac.id"');
      expect(html).toContain("+62 812 3456 7890");
      expect(html).toContain('href="tel:+6281234567890"');
      expect(html).toContain("Gedung Perpustakaan Lt. 2");
      expect(html).toContain("Senin - Jumat");
      expect(html).toContain('src="https://www.google.com/maps/embed?pb=xxx"');
    });

    it("should render map empty state when mapUrl is not provided", () => {
      const html = ejs.render(
        fs.readFileSync(templatePath, "utf-8"),
        {
          contact: {
            address: "Kampus Utama",
          },
          offline: false,
          locale: "id",
          t: (key, fallback) => fallback || key,
        },
        { filename: templatePath }
      );

      expect(html).not.toContain("<iframe");
      expect(html).toContain("Peta lokasi belum tersedia.");
      expect(html).toContain("Kampus Utama");
    });

    it("should render offline banner when offline is true", () => {
      const html = ejs.render(
        fs.readFileSync(templatePath, "utf-8"),
        {
          contact: {},
          offline: true,
          locale: "id",
          t: (key, fallback) => fallback || key,
        },
        { filename: templatePath }
      );

      expect(html).toContain("Mode Offline");
      expect(html).toContain("Informasi kontak sementara tidak tersedia.");
    });

    it("should handle completely empty locals gracefully without throwing ReferenceError", () => {
      expect(() => {
        ejs.render(
          fs.readFileSync(templatePath, "utf-8"),
          {},
          { filename: templatePath }
        );
      }).not.toThrow();
    });

    it("should render English UI text when locale is en", () => {
      const html = ejs.render(
        fs.readFileSync(templatePath, "utf-8"),
        {
          contact: {},
          offline: true,
          locale: "en",
          t: (key, fallback) => {
            const enDict = {
              "contact.label": "Contact Us",
              "contact.title": "Contact Us",
              "contact.fields.email": "Email",
              "contact.fields.address": "Address",
              "contact.fields.phone": "Phone",
              "contact.fields.hours": "Opening Hours",
              "contact.mapNotAvailable": "Map not available.",
              "offline.title": "Offline Mode",
              "offline.contact": "Contact information is temporarily unavailable.",
            };
            return enDict[key] || fallback || key;
          },
        },
        { filename: templatePath }
      );

      expect(html).toContain("Contact Us");
      expect(html).toContain("Opening Hours");
      expect(html).toContain("Map not available.");
      expect(html).toContain("Offline Mode");
    });
  });
});
