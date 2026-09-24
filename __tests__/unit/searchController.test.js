import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { createMockRequest, createMockResponse } from '../helpers/testHelpers.js';
import prisma from '../../src/config/database.js';
import { resetCache } from '../../src/services/cacheService.js';
import searchController, { invalidateMethodOptionsCache } from '../../src/controllers/searchController.js';

const { search } = searchController;

describe('Search Controller Unit Tests', () => {
  const mockFaculties = [
    {
      id: 'fac-1',
      name: 'Fakultas Teknik',
      departments: [
        { id: 'dept-1', name: 'Teknik Informatika' },
        { id: 'dept-2', name: 'Teknik Elektro' },
      ],
    },
  ];

  const mockYearGroups = [
    { graduationYear: 2024, _count: { _all: 15 } },
    { graduationYear: 2023, _count: { _all: 10 } },
  ];

  const mockResearchMethods = [
    { code: 'QUALITATIVE', name: 'Kualitatif', sortOrder: 1 },
    { code: 'QUANTITATIVE', name: 'Kuantitatif', sortOrder: 2 },
  ];

  const mockTheses = [
    {
      id: 'thesis-1',
      title: 'Sistem Informasi Berbasis Web',
      titleEn: 'Web-based Information System',
      authorName: 'Ahmad Mahasiswa',
      studentId: '123456',
      advisor1: { displayName: 'Dr. Pembimbing Satu' },
      advisor2: { displayName: 'Dr. Pembimbing Dua' },
      examiner1: { displayName: 'Dr. Penguji Satu' },
      examiner2: { displayName: 'Dr. Penguji Dua' },
      examiner3: null,
      graduationYear: 2024,
      researchMethodCode: 'QUALITATIVE',
      publishedAt: new Date('2024-05-10'),
      abstractId: 'Penelitian mengenai sistem repositori akademik...',
      abstractEn: 'Research on academic repository systems...',
      keywords: 'repositori, web, sistem',
      keywordsEn: 'repository, web, system',
      viewCount: 42,
      downloadCount: 15,
      department: {
        name: 'Teknik Informatika',
        faculty: { name: 'Fakultas Teknik' },
      },
      submitter: { name: 'Admin Staff' },
    },
  ];

  beforeEach(async () => {
    jest.clearAllMocks();
    await resetCache();
    invalidateMethodOptionsCache();

    // Default mock returns
    jest.spyOn(prisma.faculty, 'findMany').mockResolvedValue(mockFaculties);
    jest.spyOn(prisma.thesis, 'groupBy').mockResolvedValue(mockYearGroups);
    jest.spyOn(prisma.researchMethod, 'findMany').mockResolvedValue(mockResearchMethods);
    jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue(mockTheses);
    jest.spyOn(prisma.thesis, 'count').mockResolvedValue(mockTheses.length);
  });

  describe('1. Multi-Criteria Filtering', () => {
    it('should build Prisma where clause correctly when department is specified', async () => {
      const req = createMockRequest({ query: { department: 'dept-1' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'APPROVED',
            departmentId: 'dept-1',
          }),
        })
      );
      expect(res.renderWithLayout).toHaveBeenCalledWith('public/search', expect.objectContaining({
        departmentIds: ['dept-1'],
      }));
    });

    it('should handle multiple departments as array or comma-separated string', async () => {
      const req = createMockRequest({ query: { department: 'dept-1,dept-2' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            departmentId: { in: ['dept-1', 'dept-2'] },
          }),
        })
      );
    });

    it('should build Prisma where clause when faculty filter is applied', async () => {
      const req = createMockRequest({ query: { faculty: 'fac-1' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            department: { facultyId: 'fac-1' },
          }),
        })
      );
    });

    it('should filter by graduationYear when single year provided', async () => {
      const req = createMockRequest({ query: { year: '2024' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            graduationYear: 2024,
          }),
        })
      );
    });

    it('should filter by publishedAt range when yearFrom and yearTo provided', async () => {
      const req = createMockRequest({ query: { yearFrom: '2020', yearTo: '2024' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            publishedAt: expect.objectContaining({
              gte: expect.any(Date),
              lte: expect.any(Date),
            }),
          }),
        })
      );
    });

    it('should handle multiple faculties as comma-separated or array', async () => {
      const req = createMockRequest({ query: { faculty: 'fac-1,fac-2' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            department: { facultyId: { in: ['fac-1', 'fac-2'] } },
          }),
        })
      );
    });

    it('should filter by publishedAt gte when only yearFrom is provided', async () => {
      const req = createMockRequest({ query: { yearFrom: '2021' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            publishedAt: { gte: expect.any(Date) },
          }),
        })
      );
    });

    it('should filter by publishedAt lte when only yearTo is provided', async () => {
      const req = createMockRequest({ query: { yearTo: '2023' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            publishedAt: { lte: expect.any(Date) },
          }),
        })
      );
    });

    it('should filter by researchMethodCode when method is selected', async () => {
      const req = createMockRequest({ query: { method: 'QUALITATIVE' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            researchMethodCode: 'QUALITATIVE',
          }),
        })
      );
    });

    it('should handle multiple research methods as array', async () => {
      const req = createMockRequest({ query: { method: 'QUALITATIVE,QUANTITATIVE' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            researchMethodCode: { in: ['QUALITATIVE', 'QUANTITATIVE'] },
          }),
        })
      );
    });
  });

  describe('2. Keyword Search & Search Scopes', () => {
    it('should construct comprehensive where.OR clause across fields on general search (searchIn=all)', async () => {
      const req = createMockRequest({ query: { q: 'repositori' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              { title: { contains: 'repositori', mode: 'insensitive' } },
              { titleEn: { contains: 'repositori', mode: 'insensitive' } },
              { abstractId: { contains: 'repositori', mode: 'insensitive' } },
              { keywords: { contains: 'repositori', mode: 'insensitive' } },
              { authorName: { contains: 'repositori', mode: 'insensitive' } },
              { advisor1: { is: { displayName: { contains: 'repositori', mode: 'insensitive' } } } },
            ]),
          }),
        })
      );
    });

    it('should restrict search to title fields when searchIn=title', async () => {
      const req = createMockRequest({ query: { q: 'Machine Learning', searchIn: 'title' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              { title: { contains: 'Machine Learning', mode: 'insensitive' } },
              { titleEn: { contains: 'Machine Learning', mode: 'insensitive' } },
            ],
          }),
        })
      );
    });

    it('should restrict search to author/advisor/examiner when searchIn=author', async () => {
      const req = createMockRequest({ query: { q: 'Dr. Pembimbing', searchIn: 'author' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              { authorName: { contains: 'Dr. Pembimbing', mode: 'insensitive' } },
              { advisor1: { is: { displayName: { contains: 'Dr. Pembimbing', mode: 'insensitive' } } } },
            ]),
          }),
        })
      );
    });

    it('should restrict search to abstract fields when searchIn=abstract', async () => {
      const req = createMockRequest({ query: { q: 'metodologi riset', searchIn: 'abstract' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              { abstractId: { contains: 'metodologi riset', mode: 'insensitive' } },
              { abstractEn: { contains: 'metodologi riset', mode: 'insensitive' } },
            ],
          }),
        })
      );
    });

    it('should restrict search to keyword fields when searchIn=keywords', async () => {
      const req = createMockRequest({ query: { q: 'deep learning', searchIn: 'keywords' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              { keywords: { contains: 'deep learning', mode: 'insensitive' } },
              { keywordsEn: { contains: 'deep learning', mode: 'insensitive' } },
            ],
          }),
        })
      );
    });
  });

  describe('3. Defensive Handling & Special Characters', () => {
    it('should safely escape regex characters in search query without throwing uncaught regex error', async () => {
      const dangerousQueries = [
        'C++ programming [guide]',
        'test (parentheses)',
        'regex.*+?^${}()|[]\\',
        '"><script>alert(1)</script>',
      ];

      for (const q of dangerousQueries) {
        const req = createMockRequest({ query: { q } });
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();
        const next = jest.fn();

        await expect(search(req, res, next)).resolves.not.toThrow();
        expect(res.renderWithLayout).toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();
      }
    });

    it('should fallback to page 1 when page query is invalid or negative', async () => {
      const req = createMockRequest({ query: { page: '-5' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 0,
          take: 10,
        })
      );
      expect(res.renderWithLayout).toHaveBeenCalledWith('public/search', expect.objectContaining({
        page: 1,
      }));
    });

    it('should fallback to default sort when unknown sort option is provided', async () => {
      const req = createMockRequest({ query: { sort: 'malicious_order_by' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith('public/search', expect.objectContaining({
        sort: 'relevance',
      }));
    });
  });

  describe('4. Pagination & Sorting Options', () => {
    it('should correctly calculate skip and take for pagination page 3', async () => {
      const req = createMockRequest({ query: { page: '3' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 20,
          take: 10,
        })
      );
    });

    it('should order by publishedAt desc when sort=newest', async () => {
      const req = createMockRequest({ query: { sort: 'newest' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ publishedAt: 'desc' }],
        })
      );
    });

    it('should order by viewCount desc when sort=views', async () => {
      const req = createMockRequest({ query: { sort: 'views' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ viewCount: 'desc' }, { publishedAt: 'desc' }],
        })
      );
    });

    it('should order by title asc when sort=title', async () => {
      const req = createMockRequest({ query: { sort: 'title' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ title: 'asc' }],
        })
      );
    });

    it('should order by publishedAt asc when sort=oldest', async () => {
      const req = createMockRequest({ query: { sort: 'oldest' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ publishedAt: 'asc' }],
        })
      );
    });
  });

  describe('5. View Rendering & Facet Payload', () => {
    it('should render public/search layout with complete facets and decorated results', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith('public/search', expect.objectContaining({
        title: expect.any(String),
        faculties: expect.any(Array),
        years: expect.any(Array),
        methodOptions: expect.any(Array),
        results: expect.any(Array),
        totalCount: 1,
        pageSize: 10,
      }));
    });

    it('should render empty results cleanly when no theses match search criteria', async () => {
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValueOnce([]);
      jest.spyOn(prisma.thesis, 'count').mockResolvedValueOnce(0);

      const req = createMockRequest({ query: { q: 'non-existent-super-query-xyz' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith('public/search', expect.objectContaining({
        results: [],
        totalCount: 0,
      }));
    });

    it('should short-circuit and render from cache when search result is cached', async () => {
      const { setCache, buildCacheKey } = await import('../../src/services/cacheService.js');
      const { getMethodCacheVersion } = await import('../../src/services/methodCacheVersion.js');
      const methodVersion = getMethodCacheVersion();
      const cacheKey = buildCacheKey(
        'search',
        'en',
        'cached-term',
        'all-faculties',
        'all-departments',
        'all-methods',
        'all-years',
        'no-from',
        'no-to',
        'all',
        'relevance',
        1,
        `methods-v${methodVersion}`
      );

      const cachedSearchPayload = {
        title: 'Cached Search',
        results: [{ id: 'cached-thesis-1', title: 'Cached Title' }],
        totalCount: 1,
        faculties: [],
        years: [],
        methodOptions: [],
      };

      await setCache(cacheKey, cachedSearchPayload);

      const req = createMockRequest({ query: { q: 'cached-term' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith('public/search', cachedSearchPayload);
      expect(prisma.thesis.findMany).not.toHaveBeenCalled();
    });
  });

  describe('6. Error Handling', () => {
    it('should forward error to next() if Prisma query throws', async () => {
      const dbError = new Error('Database cluster connection failure');
      jest.spyOn(prisma.faculty, 'findMany').mockRejectedValueOnce(dbError);

      const req = createMockRequest({ query: {} });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(next).toHaveBeenCalledWith(dbError);
      expect(res.renderWithLayout).not.toHaveBeenCalled();
    });
  });

  describe('7. SEO Meta Robots Guardrail', () => {
    it('should set meta.robots = "noindex, follow" when query q is provided', async () => {
      const req = createMockRequest({ query: { q: 'machine learning' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/search',
        expect.objectContaining({
          meta: { robots: 'noindex, follow' },
        })
      );
    });

    it('should set meta.robots = "noindex, follow" when filter params (faculty, department, year, method) are present', async () => {
      const req = createMockRequest({ query: { faculty: 'fac-1', year: '2024' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/search',
        expect.objectContaining({
          meta: { robots: 'noindex, follow' },
        })
      );
    });

    it('should set meta.robots = "noindex, follow" when pagination page > 1 or sort is specified', async () => {
      const req = createMockRequest({ query: { page: '2', sort: 'newest' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/search',
        expect.objectContaining({
          meta: { robots: 'noindex, follow' },
        })
      );
    });

    it('should leave meta.robots empty (allowing index/follow) for /search without filters', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await search(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/search',
        expect.objectContaining({
          meta: {},
        })
      );
    });
  });
});
