import { describe, it, expect, jest, beforeEach, afterAll } from '@jest/globals';
import { createMockRequest, createMockResponse } from '../helpers/testHelpers.js';
import prisma from '../../src/config/database.js';
import { deleteCache, buildCacheKey } from '../../src/services/cacheService.js';
import { getMethodCacheVersion } from '../../src/services/methodCacheVersion.js';
import {
  browseMethods,
  methodDetail
} from '../../src/controllers/publicController.js';
import fs from 'fs';
import path from 'path';
import ejs from 'ejs';

describe('Public Browse by Research Method Suite', () => {
  const clearTestCache = async () => {
    const version = getMethodCacheVersion();
    await deleteCache(buildCacheKey('public', 'methods', 'en', `methods-v${version}`));
    await deleteCache(buildCacheKey('public', 'methods', 'id', `methods-v${version}`));
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    await clearTestCache();
  });

  afterAll(async () => {
    await clearTestCache();
  });

  describe('1. Legacy & Convenience Redirects (HTTP 301)', () => {
    it('methodDetail should 301 redirect to /browse/methods?method=:method for valid method', () => {
      const req = createMockRequest({ params: { method: 'QUALITATIVE' } });
      const res = createMockResponse();

      methodDetail(req, res);

      expect(res.redirect).toHaveBeenCalledWith(301, '/browse/methods?method=QUALITATIVE');
    });

    it('methodDetail should 301 redirect to /browse/methods when method is missing or empty', () => {
      const req = createMockRequest({ params: {} });
      const res = createMockResponse();

      methodDetail(req, res);

      expect(res.redirect).toHaveBeenCalledWith(301, '/browse/methods');
    });

    it('methodDetail should URI encode parameters when redirecting', () => {
      const req = createMockRequest({ params: { method: 'MIX METHOD' } });
      const res = createMockResponse();

      methodDetail(req, res);

      expect(res.redirect).toHaveBeenCalledWith(301, '/browse/methods?method=MIX%20METHOD');
    });
  });

  describe('2. browseMethods Controller', () => {
    const mockMethodGroups = [
      { researchMethodCode: 'QUALITATIVE', _count: { _all: 35 } },
      { researchMethodCode: 'QUANTITATIVE', _count: { _all: 50 } }
    ];

    const mockMethodDeptGroups = [
      { researchMethodCode: 'QUALITATIVE', departmentId: 'dept-1', _count: { _all: 20 } },
      { researchMethodCode: 'QUALITATIVE', departmentId: 'dept-2', _count: { _all: 15 } },
      { researchMethodCode: 'QUANTITATIVE', departmentId: 'dept-1', _count: { _all: 50 } }
    ];

    const mockResearchMethods = [
      { code: 'QUALITATIVE', name: 'Kualitatif', nameEn: 'Qualitative', sortOrder: 1, isActive: true },
      { code: 'QUANTITATIVE', name: 'Kuantitatif', nameEn: 'Quantitative', sortOrder: 2, isActive: true }
    ];

    const mockDepartments = [
      {
        id: 'dept-1',
        name: 'Teknik Informatika',
        code: 'IF',
        faculty: { id: 'fac-1', name: 'Fakultas Teknik' }
      },
      {
        id: 'dept-2',
        name: 'Ilmu Komunikasi',
        code: 'IKOM',
        faculty: { id: 'fac-2', name: 'Fakultas Komunikasi' }
      }
    ];

    it('should aggregate research methods, map departments & keywords, and render browse-methods', async () => {
      jest.spyOn(prisma.thesis, 'groupBy')
        .mockResolvedValueOnce(mockMethodGroups)
        .mockResolvedValueOnce(mockMethodDeptGroups);
      jest.spyOn(prisma.researchMethod, 'findMany').mockResolvedValue(mockResearchMethods);
      jest.spyOn(prisma.department, 'findMany').mockResolvedValue(mockDepartments);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([
        { keywords: 'etnografi, wawancara mendalam', keywordsEn: 'ethnography, in-depth interviews' }
      ]);

      const req = createMockRequest({ query: {} });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();

      await browseMethods(req, res);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/browse-methods',
        expect.objectContaining({
          title: 'Browse by Research Method',
          offline: false,
          activeMethod: 'QUANTITATIVE',
          methods: expect.arrayContaining([
            expect.objectContaining({
              value: 'QUANTITATIVE',
              count: 50,
              thesisCount: 50,
              departments: expect.any(Array),
              popularKeywords: expect.any(Array),
              searchUrl: '/search?method=QUANTITATIVE'
            }),
            expect.objectContaining({
              value: 'QUALITATIVE',
              count: 35,
              thesisCount: 35
            })
          ])
        })
      );
    });

    it('should select requested activeMethod if present in query param', async () => {
      jest.spyOn(prisma.thesis, 'groupBy')
        .mockResolvedValueOnce(mockMethodGroups)
        .mockResolvedValueOnce(mockMethodDeptGroups);
      jest.spyOn(prisma.researchMethod, 'findMany').mockResolvedValue(mockResearchMethods);
      jest.spyOn(prisma.department, 'findMany').mockResolvedValue(mockDepartments);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([]);

      const req = createMockRequest({ query: { method: 'QUALITATIVE' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();

      await browseMethods(req, res);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/browse-methods',
        expect.objectContaining({
          activeMethod: 'QUALITATIVE'
        })
      );
    });

    it('should match requested activeMethod case-insensitively or by label', async () => {
      jest.spyOn(prisma.thesis, 'groupBy')
        .mockResolvedValueOnce(mockMethodGroups)
        .mockResolvedValueOnce(mockMethodDeptGroups);
      jest.spyOn(prisma.researchMethod, 'findMany').mockResolvedValue(mockResearchMethods);
      jest.spyOn(prisma.department, 'findMany').mockResolvedValue(mockDepartments);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([]);

      const req = createMockRequest({ query: { method: 'kualitatif' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();

      await browseMethods(req, res);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/browse-methods',
        expect.objectContaining({
          activeMethod: 'QUALITATIVE'
        })
      );
    });

    it('should match requested activeMethod by nameEn or with interchangeable hyphens/underscores', async () => {
      const mockMethodsWithMix = [
        ...mockResearchMethods,
        { code: 'MIX_METHOD', name: 'Metode Campuran', nameEn: 'Mixed Methods', sortOrder: 3, isActive: true }
      ];
      jest.spyOn(prisma.thesis, 'groupBy')
        .mockResolvedValueOnce(mockMethodGroups)
        .mockResolvedValueOnce(mockMethodDeptGroups);
      jest.spyOn(prisma.researchMethod, 'findMany').mockResolvedValue(mockMethodsWithMix);
      jest.spyOn(prisma.department, 'findMany').mockResolvedValue(mockDepartments);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([]);

      // Test matching by nameEn ("Mixed Methods")
      const req1 = createMockRequest({ query: { method: 'Mixed Methods' } });
      const res1 = createMockResponse();
      res1.renderWithLayout = jest.fn();
      await browseMethods(req1, res1);
      expect(res1.renderWithLayout).toHaveBeenCalledWith(
        'public/browse-methods',
        expect.objectContaining({ activeMethod: 'MIX_METHOD' })
      );

      // Test matching hyphenated query ("mix-method")
      const req2 = createMockRequest({ query: { method: 'mix-method' } });
      const res2 = createMockResponse();
      res2.renderWithLayout = jest.fn();
      await browseMethods(req2, res2);
      expect(res2.renderWithLayout).toHaveBeenCalledWith(
        'public/browse-methods',
        expect.objectContaining({ activeMethod: 'MIX_METHOD' })
      );
    });

    it('should re-query database if cached methods object lacks departments array', async () => {
      const { setCache } = await import('../../src/services/cacheService.js');
      const version = getMethodCacheVersion();
      // Populate cache with legacy payload lacking `departments`
      await setCache(
        buildCacheKey('public', 'methods', 'en', `methods-v${version}`),
        { methods: [{ value: 'QUALITATIVE', label: 'Kualitatif', count: 10 }] }
      );

      const groupBySpy = jest.spyOn(prisma.thesis, 'groupBy')
        .mockResolvedValueOnce(mockMethodGroups)
        .mockResolvedValueOnce(mockMethodDeptGroups);
      jest.spyOn(prisma.researchMethod, 'findMany').mockResolvedValue(mockResearchMethods);
      jest.spyOn(prisma.department, 'findMany').mockResolvedValue(mockDepartments);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([]);

      const req = createMockRequest({ query: {} });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();

      await browseMethods(req, res);

      // Verify that database was re-queried despite cached object
      expect(groupBySpy).toHaveBeenCalled();
      const payload = res.renderWithLayout.mock.calls[0][1];
      expect(payload.methods[0]).toHaveProperty('departments');
      expect(Array.isArray(payload.methods[0].departments)).toBe(true);
    });
  });

  describe('3. Browse Methods View Template Design & Accessibility Compliance', () => {
    const templatePath = path.resolve('views/public/browse-methods.ejs');
    const templateContent = fs.readFileSync(templatePath, 'utf-8');

    it('should eliminate all inline <style> tags', () => {
      expect(templateContent).not.toMatch(/<style>/i);
    });

    it('should not contain banned gradients or undocumented hex colors', () => {
      expect(templateContent).not.toMatch(/linear-gradient/i);
      expect(templateContent).not.toContain('#2563EB');
      expect(templateContent).not.toContain('#0F172A');
      expect(templateContent).not.toContain('#DBEAFE');
    });

    it('should mandate tabular-nums on numerals', () => {
      expect(templateContent).toContain('tabular-nums');
    });

    it('should implement WCAG AA keyboard focus-visible rings and min touch target', () => {
      expect(templateContent).toContain('focus-visible:ring-indigo-600');
      expect(templateContent).toContain('min-h-[44px]');
      expect(templateContent).toContain(':aria-pressed=');
      expect(templateContent).toContain('aria-pressed=');
    });

    it('should implement right pane detail panel matching browse faculties styling', () => {
      expect(templateContent).toContain('divide-y divide-slate-100');
      expect(templateContent).toContain('Telusuri Koleksi Skripsi');
      expect(templateContent).toContain('border-dashed border-slate-200');
      expect(templateContent).toContain('d="M7 17L17 7M17 7H7M17 7V17"');
    });

    it('should provide accessible aria-label on interactive chips and buttons', () => {
      expect(templateContent).toContain('aria-label=');
    });

    it('should have h2 for empty state to prevent heading skips', () => {
      expect(templateContent).toMatch(/<h2[\s\S]*?browse\.methods\.empty\.title/);
    });

    it('should implement Split Master-Detail layout (5:7 Grid)', () => {
      expect(templateContent).toContain('lg:col-span-5');
      expect(templateContent).toContain('lg:col-span-7');
      expect(templateContent).toContain('sticky top-24');
      expect(templateContent).toContain('setActiveMethod');
      expect(templateContent).toContain('window.history.replaceState');
    });

    it('should implement compact left rail without archive splitting and volume indicators', () => {
      expect(templateContent).not.toContain('aria-label="Breadcrumb"');
      expect(templateContent).toContain('rounded-lg');
      expect(templateContent).toContain('w-1 h-5');
      expect(templateContent).not.toContain('showOlderYears');
      expect(templateContent).not.toContain('% Vol');
      expect(templateContent).not.toContain('Arsip');
    });

    it('should use search parameter q for research topic keyword links', () => {
      expect(templateContent).toContain('href="/search?method=<%= encodeURIComponent(method.value) %>&q=');
      expect(templateContent).not.toContain('&keyword=');
    });

    it('should use humanized academic wording without dossier jargon', () => {
      expect(templateContent).not.toMatch(/dossier/i);
      expect(templateContent).toContain('Koleksi Metode');
    });
  });

  describe('4. EJS Live Render Evaluation', () => {
    const templatePath = path.resolve('views/public/browse-methods.ejs');
    const templateContent = fs.readFileSync(templatePath, 'utf-8');

    it('should safely render with populated methods array and verify output', () => {
      const mockPayload = {
        title: 'Browse by Research Method',
        locale: 'id',
        t: (key, fallback) => fallback || key,
        methods: [
          {
            value: 'QUALITATIVE',
            label: 'Kualitatif',
            nameEn: 'Qualitative',
            count: 24,
            thesisCount: 24,
            thesisCountLabel: '24',
            searchUrl: '/search?method=QUALITATIVE',
            departments: [
              {
                id: 'dept-1',
                name: 'Ilmu Komunikasi',
                code: 'IKOM',
                facultyName: 'Fakultas Komunikasi',
                thesisCount: 20,
                thesisCountLabel: '20',
                searchUrl: '/search?method=QUALITATIVE&department=dept-1'
              }
            ],
            popularKeywords: [{ keyword: 'studi kasus', count: 8 }]
          }
        ],
        activeMethod: 'QUALITATIVE',
        offline: false
      };

      const renderedHtml = ejs.render(templateContent, mockPayload);

      expect(renderedHtml).toContain('Indeks Naskah Berdasarkan Metode Riset');
      expect(renderedHtml).toContain('Kualitatif');
      expect(renderedHtml).toContain('QUALITATIVE');
      expect(renderedHtml).toContain('Ilmu Komunikasi');
      expect(renderedHtml).toContain('studi kasus');
      expect(renderedHtml).toContain('Telusuri Koleksi Skripsi');
      expect(renderedHtml).toContain('/search?method=QUALITATIVE');
      expect(renderedHtml).toContain('tabular-nums');
      expect(renderedHtml).not.toMatch(/<style>/i);
    });

    it('should safely render academic empty state when methods array is empty', () => {
      const emptyPayload = {
        title: 'Browse by Research Method',
        locale: 'id',
        t: (key, fallback) => fallback || key,
        methods: [],
        activeMethod: '',
        offline: false
      };

      const renderedHtml = ejs.render(templateContent, emptyPayload);

      expect(renderedHtml).toContain('Tidak ada metode penelitian tersedia');
      expect(renderedHtml).toContain('Setelah skripsi diklasifikasikan dengan metode penelitian, akan muncul di sini.');
    });

    it('should safely render offline banner when offline is true', () => {
      const offlinePayload = {
        title: 'Browse by Research Method',
        locale: 'id',
        t: (key, fallback) => fallback || key,
        methods: [],
        activeMethod: '',
        offline: true
      };

      const renderedHtml = ejs.render(templateContent, offlinePayload);

      expect(renderedHtml).toContain('Mode Offline');
      expect(renderedHtml).toContain('Koneksi database tidak tersedia. Data metode mungkin tidak lengkap.');
    });

    it('should safely render when methods have special characters, quotes, and HTML in properties', () => {
      const hostilePayload = {
        title: 'Browse by Research Method',
        locale: 'id',
        t: (key, fallback) => fallback || key,
        methods: [
          {
            value: "QUAL'MIX",
            label: 'Kualitatif & "Kuantitatif" <script>alert("xss")</script>',
            nameEn: 'Qualitative & Quantitative',
            count: 15,
            thesisCount: 15,
            departments: [
              {
                id: 'dept-hostile-1',
                name: 'Prodi "Teknik & Sains" (O\'Neil)',
                thesisCount: 15
              }
            ],
            popularKeywords: [{ keyword: 'AI & "Robotics"', count: 5 }]
          }
        ],
        activeMethod: "QUAL'MIX",
        offline: false
      };

      expect(() => {
        const renderedHtml = ejs.render(templateContent, hostilePayload);
        expect(renderedHtml).not.toContain('<script>alert("xss")</script>');
        expect(renderedHtml).toContain('Telusuri Koleksi Skripsi');
        expect(renderedHtml).toContain('AI &amp; &#34;Robotics&#34;');
      }).not.toThrow();
    });

    it('should safely handle method with undefined departments and raw keyword strings without crashing', () => {
      const edgePayload = {
        title: 'Browse by Research Method',
        locale: 'id',
        t: (key, fallback) => fallback || key,
        methods: [
          {
            value: 'ACTION_RESEARCH',
            label: 'Penelitian Tindakan',
            nameEn: 'Action Research',
            count: 5,
            departments: undefined, // undefined departments
            popularKeywords: ['studi tindakan', null, 'evaluasi kelas'] // raw string & null keyword items
          }
        ],
        activeMethod: 'ACTION_RESEARCH',
        offline: false
      };

      expect(() => {
        const renderedHtml = ejs.render(templateContent, edgePayload);
        expect(renderedHtml).toContain('Belum ada rincian program studi untuk metode ini.');
        expect(renderedHtml).toContain('studi tindakan');
        expect(renderedHtml).toContain('evaluasi kelas');
      }).not.toThrow();
    });

    it('should match initialActiveMethod case-insensitively and by label in EJS template', () => {
      const payload = {
        title: 'Browse by Research Method',
        locale: 'id',
        t: (key, fallback) => fallback || key,
        methods: [
          { value: 'QUANTITATIVE', label: 'Kuantitatif', count: 10 },
          { value: 'QUALITATIVE', label: 'Kualitatif', count: 20 }
        ],
        // Lowercase query value
        activeMethod: 'qualitative',
        offline: false
      };

      const renderedHtml = ejs.render(templateContent, payload);
      // The initialActiveMethod in Alpine x-data should be resolved to 'QUALITATIVE'
      expect(renderedHtml).toContain("activeMethod: 'QUALITATIVE'");
    });

    it('should render English methodology description properly without leaking Indonesian label', () => {
      const enPayload = {
        title: 'Research Methods',
        locale: 'en',
        t: (key, fallback) => fallback || key,
        methods: [
          {
            value: 'ACTION_RESEARCH',
            label: 'Penelitian Tindakan',
            nameEn: 'Action Research',
            count: 3
          }
        ],
        activeMethod: 'ACTION_RESEARCH',
        offline: false
      };

      const renderedHtml = ejs.render(templateContent, enPayload);
      expect(renderedHtml).toContain('Collection of academic theses classified under the Action Research methodology.');
      expect(renderedHtml).not.toContain('Penelitian Tindakan methodology');
    });
  });
});
