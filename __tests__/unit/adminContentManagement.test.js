import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import fs from "fs";
import path from "path";
import {
  createMockRequest,
  createMockResponse,
} from "../helpers/testHelpers.js";
import prisma from "../../src/config/database.js";
import * as adminServiceController from "../../src/controllers/adminServiceController.js";
import * as adminFaqController from "../../src/controllers/adminFaqController.js";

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
});
