import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import fs from "fs";
import path from "path";
import ejs from "ejs";
import {
  createMockRequest,
  createMockResponse,
} from "../helpers/testHelpers.js";
import prisma from "../../src/config/database.js";
import statsService from "../../src/services/statsService.js";
import { index, exportReport } from "../../src/controllers/statisticsController.js";

describe("Admin Statistics Suite (Ponytail & DESIGN.md Conformance)", () => {
  const statisticsViewPath = path.resolve(process.cwd(), "views/admin/statistics.ejs");

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("1. Template Guard & DESIGN.md Conformance (views/admin/statistics.ejs)", () => {
    it("should have ZERO inline <style> tags and ZERO style='...' attributes", () => {
      const templateContent = fs.readFileSync(statisticsViewPath, "utf-8");
      const styleTagMatches = templateContent.match(/<style\b[^>]*>([\s\S]*?)<\/style>/gi);
      const inlineStyleMatches = templateContent.match(/\bstyle\s*=\s*["'][^"']*["']/gi);

      expect(styleTagMatches).toBeNull();
      expect(inlineStyleMatches).toBeNull();
    });

    it("should have ZERO forbidden gradients (bg-gradient-to-*, linear-gradient, velocity-hot)", () => {
      const templateContent = fs.readFileSync(statisticsViewPath, "utf-8");
      expect(templateContent).not.toMatch(/bg-gradient-to-[trbl]+/i);
      expect(templateContent).not.toContain("linear-gradient");
      expect(templateContent).not.toContain("velocity-hot");
      expect(templateContent).not.toContain("velocity-strong");
      expect(templateContent).not.toContain("velocity-steady");
    });

    it("should use tabular-nums on metric figures and counters", () => {
      const templateContent = fs.readFileSync(statisticsViewPath, "utf-8");
      const tabularMatches = templateContent.match(/tabular-nums/g);
      expect(tabularMatches).not.toBeNull();
      expect(tabularMatches.length).toBeGreaterThanOrEqual(8);
    });

    it("should have ZERO mojibake characters (Â·, â†—, â†˜, â€”)", () => {
      const templateContent = fs.readFileSync(statisticsViewPath, "utf-8");
      expect(templateContent).not.toContain("Â·");
      expect(templateContent).not.toContain("â†—");
      expect(templateContent).not.toContain("â†˜");
      expect(templateContent).not.toContain("â€”");
    });

    it("should have ZERO dead CSS classes (data-table, tooltip)", () => {
      const templateContent = fs.readFileSync(statisticsViewPath, "utf-8");
      expect(templateContent).not.toMatch(/class=["'][^"']*\bdata-table\b[^"']*["']/);
      expect(templateContent).not.toMatch(/class=["'][^"']*\btooltip\b[^"']*["']/);
    });

    it("should implement keyboard accessible velocity tooltip with :aria-expanded and focus listeners", () => {
      const templateContent = fs.readFileSync(statisticsViewPath, "utf-8");
      expect(templateContent).toContain(':aria-expanded="open.toString()"');
      expect(templateContent).toContain('@focus="open = true"');
      expect(templateContent).toContain('@blur="open = false"');
      expect(templateContent).toContain('@keydown.escape.window="open = false"');
    });

    it("should configure Inter font family in Chart.js defaults according to DESIGN.md", () => {
      const templateContent = fs.readFileSync(statisticsViewPath, "utf-8");
      expect(templateContent).toContain("family: 'Inter, system-ui, -apple-system, sans-serif'");
    });

    it("should render cleanly with empty/default stats without errors", () => {
      const templateContent = fs.readFileSync(statisticsViewPath, "utf-8");
      const mockEmptyStats = statsService.createEmptyGlobalStats();

      const html = ejs.render(
        templateContent,
        {
          stats: mockEmptyStats,
          warningMessage: null,
          faculties: [{ id: "f1", name: "Fakultas Teknik" }],
          departments: [{ id: "d1", name: "Informatika", faculty: { id: "f1", name: "Fakultas Teknik" } }],
          researchMethods: [{ value: "QUANTITATIVE", label: "Kuantitatif" }],
          filters: { startYear: "", endYear: "", facultyId: "", departmentId: "", method: "" },
          locals: {}
        },
        { filename: statisticsViewPath }
      );

      expect(html).toContain("Statistics & Insights");
      expect(html).toContain("Total Theses");
      expect(html).toContain("Export Thesis Data");
      expect(html).toContain("Refresh Data");
    });

    it("should render populated statistics cards and tables cleanly", () => {
      const templateContent = fs.readFileSync(statisticsViewPath, "utf-8");
      const mockStats = {
        totals: {
          totalTheses: 120,
          totalViews: 3500,
          totalDownloads: 850,
          viewsThisMonth: 120,
          viewsChange: 15.5,
          downloadsThisMonth: 45,
          downloadsChange: -5.2
        },
        facultyDistribution: [{ facultyName: "Fakultas Teknik", thesisCount: 80 }],
        departmentDistribution: [{ departmentName: "Informatika", thesisCount: 50 }],
        methodDistribution: [{ label: "Kuantitatif", thesisCount: 75 }],
        topKeywords: [{ keyword: "machine learning", count: 24 }],
        recentEvents: [
          {
            createdAt: new Date().toISOString(),
            eventType: "THESIS_VIEW",
            thesisTitle: "Sistem Informasi Repositori",
            authorName: "Mahasiswa Contoh",
            graduationYear: 2024,
            fileType: "PDF",
            filename: "bab1.pdf"
          }
        ],
        topViewed: [
          {
            title: "Analisis Algoritma",
            author: "Ahmad",
            department: "Informatika",
            faculty: "Teknik",
            viewCount: 250,
            downloadCount: 40,
            velocity: 25.4,
            daysSincePublished: 10
          }
        ],
        topDownloaded: [
          {
            title: "Implementasi AI",
            author: "Budi",
            department: "Sistem Informasi",
            faculty: "Teknik",
            downloadCount: 150,
            velocity: 12.0,
            daysSincePublished: 12
          }
        ],
        timeline: {
          labels: ["01 Jan", "02 Jan"],
          views: [10, 20],
          downloads: [2, 5]
        }
      };

      const html = ejs.render(
        templateContent,
        {
          stats: mockStats,
          warningMessage: null,
          faculties: [{ id: "f1", name: "Teknik" }],
          departments: [{ id: "d1", name: "Informatika", faculty: { id: "f1", name: "Teknik" } }],
          researchMethods: [{ value: "QUANTITATIVE", label: "Kuantitatif" }],
          filters: { startYear: "", endYear: "", facultyId: "", departmentId: "", method: "" },
          locals: {}
        },
        { filename: statisticsViewPath }
      );

      expect(html).toContain("Analisis Algoritma");
      expect(html).toContain("Implementasi AI");
      expect(html).toContain("Hot");
      expect(html).toContain("Strong");
      expect(html).toContain("machine learning");
    });

    it("should defensively render without errors when stats payload has missing or malformed fields", () => {
      const templateContent = fs.readFileSync(statisticsViewPath, "utf-8");
      const malformedStats = {
        totals: {
          totalTheses: 10,
          viewsChange: undefined,
          downloadsChange: null
        },
        timeline: {
          labels: ["01 Jan"],
          views: undefined,
          downloads: undefined
        },
        topViewed: [
          {
            title: null,
            author: "Tester",
            department: "TI",
            faculty: "FT",
            velocity: undefined,
            daysSincePublished: 1
          }
        ],
        topDownloaded: [
          {
            title: undefined,
            author: "Tester",
            department: "TI",
            faculty: "FT",
            velocity: null,
            daysSincePublished: 1
          }
        ]
      };

      const html = ejs.render(
        templateContent,
        {
          stats: malformedStats,
          warningMessage: null,
          faculties: [],
          departments: [],
          researchMethods: [],
          filters: {},
          locals: {}
        },
        { filename: statisticsViewPath }
      );

      expect(html).toContain("Statistics & Insights");
      expect(html).toContain("Untitled");
    });

    it("should implement unified SUAKA_CHART palette and sparkline definitions in script", () => {
      const templateContent = fs.readFileSync(statisticsViewPath, "utf-8");
      expect(templateContent).toContain("const SUAKA_CHART = {");
      expect(templateContent).toContain("indigo: {");
      expect(templateContent).toContain("amber: {");
      expect(templateContent).toContain("teal: {");
      expect(templateContent).toContain("sky: {");
      expect(templateContent).toContain("methodPalette: [");
      expect(templateContent).toContain("initSparkline(");
      expect(templateContent).toContain("stats-growth-chart");
    });

    it("should render tabbed leaderboard and anchor navigation for analyst layout", () => {
      const templateContent = fs.readFileSync(statisticsViewPath, "utf-8");
      expect(templateContent).toContain("x-data=\"{ activeTab: 'viewed' }\"");
      expect(templateContent).toContain("href=\"#section-trend\"");
      expect(templateContent).toContain("href=\"#section-growth\"");
      expect(templateContent).toContain("href=\"#section-faculties\"");
      expect(templateContent).toContain("href=\"#section-programs\"");
      expect(templateContent).toContain("href=\"#section-methods\"");
      expect(templateContent).toContain("href=\"#section-rankings\"");
      expect(templateContent).toContain("href=\"#section-export\"");
    });

    it("should render smart delta badge with low volume label when baseline < 20", () => {
      const templateContent = fs.readFileSync(statisticsViewPath, "utf-8");
      const lowVolumeStats = {
        totals: {
          totalTheses: 10,
          totalViews: 15,
          totalDownloads: 5,
          viewsThisMonth: 15,
          viewsLastMonth: 5,
          viewsChange: 100.0,
          downloadsThisMonth: 5,
          downloadsLastMonth: 2,
          downloadsChange: -50.0
        },
        timeline: { labels: [], views: [], downloads: [] },
        facultyDistribution: [],
        departmentDistribution: [],
        methodDistribution: [],
        yearDistribution: [],
        topKeywords: [],
        recentEvents: [],
        topViewed: [],
        topDownloaded: []
      };

      const html = ejs.render(
        templateContent,
        {
          stats: lowVolumeStats,
          warningMessage: null,
          faculties: [],
          departments: [],
          researchMethods: [],
          filters: {},
          locals: {}
        },
        { filename: statisticsViewPath }
      );

      expect(html).toContain("low volume");
    });
  });

  describe("2. Controller Logic (statisticsController.index)", () => {
    it("should render with empty breadcrumbs and accurate payload", async () => {
      const mockGlobalStats = statsService.createEmptyGlobalStats();
      jest.spyOn(statsService, "getGlobalStats").mockResolvedValue(mockGlobalStats);
      jest.spyOn(prisma.faculty, "findMany").mockResolvedValue([
        { id: "f1", name: "Fakultas Ilmu Komputer" }
      ]);
      jest.spyOn(prisma.department, "findMany").mockResolvedValue([
        { id: "d1", name: "Teknik Informatika", faculty: { id: "f1", name: "Fakultas Ilmu Komputer" } }
      ]);
      jest.spyOn(prisma.researchMethod, "findMany").mockResolvedValue([
        { code: "QUANTITATIVE", name: "Kuantitatif" }
      ]);

      const req = createMockRequest({ query: { refresh: "false" } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await index(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledTimes(1);
      const [viewName, viewData, layoutName] = res.renderWithLayout.mock.calls[0];

      expect(viewName).toBe("admin/statistics");
      expect(layoutName).toBe("layouts/admin");
      expect(viewData.breadcrumbs).toEqual([]);
      expect(viewData.pageTitle).toBe("Statistics");
      expect(viewData.faculties).toHaveLength(1);
      expect(viewData.departments).toHaveLength(1);
      expect(viewData.researchMethods).toEqual([{ value: "QUANTITATIVE", label: "Kuantitatif" }]);
      expect(next).not.toHaveBeenCalled();
    });

    it("should pass error to next if query fails", async () => {
      const dbError = new Error("Database connection failed");
      jest.spyOn(statsService, "getGlobalStats").mockRejectedValue(dbError);

      const req = createMockRequest();
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await index(req, res, next);

      expect(res.renderWithLayout).not.toHaveBeenCalled();
      expect(next).toHaveBeenCalledWith(dbError);
    });
  });

  describe("3. Export Logic (statisticsController.exportReport)", () => {
    it("should return 400 for unsupported format", async () => {
      const req = createMockRequest({ query: { format: "xml" } });
      const res = createMockResponse();
      const next = jest.fn();

      await exportReport(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ success: false, message: expect.stringContaining("Unsupported export format") })
      );
    });

    it("should return 400 when startYear > endYear", async () => {
      const req = createMockRequest({ query: { format: "csv", startYear: "2025", endYear: "2020" } });
      const res = createMockResponse();
      const next = jest.fn();

      await exportReport(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ success: false, message: expect.stringContaining("Start year must be before or equal to end year") })
      );
    });

    it("should export CSV with UTF-8 BOM and headers by default", async () => {
      jest.spyOn(prisma.thesis, "findMany").mockResolvedValue([
        {
          id: "t1",
          title: "Studi Penerapan AI",
          titleEn: "Study on AI Implementation",
          status: "APPROVED",
          authorName: "Siti Rahma",
          studentId: "12345678",
          graduationYear: 2024,
          defenseDate: null,
          researchMethodCode: "QUANTITATIVE",
          viewCount: 15,
          downloadCount: 3,
          createdAt: new Date(),
          submittedAt: new Date(),
          publishedAt: new Date(),
          updatedAt: new Date(),
          abstractId: "Abstrak riset",
          abstractEn: "Research abstract",
          keywords: "AI, Machine Learning",
          department: {
            id: "d1",
            name: "Informatika",
            code: "IF",
            faculty: { id: "f1", name: "Fakultas Teknik", code: "FT" }
          },
          advisor1: { name: "Dr. Budi" },
          advisor2: null,
          examiner1: null,
          examiner2: null,
          examiner3: null,
          submitter: { id: "u1", name: "Siti", username: "siti", email: "siti@example.com" }
        }
      ]);

      const req = createMockRequest({ query: { format: "csv" } });
      const res = createMockResponse();
      res.setHeader = jest.fn();
      const next = jest.fn();

      await exportReport(req, res, next);

      expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "text/csv; charset=utf-8");
      expect(res.setHeader).toHaveBeenCalledWith("Content-Disposition", expect.stringContaining('attachment; filename="thesis_statistics_'));
      expect(res.send).toHaveBeenCalledTimes(1);

      const csvOutput = res.send.mock.calls[0][0];
      expect(csvOutput.startsWith("\ufeff")).toBe(true);
      expect(csvOutput).toContain("Studi Penerapan AI");
      expect(csvOutput).toContain("Siti Rahma");
      expect(csvOutput).toContain("summary_category,summary_group,count");
    });

    it("should export JSON when format=json", async () => {
      jest.spyOn(prisma.thesis, "findMany").mockResolvedValue([]);

      const req = createMockRequest({ query: { format: "json" } });
      const res = createMockResponse();
      const next = jest.fn();

      await exportReport(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          total: 0,
          theses: [],
          summary: expect.any(Object)
        })
      );
    });

    it("should properly build Prisma where clause when facultyId and departmentId are supplied", async () => {
      const findSpy = jest.spyOn(prisma.thesis, "findMany").mockResolvedValue([]);

      const req = createMockRequest({
        query: { format: "json", facultyId: "f1", departmentId: "d1", startYear: "2020", endYear: "2024" }
      });
      const res = createMockResponse();
      const next = jest.fn();

      await exportReport(req, res, next);

      expect(findSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: "APPROVED",
            departmentId: "d1",
            department: {
              facultyId: "f1"
            },
            graduationYear: {
              gte: 2020,
              lte: 2024
            }
          })
        })
      );
    });
  });
});
