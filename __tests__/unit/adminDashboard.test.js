import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import fs from "fs";
import path from "path";
import ejs from "ejs";
import {
  createMockRequest,
  createMockResponse,
} from "../helpers/testHelpers.js";
import prisma from "../../src/config/database.js";
import { dashboard } from "../../src/controllers/adminController.js";

describe("Admin Dashboard Suite (Fase 2 Ponytail & DESIGN.md Guard)", () => {
  const dashboardViewPath = path.resolve(process.cwd(), "views/admin/dashboard.ejs");

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("1. Template Guard & DESIGN.md Conformance (views/admin/dashboard.ejs)", () => {
    it("should have ZERO inline <style> tags and ZERO style='...' attributes", () => {
      const templateContent = fs.readFileSync(dashboardViewPath, "utf-8");
      const styleTagMatches = templateContent.match(/<style\b[^>]*>([\s\S]*?)<\/style>/gi);
      const inlineStyleMatches = templateContent.match(/\bstyle\s*=\s*["'][^"']*["']/gi);

      expect(styleTagMatches).toBeNull();
      expect(inlineStyleMatches).toBeNull();
    });

    it("should have ZERO forbidden gradients (bg-gradient-to-*, from-*, to-*, via-*)", () => {
      const templateContent = fs.readFileSync(dashboardViewPath, "utf-8");
      expect(templateContent).not.toMatch(/bg-gradient-to-[trbl]+/i);
      expect(templateContent).not.toMatch(/\bfrom-(?:amber|indigo|slate|emerald|blue|rose)-\d+/i);
      expect(templateContent).not.toMatch(/\bto-(?:amber|indigo|slate|emerald|blue|rose)-\d+/i);
    });

    it("should use tabular-nums on all headline metric figures and numeric counters", () => {
      const templateContent = fs.readFileSync(dashboardViewPath, "utf-8");
      const tabularMatches = templateContent.match(/tabular-nums/g);
      expect(tabularMatches).not.toBeNull();
      expect(tabularMatches.length).toBeGreaterThanOrEqual(4);
    });

    it("should NOT contain deprecated routes like /admin/review", () => {
      const templateContent = fs.readFileSync(dashboardViewPath, "utf-8");
      expect(templateContent).not.toContain("/admin/review?");
      expect(templateContent).not.toContain("/admin/review'");
      expect(templateContent).not.toContain('/admin/review"');
    });

    it("should render Settings link when isSuperAdmin is true, and render Embargo link when false", () => {
      const templateContent = fs.readFileSync(dashboardViewPath, "utf-8");

      const superAdminHtml = ejs.render(
        templateContent,
        {
          hasUrgentTasks: false,
          adminName: "Super Admin",
          isSuperAdmin: true,
          stats: {
            totalTheses: 42,
            approvedTheses: 35,
            pendingReviews: 7,
            expiringEmbargoCount: 2,
            weekSubmissions: 3,
          },
          priorityTasks: [],
          activityStream: [],
        },
        { filename: dashboardViewPath }
      );

      expect(superAdminHtml).toContain('href="/admin/settings"');
      expect(superAdminHtml).toContain("Pengaturan Sistem");
      expect(superAdminHtml).not.toContain('href="/admin/embargo"');

      const regularAdminHtml = ejs.render(
        templateContent,
        {
          hasUrgentTasks: false,
          adminName: "Staff Admin",
          isSuperAdmin: false,
          stats: {
            totalTheses: 42,
            approvedTheses: 35,
            pendingReviews: 7,
            expiringEmbargoCount: 2,
            weekSubmissions: 0,
          },
          priorityTasks: [],
          activityStream: [],
        },
        { filename: dashboardViewPath }
      );

      expect(regularAdminHtml).not.toContain('href="/admin/settings"');
      expect(regularAdminHtml).toContain('href="/admin/embargo"');
      expect(regularAdminHtml).toContain("Kelola Embargo");
    });

    it("should render Tugas Prioritas instead of English Priority Inbox", () => {
      const templateContent = fs.readFileSync(dashboardViewPath, "utf-8");
      expect(templateContent).toContain("Tugas Prioritas");
      expect(templateContent).not.toContain("Priority Inbox");
    });

    it("should render English texts when locale is 'en' and Indonesian when 'id'", () => {
      const templateContent = fs.readFileSync(dashboardViewPath, "utf-8");
      const enJson = JSON.parse(fs.readFileSync(path.resolve("src/locales/en.json"), "utf-8"));
      const idJson = JSON.parse(fs.readFileSync(path.resolve("src/locales/id.json"), "utf-8"));

      const tEn = (key, fallback) => {
        const parts = key.split(".");
        let curr = enJson;
        for (const p of parts) curr = curr?.[p];
        return typeof curr === "string" ? curr : fallback;
      };

      const tId = (key, fallback) => {
        const parts = key.split(".");
        let curr = idJson;
        for (const p of parts) curr = curr?.[p];
        return typeof curr === "string" ? curr : fallback;
      };

      const renderData = {
        hasUrgentTasks: false,
        adminName: "Super Admin",
        isSuperAdmin: true,
        stats: {
          totalTheses: 42,
          approvedTheses: 35,
          pendingReviews: 7,
          expiringEmbargoCount: 2,
          weekSubmissions: 3,
        },
        priorityTasks: [],
        activityStream: [],
      };

      const enHtml = ejs.render(templateContent, { ...renderData, t: tEn, locale: "en" }, { filename: dashboardViewPath });
      expect(enHtml).toContain("Total Theses");
      expect(enHtml).toContain("Approved");
      expect(enHtml).toContain("Action Required");
      expect(enHtml).toContain("Priority Tasks");
      expect(enHtml).toContain("Recent Activity");
      expect(enHtml).toContain("Upload Thesis");

      const idHtml = ejs.render(templateContent, { ...renderData, t: tId, locale: "id" }, { filename: dashboardViewPath });
      expect(idHtml).toContain("Total Skripsi");
      expect(idHtml).toContain("Disetujui");
      expect(idHtml).toContain("Perlu Tindakan");
      expect(idHtml).toContain("Tugas Prioritas");
      expect(idHtml).toContain("Aktivitas Terbaru");
      expect(idHtml).toContain("Unggah Skripsi");
    });

    it("should render urgent alert banner only when hasUrgentTasks is true", () => {
      const templateContent = fs.readFileSync(dashboardViewPath, "utf-8");

      const withUrgentHtml = ejs.render(
        templateContent,
        {
          hasUrgentTasks: true,
          adminName: "Admin",
          isSuperAdmin: true,
          stats: {
            totalTheses: 10,
            approvedTheses: 8,
            pendingReviews: 2,
            expiringEmbargoCount: 1,
            weekSubmissions: 0,
          },
          priorityTasks: [
            {
              type: "review",
              title: "Tesis Mendesak",
              subtitle: "3 days ago",
              urgent: true,
              link: "/admin/theses/1/edit",
              actions: [{ label: "Review", href: "/admin/theses/1/edit", primary: true }],
            },
          ],
          activityStream: [],
        },
        { filename: dashboardViewPath }
      );

      expect(withUrgentHtml).toContain("Perlu Tindakan Segera");
      expect(withUrgentHtml).toContain("Mendesak");

      const withoutUrgentHtml = ejs.render(
        templateContent,
        {
          hasUrgentTasks: false,
          adminName: "Admin",
          isSuperAdmin: true,
          stats: {
            totalTheses: 10,
            approvedTheses: 10,
            pendingReviews: 0,
            expiringEmbargoCount: 0,
            weekSubmissions: 0,
          },
          priorityTasks: [],
          activityStream: [],
        },
        { filename: dashboardViewPath }
      );

      expect(withoutUrgentHtml).not.toContain("Perlu Tindakan Segera");
      expect(withoutUrgentHtml).toContain("Semua Terkendali!");
    });
  });

  describe("2. Controller Logic (adminController.dashboard)", () => {
    it("should accurately calculate pendingReviews from DRAFT status and approvedTheses from APPROVED", async () => {
      jest.spyOn(prisma.faculty, "count").mockResolvedValue(5);
      jest.spyOn(prisma.department, "count").mockResolvedValue(12);
      jest.spyOn(prisma.lecturer, "count").mockResolvedValue(40);
      jest.spyOn(prisma.thesis, "groupBy").mockResolvedValue([
        { status: "APPROVED", _count: { status: 120 } },
        { status: "DRAFT", _count: { status: 15 } },
      ]);
      jest.spyOn(prisma.user, "groupBy").mockResolvedValue([
        { role: "SUPER_ADMIN", _count: { role: 1 } },
        { role: "ADMIN", _count: { role: 3 } },
      ]);

      // Mock recent approved submissions
      jest.spyOn(prisma.thesis, "findMany")
        .mockResolvedValueOnce([]) // recentSubmissionsRaw (APPROVED)
        .mockResolvedValueOnce([  // draftSubmissionsRaw (DRAFT)
          {
            id: 99,
            title: "Pengaruh AI pada Layanan Perpustakaan",
            authorName: "Budi Santoso",
            submittedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000), // 4 days ago -> urgent
            status: "DRAFT",
            submitter: { name: "Budi Santoso", username: "budi" },
            department: { name: "Teknik Informatika" },
          },
        ])
        .mockResolvedValueOnce([]) // mostViewedThesesRaw
        .mockResolvedValueOnce([]); // recentActivity

      jest.spyOn(prisma.thesis, "count")
        .mockResolvedValueOnce(2) // todayStats
        .mockResolvedValueOnce(8); // weekStats

      jest.spyOn(prisma.thesisFile, "findMany").mockResolvedValueOnce([
        {
          id: 101,
          accessLevel: "EMBARGOED",
          embargoUntil: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), // 2 days -> urgent
          thesis: { id: 88, title: "Embargoed Research" },
        },
      ]);

      const req = createMockRequest();
      req.user = { id: 1, name: "Pak Perpustakaan", username: "pustakawan", role: "SUPER_ADMIN" };
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await dashboard(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledTimes(1);
      const [viewName, viewData] = res.renderWithLayout.mock.calls[0];

      expect(viewName).toBe("admin/dashboard");
      expect(viewData.isSuperAdmin).toBe(true);
      expect(viewData.stats.pendingReviews).toBe(15);
      expect(viewData.stats.approvedTheses).toBe(120);
      expect(viewData.stats.totalTheses).toBe(135);
      expect(viewData.stats.expiringEmbargoCount).toBe(1);
      expect(viewData.hasUrgentTasks).toBe(true);
      expect(viewData.breadcrumbs).toEqual([]);

      // Verify valid review link
      expect(viewData.priorityTasks.length).toBe(2);
      const reviewTask = viewData.priorityTasks.find(t => t.type === "review");
      expect(reviewTask).toBeDefined();
      expect(reviewTask.link).toBe("/admin/theses/99/edit");
      expect(reviewTask.actions[0].href).toBe("/admin/theses/99/edit");
      expect(reviewTask.urgent).toBe(true);
      expect(reviewTask.subtitle).toContain("Draf skripsi menunggu peninjauan");
      expect(reviewTask.actions[0].label).toBe("Tinjau");

      const embargoTask = viewData.priorityTasks.find(t => t.type === "embargo");
      expect(embargoTask).toBeDefined();
      expect(embargoTask.link).toBe("/admin/embargo");
      expect(embargoTask.urgent).toBe(true);
      expect(embargoTask.subtitle).toContain("Masa embargo berakhir");
      expect(embargoTask.actions[0].label).toBe("Kelola");

      expect(next).not.toHaveBeenCalled();
    });

    it("should set isSuperAdmin to false when req.user.role is ADMIN", async () => {
      jest.spyOn(prisma.faculty, "count").mockResolvedValue(1);
      jest.spyOn(prisma.department, "count").mockResolvedValue(1);
      jest.spyOn(prisma.lecturer, "count").mockResolvedValue(1);
      jest.spyOn(prisma.thesis, "groupBy").mockResolvedValue([]);
      jest.spyOn(prisma.user, "groupBy").mockResolvedValue([]);
      jest.spyOn(prisma.thesis, "findMany").mockResolvedValue([]);
      jest.spyOn(prisma.thesis, "count").mockResolvedValue(0);
      jest.spyOn(prisma.thesisFile, "findMany").mockResolvedValue([]);

      const req = createMockRequest();
      req.user = { id: 2, name: "Staff Biasa", username: "staff01", role: "ADMIN" };
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await dashboard(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledTimes(1);
      const [, viewData] = res.renderWithLayout.mock.calls[0];
      expect(viewData.isSuperAdmin).toBe(false);
      expect(viewData.stats.pendingReviews).toBe(0);
      expect(viewData.stats.approvedTheses).toBe(0);
      expect(viewData.stats.totalTheses).toBe(0);
      expect(viewData.hasUrgentTasks).toBe(false);
    });
  });
});
