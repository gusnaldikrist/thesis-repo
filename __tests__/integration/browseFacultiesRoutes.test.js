import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import prisma from '../../src/config/database.js';
import { resetCache } from '../../src/services/cacheService.js';

describe('Browse Faculties Route Integration Tests (Supertest)', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await resetCache();
    // Fast mock for system settings so middleware doesn't hang attempting PostgreSQL connection
    if (prisma?.systemSetting?.findMany) {
      jest.spyOn(prisma.systemSetting, 'findMany').mockResolvedValue([]);
    }
    if (prisma?.service?.findMany) {
      jest.spyOn(prisma.service, 'findMany').mockResolvedValue([]);
    }
  });

  describe('Legacy 301 Permanent Redirects', () => {
    it('GET /browse/faculties/:id should return HTTP 301 redirecting to /browse/faculties?faculty=:id', async () => {
      const response = await request(app).get('/browse/faculties/cmk6inzf1000240be1qerdwa7');

      expect(response.status).toBe(301);
      expect(response.headers.location).toBe('/browse/faculties?faculty=cmk6inzf1000240be1qerdwa7');
    });

    it('GET /browse/departments/:id should return HTTP 301 redirecting to /search?department=:id', async () => {
      const response = await request(app).get('/browse/departments/cmk7roxwl000540beqy027c55');

      expect(response.status).toBe(301);
      expect(response.headers.location).toBe('/search?department=cmk7roxwl000540beqy027c55');
    });
  });

  describe('GET /browse/faculties Live Render', () => {
    const mockFacultiesRaw = [
      {
        id: 'fac-fkominfo',
        name: 'Fakultas Komunikasi dan Informasi',
        nameEn: 'Faculty of Communication and Information',
        code: 'FKOMINFO',
        description: 'Fakultas bidang komunikasi dan informasi.',
        departments: [
          { id: 'dept-pr', name: 'Ilmu Komunikasi (Public Relations)', nameEn: 'Communication Science (PR)', code: 'FKOMINFO-PR' },
          { id: 'dept-jr', name: 'Ilmu Komunikasi (Jurnalistik)', nameEn: 'Communication Science (Journalism)', code: 'FKOMINFO-JR' }
        ]
      }
    ];

    it('should render HTTP 200 with Split Dossier layout and without accreditation badges', async () => {
      jest.spyOn(prisma.faculty, 'findMany').mockResolvedValue(mockFacultiesRaw);
      jest.spyOn(prisma.thesis, 'groupBy')
        .mockResolvedValueOnce([{ departmentId: 'dept-pr', _count: { _all: 10 } }])
        .mockResolvedValueOnce([{ departmentId: 'dept-pr', _count: { _all: 5 } }]);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([
        { keywords: 'jurnalistik, media digital', keywordsEn: 'journalism, digital media' }
      ]);

      const response = await request(app).get('/browse/faculties?lang=id');

      expect(response.status).toBe(200);
      expect(response.text).toContain('Direktori Fakultas &amp; Program Studi');
      expect(response.text).toContain('lg:col-span-5');
      expect(response.text).toContain('lg:col-span-7');
      expect(response.text).toContain('Telusuri Koleksi Skripsi');
      expect(response.text).toContain('/search?department=dept-pr');
      expect(response.text).toContain('tabular-nums');
      expect(response.text).not.toContain('aria-label="Breadcrumb"');
      expect(response.text).not.toMatch(/akreditasi/i);
      expect(response.text).not.toContain('#000000');
    });

    it('should render HTTP 200 in English locale when requested', async () => {
      jest.spyOn(prisma.faculty, 'findMany').mockResolvedValue(mockFacultiesRaw);
      jest.spyOn(prisma.thesis, 'groupBy')
        .mockResolvedValueOnce([{ departmentId: 'dept-pr', _count: { _all: 10 } }])
        .mockResolvedValueOnce([{ departmentId: 'dept-pr', _count: { _all: 5 } }]);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([]);

      const response = await request(app).get('/browse/faculties?lang=en');

      expect(response.status).toBe(200);
      expect(response.text).toContain('Faculties &amp; Academic Departments');
    });
  });
});
