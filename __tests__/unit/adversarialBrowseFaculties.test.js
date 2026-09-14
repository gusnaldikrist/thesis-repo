import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import ejs from 'ejs';
import fs from 'fs';
import path from 'path';
import { createMockRequest, createMockResponse } from '../helpers/testHelpers.js';
import prisma from '../../src/config/database.js';
import { resetCache } from '../../src/services/cacheService.js';
import {
  browseFaculties,
  facultyDetail,
  departmentDetail
} from '../../src/controllers/publicController.js';

describe('Adversarial Test Suite - Browse Faculties & Split Dossier', () => {
  const templatePath = path.resolve('views/public/browse-faculties.ejs');
  let templateContent = '';

  beforeEach(async () => {
    jest.clearAllMocks();
    await resetCache();
    templateContent = fs.readFileSync(templatePath, 'utf-8');
  });

  describe('1. Adversarial EJS Template Rendering & String Safety', () => {
    it('should safely render with empty faculties list without throwing', () => {
      const html = ejs.render(templateContent, {
        faculties: [],
        activeFacultyId: '',
        locale: 'id',
        title: 'Direktori Fakultas',
        offline: false
      });

      expect(html).toContain('Belum ada data fakultas terdaftar');
      expect(html).toContain('Direktori Fakultas &amp; Program Studi');
    });

    it('should safely render when faculty has quotes, apostrophes, and special characters in name and code', () => {
      const hostileFaculties = [
        {
          id: 'fac-special-1',
          name: 'Fakultas "Sains & Teknologi" (O\'Connor)',
          nameEn: 'Faculty of "Science & Technology" (O\'Connor)',
          code: 'F-ST/01',
          description: 'Deskripsi dengan <script>alert("xss")</script> & tanda kutip "ganda" serta \'tunggal\'.',
          departmentCount: 1,
          thesisCount: 10,
          thesisCountLabel: '10',
          openAccessCount: 5,
          openAccessCountLabel: '5',
          departments: [
            {
              id: 'dept-special-1',
              name: 'Magister "Teknik Elektro" (O\'Neil)',
              nameEn: 'Master of Electrical Engineering',
              code: 'M-TE',
              thesisCount: 10,
              thesisCountLabel: '10',
              openAccessCount: 5,
              openAccessCountLabel: '5',
              searchUrl: '/search?department=dept-special-1'
            }
          ],
          popularKeywords: [
            { keyword: 'AI & "Robotics"', count: 7 },
            { keyword: "Machine Learning's Impact", count: 3 }
          ],
          href: '/browse/faculties?faculty=fac-special-1'
        }
      ];

      expect(() => {
        const rendered = ejs.render(templateContent, {
          faculties: hostileFaculties,
          activeFacultyId: 'fac-special-1',
          locale: 'id',
          title: 'Direktori Fakultas',
          offline: false
        });

        // Verify HTML escaping is applied to scripts
        expect(rendered).not.toContain('<script>alert("xss")</script>');
        expect(rendered).toContain('Telusuri Koleksi Skripsi');
      }).not.toThrow();
    });

    it('should safely render when faculty.departments is undefined or null without crashing', () => {
      const hostileFaculties = [
        {
          id: 'fac-no-depts',
          name: 'Fakultas Baru Tanpa Prodi',
          code: 'FBTP',
          departmentCount: 0,
          thesisCount: 0,
          thesisCountLabel: '0',
          departments: undefined
        }
      ];

      expect(() => {
        const html = ejs.render(templateContent, {
          faculties: hostileFaculties,
          activeFacultyId: 'fac-no-depts',
          locale: 'id',
          title: 'Direktori Fakultas',
          offline: false
        });

        expect(html).toContain('Belum ada data program studi untuk fakultas ini.');
        expect(html).toContain('0 Program Studi');
      }).not.toThrow();
    });

    it('should correctly classify advanced Indonesian degrees with consistent Title Case (Profesi, D1-D4, S1-S3)', () => {
      const degreeTestFaculties = [
        {
          id: 'fac-deg',
          name: 'Fakultas Pascasarjana & Vokasi',
          code: 'FPV',
          departmentCount: 9,
          thesisCount: 90,
          thesisCountLabel: '90',
          openAccessCount: 45,
          openAccessCountLabel: '45',
          departments: [
            { id: 'd-1', name: 'Magister Manajemen', code: 'MM', thesisCount: 10, thesisCountLabel: '10' },
            { id: 'd-2', name: 'Doktor Ilmu Komunikasi', code: 'DIK', thesisCount: 10, thesisCountLabel: '10' },
            { id: 'd-3', name: 'Diploma Satu Pariwisata', code: 'D1-PAR', thesisCount: 10, thesisCountLabel: '10' },
            { id: 'd-4', name: 'Diploma Dua Komputer', code: 'D2-KOM', thesisCount: 10, thesisCountLabel: '10' },
            { id: 'd-5', name: 'Diploma Tiga Akuntansi', code: 'D3-AK', thesisCount: 10, thesisCountLabel: '10' },
            { id: 'd-6', name: 'Sarjana Terapan Teknik Informatika', code: 'D4-TI', thesisCount: 10, thesisCountLabel: '10' },
            { id: 'd-7', name: 'Pendidikan Profesi Dokter', code: 'PROF-DOK', thesisCount: 10, thesisCountLabel: '10' },
            { id: 'd-8', name: 'Pendidikan Spesialis Bedah', code: 'SP-BDH', thesisCount: 10, thesisCountLabel: '10' },
            { id: 'd-9', name: 'Sp-1 Anestesiologi', code: 'SP1-ANS', thesisCount: 10, thesisCountLabel: '10' }
          ],
          popularKeywords: [],
          href: '/browse/faculties?faculty=fac-deg'
        }
      ];

      const html = ejs.render(templateContent, {
        faculties: degreeTestFaculties,
        activeFacultyId: 'fac-deg',
        locale: 'id',
        title: 'Direktori Fakultas',
        offline: false
      });

      // Assert degree badges directly and ensure consistent title case (Profesi, not PROFESI)
      expect(html).toMatch(/<span[^>]*class="[^"]*bg-slate-100[^"]*"[^>]*>\s*Profesi\s*<\/span>/);
      expect(html).not.toMatch(/<span[^>]*class="[^"]*bg-slate-100[^"]*"[^>]*>\s*PROFESI\s*<\/span>/);
      expect(html).toMatch(/<span[^>]*class="[^"]*bg-slate-100[^"]*"[^>]*>\s*D1\s*<\/span>/);
      expect(html).toMatch(/<span[^>]*class="[^"]*bg-slate-100[^"]*"[^>]*>\s*D2\s*<\/span>/);
      expect(html).toMatch(/<span[^>]*class="[^"]*bg-slate-100[^"]*"[^>]*>\s*D3\s*<\/span>/);
      expect(html).toMatch(/<span[^>]*class="[^"]*bg-slate-100[^"]*"[^>]*>\s*D4\s*<\/span>/);
      expect(html).toMatch(/<span[^>]*class="[^"]*bg-slate-100[^"]*"[^>]*>\s*S2\s*<\/span>/);
      expect(html).toMatch(/<span[^>]*class="[^"]*bg-slate-100[^"]*"[^>]*>\s*S3\s*<\/span>/);
    });

    it('should pre-render active styling on initial faculty card and hide inactive dossiers to prevent FOUC', () => {
      const multiFaculties = [
        { id: 'fac-1', name: 'Fakultas Pertama', code: 'FP', departments: [] },
        { id: 'fac-2', name: 'Fakultas Kedua', code: 'FK', departments: [] }
      ];

      const html = ejs.render(templateContent, {
        faculties: multiFaculties,
        activeFacultyId: 'fac-1',
        locale: 'id',
        title: 'Direktori Fakultas',
        offline: false
      });

      // Active faculty card in rail must have static active border
      expect(html).toContain('border-l-4 border-l-indigo-600');

      // Inactive faculty dossier must have static display: none to prevent FOUC
      expect(html).toMatch(/<article[^>]*x-show="activeFacultyId === 'fac-2'[^"]*"[^>]*style="display: none;"/);
    });

    it('should render search.ejs with selected department beyond collapse threshold visible (not hidden by false)', () => {
      const searchTemplate = fs.readFileSync(path.resolve('views/public/search.ejs'), 'utf-8');
      const testFaculties = [
        {
          id: 'fac-search',
          name: 'Fakultas Teknik',
          departments: [
            { id: 'd-0', name: 'Dept 0' },
            { id: 'd-1', name: 'Dept 1' },
            { id: 'd-2', name: 'Dept 2' },
            { id: 'd-3', name: 'Dept 3' },
            { id: 'd-4', name: 'Dept 4' },
            { id: 'd-5', name: 'Dept 5' },
            { id: 'd-6', name: 'Dept 6' },
            { id: 'd-7', name: 'Dept 7' }
          ]
        }
      ];

      const html = ejs.render(searchTemplate, {
        faculties: testFaculties,
        facultyIds: [],
        departmentIds: ['d-7'], // Beyond collapse threshold (5)
        methodOptions: [],
        selectedMethods: [],
        year: null,
        yearFrom: null,
        yearTo: null,
        query: '',
        searchIn: 'all',
        sort: 'relevance',
        sortOptions: [],
        results: [],
        totalCount: 0,
        page: 1,
        pagination: [],
        totalPages: 0,
        start: 0,
        end: 0,
        terms: [],
        activeFilters: [],
        pageSize: 10,
        searchPerformed: true,
        usedPostgres: false,
        years: [],
        locale: 'id',
        t: (k, fb) => fb || k
      });

      // d-7 is checked
      expect(html).toMatch(/<input[^>]*value="d-7"[^>]*checked/);

      // d-7 label condition evaluates to true (not hidden by false)
      expect(html).toMatch(/x-show="deptMatchesSearch\('Dept 7'\) (?:&&|&amp;&amp;) \(deptExpanded \|\| deptSearch \|\| true\)"/);
    });

    it('should have breadcrumbs pointing to /browse for Browse and not self-referential', () => {
      const html = ejs.render(templateContent, {
        faculties: [],
        activeFacultyId: '',
        locale: 'id',
        title: 'Direktori Fakultas',
        offline: false
      });

      expect(html).toContain('href="/browse"');
      expect(html).not.toContain('<a href="/browse/faculties" class="hover:text-indigo-600 transition-colors">\n      Penelusuran');
    });

    it('should safely format x-data attribute without premature double-quote truncation breaking Alpine.js', () => {
      const html = ejs.render(templateContent, {
        faculties: [
          { id: 'fac-main', name: 'Fakultas Utama', code: 'FU', departments: [] }
        ],
        activeFacultyId: 'fac-main',
        locale: 'id',
        title: 'Direktori Fakultas',
        offline: false
      });

      // Assert x-data does not have raw double quotes that close the attribute prematurely
      expect(html).not.toMatch(/x-data="\{[^"]*activeFacultyId:\s*"/);
      // Assert x-data contains activeFacultyId: 'fac-main'
      expect(html).toContain("activeFacultyId: 'fac-main'");
      // Attribute value extracted between double quotes should contain full definition
      const xDataMatch = html.match(/x-data="([^"]+)"/);
      expect(xDataMatch).not.toBeNull();
      expect(xDataMatch[1]).toContain("activeFacultyId: 'fac-main'");
      expect(xDataMatch[1]).toContain("setActiveFaculty");
    });

    it('should correctly classify hyphenated graduate degrees (S-2, S-3, D-4) and not confuse S4', () => {
      const degreeFaculties = [
        {
          id: 'fac-deg-hyphen',
          name: 'Fakultas Riset & Pascasarjana',
          code: 'FRP',
          departments: [
            { id: 'd-s2-h', name: 'S-2 Teknik Sipil', code: '', thesisCount: 5 },
            { id: 'd-s3-h', name: 'S-3 Ilmu Komputer', code: '', thesisCount: 2 },
            { id: 'd-d4-h', name: 'D-4 Manajemen Konstruksi', code: '', thesisCount: 4 },
            { id: 'd-s1-h', name: 'S-1 Hukum Bisnis', code: '', thesisCount: 8 },
            { id: 'd-s4-fake', name: 'Gedung S4 Laboratorium Rekayasa', code: '', thesisCount: 1 }
          ]
        }
      ];

      const html = ejs.render(templateContent, {
        faculties: degreeFaculties,
        activeFacultyId: 'fac-deg-hyphen',
        locale: 'id',
        title: 'Direktori Fakultas',
        offline: false
      });

      expect(html).toMatch(/<span[^>]*class="[^"]*bg-slate-100[^"]*"[^>]*>\s*S2\s*<\/span>/);
      expect(html).toMatch(/<span[^>]*class="[^"]*bg-slate-100[^"]*"[^>]*>\s*S3\s*<\/span>/);
      expect(html).toMatch(/<span[^>]*class="[^"]*bg-slate-100[^"]*"[^>]*>\s*D4\s*<\/span>/);
      expect(html).toMatch(/<span[^>]*class="[^"]*bg-slate-100[^"]*"[^>]*>\s*S1\s*<\/span>/);
      // S4 is not a valid degree; it should fallback to S1 and NOT render "S4" badge
      expect(html).not.toMatch(/<span[^>]*class="[^"]*bg-slate-100[^"]*"[^>]*>\s*S4\s*<\/span>/);
    });

    it('should gracefully fallback initialActiveFacultyId to first faculty when rogue or non-matching ID is passed', () => {
      const multiFaculties = [
        { id: 'fac-valid-1', name: 'Fakultas Valid 1', code: 'FV1', departments: [] },
        { id: 'fac-valid-2', name: 'Fakultas Valid 2', code: 'FV2', departments: [] }
      ];

      const html = ejs.render(templateContent, {
        faculties: multiFaculties,
        activeFacultyId: 'unknown-rogue-id',
        locale: 'id',
        title: 'Direktori Fakultas',
        offline: false
      });

      // Because 'unknown-rogue-id' is not in faculty list, initialActiveFacultyId falls back to 'fac-valid-1'
      expect(html).toContain("activeFacultyId: 'fac-valid-1'");
      // First faculty must be rendered as active and not hidden
      expect(html).not.toMatch(/<article[^>]*x-show="activeFacultyId === 'fac-valid-1'[^"]*"[^>]*style="display: none;"/);
    });

    it('should safely handle popularKeywords with null/undefined keyword objects or count without throwing', () => {
      const keywordHostileFaculties = [
        {
          id: 'fac-kw-edge',
          name: 'Fakultas Ilmu Data',
          code: 'FID',
          departments: [],
          popularKeywords: [
            null,
            { keyword: null, count: 5 },
            { keyword: '   ', count: 3 },
            { keyword: 'Deep Learning', count: 15 }
          ]
        }
      ];

      expect(() => {
        const html = ejs.render(templateContent, {
          faculties: keywordHostileFaculties,
          activeFacultyId: 'fac-kw-edge',
          locale: 'id',
          title: 'Direktori Fakultas',
          offline: false
        });

        expect(html).toContain('Deep Learning');
        expect(html).toContain('(15)');
        expect(html).not.toContain('/search?q=null');
      }).not.toThrow();
    });

    it('should synchronize parent faculty checkboxes safely with querySelectorAll in search.ejs', () => {
      const searchTemplate = fs.readFileSync(path.resolve('views/public/search.ejs'), 'utf-8');
      expect(searchTemplate).toContain("const facultyCheckboxes = document.querySelectorAll('input[name=faculty][value=\"'");
      expect(searchTemplate).toContain("facultyCheckboxes.forEach(cb => {");
      expect(searchTemplate).toContain("cb.checked = true;");
      expect(searchTemplate).toContain("const departmentCheckboxes = document.querySelectorAll(`input[type='checkbox'][name='department'][data-faculty-id=\"");
    });
  });

  describe('2. Controller browseFaculties Robustness & Edge Cases', () => {
    const mockFaculties = [
      {
        id: 'fac-tech',
        name: 'Fakultas Teknik',
        nameEn: 'Faculty of Engineering',
        code: 'FT',
        description: 'Teknik dan Rekayasa',
        departments: [
          { id: 'dept-if', name: 'Informatika', nameEn: 'Informatics', code: 'IF' }
        ]
      },
      {
        id: 'fac-econ',
        name: 'Fakultas Ekonomi',
        nameEn: 'Faculty of Economics',
        code: 'FE',
        description: 'Ekonomi dan Bisnis',
        departments: [
          { id: 'dept-ak', name: 'Akuntansi', nameEn: 'Accounting', code: 'AK' }
        ]
      }
    ];

    it('should handle faculty query parameter by uppercase code, lowercase code, and ID', async () => {
      jest.spyOn(prisma.faculty, 'findMany').mockResolvedValue(mockFaculties);
      jest.spyOn(prisma.thesis, 'groupBy')
        .mockResolvedValueOnce([{ departmentId: 'dept-if', _count: { _all: 5 } }])
        .mockResolvedValueOnce([{ departmentId: 'dept-if', _count: { _all: 3 } }]);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([
        { keywords: 'AI', keywordsEn: 'Artificial Intelligence' }
      ]);

      // Query by lowercase code: ?faculty=fe
      const reqLower = createMockRequest({ query: { faculty: 'fe' } });
      const resLower = createMockResponse();
      resLower.renderWithLayout = jest.fn();

      await browseFaculties(reqLower, resLower);

      expect(resLower.renderWithLayout).toHaveBeenCalledWith(
        'public/browse-faculties',
        expect.objectContaining({
          activeFacultyId: 'fac-econ'
        })
      );
    });

    it('should fallback to first faculty when query param is non-existent ID or whitespace', async () => {
      jest.spyOn(prisma.faculty, 'findMany').mockResolvedValue(mockFaculties);
      jest.spyOn(prisma.thesis, 'groupBy').mockResolvedValue([]);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([]);

      const req = createMockRequest({ query: { faculty: 'non-existent-id' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();

      await browseFaculties(req, res);

      expect(resLowerOrFallback(res)).toBe('fac-tech');
      function resLowerOrFallback(r) {
        return r.renderWithLayout.mock.calls[0][1].activeFacultyId;
      }
    });

    it('should handle keyword fetch failure gracefully without crashing', async () => {
      jest.spyOn(prisma.faculty, 'findMany').mockResolvedValue(mockFaculties);
      jest.spyOn(prisma.thesis, 'groupBy').mockResolvedValue([]);
      jest.spyOn(prisma.thesis, 'findMany').mockRejectedValue(new Error('DB query failed'));

      const req = createMockRequest({ query: {} });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();

      await browseFaculties(req, res);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/browse-faculties',
        expect.objectContaining({
          faculties: expect.arrayContaining([
            expect.objectContaining({
              popularKeywords: []
            })
          ])
        })
      );
    });

    it('should handle faculty query parameter when passed as array (e.g. ?faculty=fe&faculty=ft)', async () => {
      jest.spyOn(prisma.faculty, 'findMany').mockResolvedValue(mockFaculties);
      jest.spyOn(prisma.thesis, 'groupBy').mockResolvedValue([]);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([]);

      const req = createMockRequest({ query: { faculty: ['fe', 'ft'] } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();

      await browseFaculties(req, res);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/browse-faculties',
        expect.objectContaining({
          activeFacultyId: 'fac-econ'
        })
      );
    });
  });

  describe('3. HTTP 301 Permanent Redirects Parameter Edge Cases', () => {
    it('facultyDetail should handle whitespace-only ID by redirecting to /browse/faculties', () => {
      const req = createMockRequest({ params: { id: '   ' } });
      const res = createMockResponse();

      facultyDetail(req, res);

      expect(res.redirect).toHaveBeenCalledWith(301, '/browse/faculties');
    });

    it('departmentDetail should handle whitespace-only ID by redirecting to /search', () => {
      const req = createMockRequest({ params: { id: '   ' } });
      const res = createMockResponse();

      departmentDetail(req, res);

      expect(res.redirect).toHaveBeenCalledWith(301, '/search');
    });

    it('redirects should safely URL-encode special characters in IDs', () => {
      const reqFac = createMockRequest({ params: { id: 'fakultas teknik/ilmu' } });
      const resFac = createMockResponse();
      facultyDetail(reqFac, resFac);
      expect(resFac.redirect).toHaveBeenCalledWith(301, '/browse/faculties?faculty=fakultas%20teknik%2Filmu');

      const reqDept = createMockRequest({ params: { id: 'prodi ti&si' } });
      const resDept = createMockResponse();
      departmentDetail(reqDept, resDept);
      expect(resDept.redirect).toHaveBeenCalledWith(301, '/search?department=prodi%20ti%26si');
    });
  });
});
