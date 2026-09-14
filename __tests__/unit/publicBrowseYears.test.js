import { describe, it, expect, jest, beforeEach, afterAll } from '@jest/globals';
import { createMockRequest, createMockResponse } from '../helpers/testHelpers.js';
import prisma from '../../src/config/database.js';
import { deleteCache, buildCacheKey } from '../../src/services/cacheService.js';
import {
  browseYears,
  yearDetail
} from '../../src/controllers/publicController.js';
import fs from 'fs';
import path from 'path';
import ejs from 'ejs';

describe('Public Browse by Year & Chronological Dossier Suite', () => {
  const clearTestCache = async () => {
    await deleteCache(buildCacheKey('public', 'years-dossier', 'en'));
    await deleteCache(buildCacheKey('public', 'years-dossier', 'id'));
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    await clearTestCache();
  });

  afterAll(async () => {
    await clearTestCache();
  });

  describe('1. Legacy Redirects (HTTP 301)', () => {
    it('yearDetail should 301 redirect to /browse/years?year=:year for valid year', () => {
      const req = createMockRequest({ params: { year: '2024' } });
      const res = createMockResponse();

      yearDetail(req, res);

      expect(res.redirect).toHaveBeenCalledWith(301, '/browse/years?year=2024');
    });

    it('yearDetail should 301 redirect to /browse/years when year is missing or empty', () => {
      const req = createMockRequest({ params: {} });
      const res = createMockResponse();

      yearDetail(req, res);

      expect(res.redirect).toHaveBeenCalledWith(301, '/browse/years');
    });

    it('yearDetail should 301 redirect to /browse/years for invalid or non-numeric year', () => {
      const req = createMockRequest({ params: { year: 'invalid-year' } });
      const res = createMockResponse();

      yearDetail(req, res);

      expect(res.redirect).toHaveBeenCalledWith(301, '/browse/years');
    });

    it('yearDetail should 301 redirect to /browse/years for zero or negative numbers', () => {
      const req = createMockRequest({ params: { year: '-2024' } });
      const res = createMockResponse();

      yearDetail(req, res);

      expect(res.redirect).toHaveBeenCalledWith(301, '/browse/years');
    });
  });

  describe('2. browseYears Controller', () => {
    const mockYearGroups = [
      { graduationYear: 2024, _count: { _all: 50 } },
      { graduationYear: 2023, _count: { _all: 25 } }
    ];

    const mockYearDeptGroups = [
      { graduationYear: 2024, departmentId: 'dept-1', _count: { _all: 30 } },
      { graduationYear: 2024, departmentId: 'dept-2', _count: { _all: 20 } },
      { graduationYear: 2023, departmentId: 'dept-1', _count: { _all: 25 } }
    ];

    const mockDepartments = [
      {
        id: 'dept-1',
        name: 'Teknik Informatika',
        code: 'IF',
        faculty: { id: 'fac-1', name: 'Fakultas Teknik', code: 'FT' }
      },
      {
        id: 'dept-2',
        name: 'Sistem Informasi',
        code: 'SI',
        faculty: { id: 'fac-1', name: 'Fakultas Teknik', code: 'FT' }
      }
    ];

    it('should aggregate timeline, calculate metrics, and render browse-years', async () => {
      jest.spyOn(prisma.thesis, 'groupBy')
        .mockResolvedValueOnce(mockYearGroups)
        .mockResolvedValueOnce(mockYearDeptGroups);
      jest.spyOn(prisma.department, 'findMany').mockResolvedValue(mockDepartments);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([
        { keywords: 'machine learning, data science', keywordsEn: 'ai' }
      ]);

      const req = createMockRequest({ query: {} });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();

      await browseYears(req, res);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/browse-years',
        expect.objectContaining({
          title: 'Browse by Year',
          offline: false,
          activeYear: 2024,
          maxYearCount: 50,
          years: expect.arrayContaining([
            expect.objectContaining({
              year: 2024,
              thesisCount: 50,
              volumePercentage: 100,
              departments: expect.any(Array),
              popularKeywords: expect.any(Array),
              searchUrl: '/search?year=2024'
            }),
            expect.objectContaining({
              year: 2023,
              thesisCount: 25,
              volumePercentage: 50
            })
          ])
        })
      );

      const renderCallPayload = res.renderWithLayout.mock.calls[0][1];
      expect(renderCallPayload.years[0]).not.toHaveProperty('faculties');
      expect(renderCallPayload.years[0]).not.toHaveProperty('href');
    });

    it('should select requested activeYear if present in query param', async () => {
      jest.spyOn(prisma.thesis, 'groupBy')
        .mockResolvedValueOnce(mockYearGroups)
        .mockResolvedValueOnce(mockYearDeptGroups);
      jest.spyOn(prisma.department, 'findMany').mockResolvedValue(mockDepartments);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([]);

      const req = createMockRequest({ query: { year: '2023' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();

      await browseYears(req, res);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/browse-years',
        expect.objectContaining({
          activeYear: 2023
        })
      );
    });

    it('should fallback activeYear to latest year when query year is not found', async () => {
      jest.spyOn(prisma.thesis, 'groupBy')
        .mockResolvedValueOnce(mockYearGroups)
        .mockResolvedValueOnce(mockYearDeptGroups);
      jest.spyOn(prisma.department, 'findMany').mockResolvedValue(mockDepartments);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([]);

      const req = createMockRequest({ query: { year: '1990' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();

      await browseYears(req, res);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/browse-years',
        expect.objectContaining({
          activeYear: 2024
        })
      );
    });

    it('should handle empty database gracefully', async () => {
      jest.spyOn(prisma.thesis, 'groupBy')
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);
      jest.spyOn(prisma.department, 'findMany').mockResolvedValue([]);

      const req = createMockRequest({ query: {} });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();

      await browseYears(req, res);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/browse-years',
        expect.objectContaining({
          years: [],
          activeYear: null,
          maxYearCount: 1,
          offline: false
        })
      );
    });
  });

  describe('3. Obsolete View Templates Cleaned Up', () => {
    it('views/public/year-detail.ejs should not exist', () => {
      const yearDetailPath = path.resolve('views/public/year-detail.ejs');
      expect(fs.existsSync(yearDetailPath)).toBe(false);
    });
  });

  describe('4. Browse Years View Template Design & Accessibility Compliance', () => {
    const templatePath = path.resolve('views/public/browse-years.ejs');
    const templateContent = fs.readFileSync(templatePath, 'utf-8');

    it('should eliminate all inline <style> tags', () => {
      expect(templateContent).not.toMatch(/<style>/i);
    });

    it('should not contain banned gradients or undocumented hex colors', () => {
      expect(templateContent).not.toMatch(/linear-gradient/i);
      expect(templateContent).not.toContain('#2563EB');
      expect(templateContent).not.toContain('#0F172A');
    });

    it('should mandate tabular-nums on numerals', () => {
      expect(templateContent).toContain('tabular-nums');
    });

    it('should not contain legacy 301 redirect paths', () => {
      expect(templateContent).not.toContain('/browse/years/<%= entry.year %>');
    });

    it('should use direct searchUrl for year chips', () => {
      expect(templateContent).toContain('entry.searchUrl');
    });

    it('should implement WCAG AA keyboard focus-visible rings and min touch target', () => {
      expect(templateContent).toContain('focus-visible:ring-indigo-600');
      expect(templateContent).toContain('min-h-[5rem]');
      expect(templateContent).toContain(':aria-pressed="activeYear === <%= entry.year %>"');
      expect(templateContent).toContain('aria-pressed="<%= isInitialActive ? \'true\' : \'false\' %>"');
    });

    it('should provide accessible aria-label on interactive chips', () => {
      expect(templateContent).toContain('aria-label=');
    });

    it('should have h2 for empty state to prevent heading skips', () => {
      expect(templateContent).toMatch(/<h2[\s\S]*?browse\.years\.empty\.title/);
    });

    it('should implement Split Dossier master-detail layout (5:7 Grid)', () => {
      expect(templateContent).toContain('lg:col-span-5');
      expect(templateContent).toContain('lg:col-span-7');
      expect(templateContent).toContain('sticky top-24');
      expect(templateContent).toContain('setActiveYear');
      expect(templateContent).toContain('window.history.replaceState');
    });

    it('should provide institutional breadcrumbs navigation with active browse link', () => {
      expect(templateContent).toContain('aria-label="Breadcrumb"');
      expect(templateContent).toContain('href="/browse"');
    });

    it('should use search parameter q for research topic keyword links without legacy keyword param', () => {
      expect(templateContent).toContain('href="/search?year=<%= entry.year %>&q=');
      expect(templateContent).not.toContain('&keyword=');
    });

    it('should eliminate bloat (100% access badge and CTA fallback concatenation)', () => {
      expect(templateContent).not.toContain('100% Akses Repositori');
      expect(templateContent).not.toContain("entry.searchUrl || ('/search?year=' + entry.year)");
    });
  });

  describe('5. EJS Live Render Evaluation', () => {
    const templatePath = path.resolve('views/public/browse-years.ejs');
    const templateContent = fs.readFileSync(templatePath, 'utf-8');

    it('should safely render with populated years array and verify output', () => {
      const mockPayload = {
        title: 'Browse by Year',
        years: [
          {
            year: 2024,
            thesisCount: 42,
            thesisCountLabel: '42',
            volumePercentage: 100,
            searchUrl: '/search?year=2024',
            popularKeywords: [{ keyword: 'Deep Learning', count: 3 }]
          },
          {
            year: 2023,
            thesisCount: 20,
            thesisCountLabel: '20',
            volumePercentage: 48,
            searchUrl: '/search?year=2023'
          }
        ],
        activeYear: 2024,
        maxYearCount: 42,
        offline: false,
        t: (key, fallback) => fallback
      };

      const html = ejs.render(templateContent, mockPayload);
      expect(html).toContain('Indeks Naskah Berdasarkan Tahun');
      expect(html).toContain('2024');
      expect(html).toContain('2023');
      expect(html).toContain('/search?year=2024');
      expect(html).toContain('/search?year=2023');
      expect(html).toContain('href="/browse"');
      expect(html).toContain(':aria-pressed="activeYear === 2024"');
      expect(html).toContain('aria-pressed="true"');
      expect(html).toContain('aria-pressed="false"');
      expect((html.match(/:aria-pressed="activeYear === 2024"/g) || []).length).toBeGreaterThanOrEqual(2);
      expect(html).toContain('/search?year=2024&q=Deep%20Learning');
      expect(html).not.toContain('&keyword=');
      expect(html).not.toContain('Akses Repositori');
      expect(html).not.toContain('Repository Access');
      expect(html).toContain('tabular-nums');
      expect(html).not.toContain('undefined');
    });

    it('should safely render in English when locale is en', () => {
      const mockPayload = {
        title: 'Browse by Year',
        locale: 'en',
        years: [
          {
            year: 2024,
            thesisCount: 42,
            thesisCountLabel: '42',
            volumePercentage: 100,
            searchUrl: '/search?year=2024'
          }
        ],
        activeYear: 2024,
        maxYearCount: 42,
        offline: false,
        t: (key, fallback) => fallback
      };

      const html = ejs.render(templateContent, mockPayload);
      expect(html).toContain('Publication Years');
      expect(html).toContain('2024');
      expect(html).toContain('/search?year=2024');
      expect(html).not.toContain('undefined');
    });

    it('should safely render with empty years array without throwing', () => {
      const mockPayload = {
        title: 'Browse by Year',
        years: [],
        activeYear: null,
        maxYearCount: 1,
        offline: false,
        t: (key, fallback) => fallback
      };

      const html = ejs.render(templateContent, mockPayload);
      expect(html).toContain('Tidak ada tahun publikasi tersedia');
      expect(html).not.toContain('undefined');
    });

    it('should safely render offline banner when offline is true', () => {
      const mockPayload = {
        title: 'Browse by Year',
        years: [],
        activeYear: null,
        maxYearCount: 1,
        offline: true,
        t: (key, fallback) => fallback
      };

      const html = ejs.render(templateContent, mockPayload);
      expect(html).toContain('Mode Offline');
      expect(html).toContain('role="alert"');
    });
  });
});
