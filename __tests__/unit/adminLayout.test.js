import { describe, it, expect } from "@jest/globals";
import fs from "fs";
import path from "path";
import ejs from "ejs";

describe("Admin Shell & Global Layout Suite (Fase 1 Ponytail Guard)", () => {
  const adminLayoutPath = path.resolve(process.cwd(), "views/layouts/admin.ejs");
  const sidebarPath = path.resolve(process.cwd(), "views/partials/admin-sidebar.ejs");
  const topbarPath = path.resolve(process.cwd(), "views/partials/admin-topbar.ejs");
  const flashPath = path.resolve(process.cwd(), "views/partials/flash.ejs");
  const breadcrumbsPath = path.resolve(process.cwd(), "views/partials/breadcrumbs.ejs");
  const paginationPath = path.resolve(process.cwd(), "views/partials/pagination.ejs");
  const shellFiles = [adminLayoutPath, sidebarPath, topbarPath, flashPath, breadcrumbsPath, paginationPath];

  describe("1. Ponytail Template Guard & Anti-Debt", () => {
    it("should have ZERO inline <style> tags in views/layouts/admin.ejs (Ponytail Rung 1 & 4)", () => {
      const layoutContent = fs.readFileSync(adminLayoutPath, "utf-8");
      const styleMatches = layoutContent.match(/<style\b[^>]*>([\s\S]*?)<\/style>/gi);
      expect(styleMatches).toBeNull();
    });

    it("should NOT contain legacy unconfigured color tokens (carolina, navy, warmth) in admin-topbar.ejs", () => {
      const topbarContent = fs.readFileSync(topbarPath, "utf-8");
      expect(topbarContent).not.toMatch(/\bcarolina-\w+/i);
      expect(topbarContent).not.toMatch(/\bnavy-\w+/i);
      expect(topbarContent).not.toMatch(/\bwarmth-\w+/i);
    });

    it("should link to compiled app.css and vendor assets in views/layouts/admin.ejs", () => {
      const layoutContent = fs.readFileSync(adminLayoutPath, "utf-8");
      expect(layoutContent).toContain('href="/css/app.css"');
      expect(layoutContent).toContain('href="/fonts/inter.css"');
      expect(layoutContent).toContain('href="/vendor/choices.min.css"');
      expect(layoutContent).toContain('src="/vendor/alpine.min.js"');
      expect(layoutContent).toContain('src="/vendor/lucide.min.js"');
    });

    it("should NOT have duplicate CSRF token script in views/layouts/admin.ejs", () => {
      const layoutContent = fs.readFileSync(adminLayoutPath, "utf-8");
      const csrfMatches = layoutContent.match(/window\.csrfToken\s*=/g) || [];
      expect(csrfMatches.length).toBe(1);
    });

    it("should NOT contain non-standard bg-indigo-500 across admin shell templates", () => {
      shellFiles.forEach((filePath) => {
        const content = fs.readFileSync(filePath, "utf-8");
        expect(content).not.toMatch(/\bbg-indigo-500\b/);
      });
    });

    it("should have ZERO raw static SVG tags across shell and partials (only dynamic spinner animate-spin allowed)", () => {
      shellFiles.forEach((filePath) => {
        const content = fs.readFileSync(filePath, "utf-8");
        const svgMatches = content.match(/<svg\b[^>]*>/gi) || [];
        svgMatches.forEach((svgTag) => {
          expect(svgTag).toContain("animate-spin");
        });
      });
    });
  });

  describe("2. Security & Meta Rendering", () => {
    it("should render csrf-token meta tag and window.csrfToken script when csrfToken is provided", () => {
      const layoutContent = fs.readFileSync(adminLayoutPath, "utf-8");
      const html = ejs.render(
        layoutContent,
        {
          title: "Test Dashboard",
          pageTitle: "Test Dashboard",
          csrfToken: "mock-csrf-token-12345",
          locale: "id",
          branding: { logoUrl: null, logoMime: null },
          currentPath: "/admin/dashboard",
          currentUrl: "/admin/dashboard",
          currentUser: { role: "ADMIN", name: "Admin Test", username: "admin01" },
          pendingReviewCount: 0,
          stats: { pendingReviews: 0 },
          flash: {},
          breadcrumbs: [],
          body: "<div>Body content</div>",
          t: (k, fb) => fb || k,
        },
        { filename: adminLayoutPath }
      );

      expect(html).toContain('<meta name="csrf-token" content="mock-csrf-token-12345" />');
      expect(html).toContain("window.csrfToken = 'mock-csrf-token-12345';");
    });

    it("should render 2025 in the footer copyright", () => {
      const layoutContent = fs.readFileSync(adminLayoutPath, "utf-8");
      const html = ejs.render(
        layoutContent,
        {
          title: "Test Dashboard",
          pageTitle: "Test Dashboard",
          csrfToken: "mock-csrf-token-12345",
          locale: "id",
          branding: { logoUrl: null, logoMime: null },
          currentPath: "/admin/dashboard",
          currentUrl: "/admin/dashboard",
          currentUser: { role: "ADMIN", name: "Admin Test", username: "admin01" },
          pendingReviewCount: 0,
          stats: { pendingReviews: 0 },
          flash: {},
          breadcrumbs: [],
          body: "<div>Body content</div>",
          t: (k, fb) => fb || k,
        },
        { filename: adminLayoutPath }
      );

      expect(html).toContain("&copy; 2025 SUAKA. All rights reserved.");
    });
  });

  describe("3. Sidebar RBAC Segregation (views/partials/admin-sidebar.ejs)", () => {
    const sidebarContent = fs.readFileSync(sidebarPath, "utf-8");

    it("should render Super Admin exclusive links (backups, restores, settings) for SUPER_ADMIN role", () => {
      const html = ejs.render(sidebarContent, {
        currentPath: "/admin/dashboard",
        currentUrl: "/admin/dashboard",
        currentUser: { role: "SUPER_ADMIN", name: "Super Administrator" },
        pendingReviewCount: 2,
        t: (k, fb) => fb || k,
      });

      expect(html).toContain('href="/admin/backups"');
      expect(html).toContain('href="/admin/restores"');
      expect(html).toContain('href="/admin/settings"');
      expect(html).toContain('href="/admin/users"');
      expect(html).toContain('href="/admin/theses"');
    });

    it("should HIDE Super Admin exclusive links (backups, restores, settings) for regular ADMIN role", () => {
      const html = ejs.render(sidebarContent, {
        currentPath: "/admin/dashboard",
        currentUrl: "/admin/dashboard",
        currentUser: { role: "ADMIN", name: "Regular Librarian" },
        pendingReviewCount: 0,
        t: (k, fb) => fb || k,
      });

      expect(html).not.toContain('href="/admin/backups"');
      expect(html).not.toContain('href="/admin/restores"');
      expect(html).not.toContain('href="/admin/settings"');
      // Common admin links should still exist
      expect(html).toContain('href="/admin/theses"');
      expect(html).toContain('href="/admin/faculties"');
    });

    it("should render navigation items in task-oriented Intent order (theses before faculties)", () => {
      const html = ejs.render(sidebarContent, {
        currentPath: "/admin/dashboard",
        currentUrl: "/admin/dashboard",
        currentUser: { role: "ADMIN", name: "Regular Librarian" },
        pendingReviewCount: 0,
        t: (k, fb) => fb || k,
      });

      const dashboardIdx = html.indexOf('href="/admin/dashboard"');
      const thesesIdx = html.indexOf('href="/admin/theses"');
      const embargoIdx = html.indexOf('href="/admin/embargo/report"');
      const statsIdx = html.indexOf('href="/admin/statistics"');
      const facultiesIdx = html.indexOf('href="/admin/faculties"');
      const usersIdx = html.indexOf('href="/admin/users"');

      expect(dashboardIdx).toBeGreaterThan(-1);
      expect(thesesIdx).toBeGreaterThan(dashboardIdx);
      expect(embargoIdx).toBeGreaterThan(thesesIdx);
      expect(statsIdx).toBeGreaterThan(embargoIdx);
      expect(facultiesIdx).toBeGreaterThan(statsIdx);
      expect(usersIdx).toBeGreaterThan(facultiesIdx);
    });

    it("should render 4 unified semantic section headers", () => {
      const html = ejs.render(sidebarContent, {
        currentPath: "/admin/dashboard",
        currentUrl: "/admin/dashboard",
        currentUser: { role: "SUPER_ADMIN", name: "Super Administrator" },
        pendingReviewCount: 0,
        t: (k, fb) => fb || k,
      });

      expect(html).toContain("Repository");
      expect(html).toContain("Content & Insights");
      expect(html).toContain("Master Data");
      expect(html).toContain("System Administration");
    });
  });

  describe("4. Topbar Layout & User Dropdown (views/partials/admin-topbar.ejs)", () => {
    const topbarContent = fs.readFileSync(topbarPath, "utf-8");

    it("should render user identity and show settings link only for SUPER_ADMIN", () => {
      const superHtml = ejs.render(topbarContent, {
        pageTitle: "Dashboard Overview",
        pendingReviewCount: 0,
        currentUser: { role: "SUPER_ADMIN", name: "Super User", email: "super@uniga.ac.id" },
        locale: "en",
        currentPath: "/admin/dashboard",
        url: "/admin/dashboard",
        t: (k, fb) => fb || k,
      });

      expect(superHtml).toContain("Super User");
      expect(superHtml).toContain("super@uniga.ac.id");
      expect(superHtml).toContain('href="/admin/settings"');
      expect(superHtml).toContain('href="/admin/password/change"');
      expect(superHtml).toContain('href="/logout"');

      const regularHtml = ejs.render(topbarContent, {
        pageTitle: "Dashboard Overview",
        pendingReviewCount: 0,
        currentUser: { role: "ADMIN", name: "Librarian User", email: "staff@uniga.ac.id" },
        locale: "id",
        currentPath: "/admin/dashboard",
        url: "/admin/dashboard",
        t: (k, fb) => fb || k,
      });

      expect(regularHtml).toContain("Librarian User");
      expect(regularHtml).not.toContain('href="/admin/settings"');
      expect(regularHtml).toContain('href="/admin/password/change"');
    });
  });

  describe("5. Flash Notification & Breadcrumbs Partials", () => {
    it("should render dismissible flash alert messages for success, error, and warning", () => {
      const flashContent = fs.readFileSync(flashPath, "utf-8");
      const html = ejs.render(flashContent, {
        flash: {
          success: "Data berhasil disimpan.",
          error: "Terjadi kesalahan sistem.",
        },
        t: (k, fb) => fb || k,
      });

      expect(html).toContain("Data berhasil disimpan.");
      expect(html).toContain("Terjadi kesalahan sistem.");
      expect(html).toContain("x-data=\"{ open: true }\"");
    });

    it("should render breadcrumbs items with proper separators", () => {
      const breadcrumbContent = fs.readFileSync(breadcrumbsPath, "utf-8");
      const html = ejs.render(breadcrumbContent, {
        breadcrumbs: [
          { label: "Dashboard", href: "/admin/dashboard" },
          { label: "Fakultas", href: "/admin/faculties" },
          { label: "Tambah Fakultas" },
        ],
        t: (k, fb) => fb || k,
      });

      expect(html).toContain('href="/admin/dashboard"');
      expect(html).toContain('href="/admin/faculties"');
      expect(html).toContain("Tambah Fakultas");
    });

    it("should render pagination partial with tabular-nums and Lucide icons", () => {
      const paginationContent = fs.readFileSync(paginationPath, "utf-8");
      const html = ejs.render(paginationContent, {
        page: 2,
        totalPages: 5,
        baseUrl: "/admin/theses",
        query: {},
        t: (k, fb) => fb || k,
      });

      expect(html).toContain("tabular-nums");
      expect(html).toContain('data-lucide="chevron-left"');
      expect(html).toContain('data-lucide="chevron-right"');
      expect(html).toContain("bg-indigo-600");
    });
  });
});
