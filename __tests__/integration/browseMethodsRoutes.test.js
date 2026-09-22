import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import prisma from '../../src/config/database.js';
import { resetCache } from '../../src/services/cacheService.js';

describe('Browse Methods Route Integration Tests (Supertest)', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await resetCache();
    if (prisma?.systemSetting?.findMany) {
      jest.spyOn(prisma.systemSetting, 'findMany').mockResolvedValue([]);
    }
    if (prisma?.service?.findMany) {
      jest.spyOn(prisma.service, 'findMany').mockResolvedValue([]);
    }
  });

  describe('Convenience 301 Permanent Redirects', () => {
    it('GET /browse/methods/:method should return HTTP 301 redirecting to /browse/methods?method=:method', async () => {
      const response = await request(app).get('/browse/methods/QUALITATIVE');

      expect(response.status).toBe(301);
      expect(response.headers.location).toBe('/browse/methods?method=QUALITATIVE');
    });
  });

  describe('GET /browse/methods Live Render', () => {
    const mockResearchMethods = [
      { code: 'QUALITATIVE', name: 'Kualitatif', nameEn: 'Qualitative', sortOrder: 1, isActive: true },
      { code: 'QUANTITATIVE', name: 'Kuantitatif', nameEn: 'Quantitative', sortOrder: 2, isActive: true }
    ];

    const mockDepartments = [
      {
        id: 'dept-if',
        name: 'Teknik Informatika',
        code: 'IF',
        faculty: { id: 'fac-ft', name: 'Fakultas Teknik' }
      }
    ];

    it('should render HTTP 200 with Master-Detail Split Layout', async () => {
      jest.spyOn(prisma.thesis, 'groupBy')
        .mockResolvedValueOnce([{ researchMethodCode: 'QUALITATIVE', _count: { _all: 10 } }])
        .mockResolvedValueOnce([{ researchMethodCode: 'QUALITATIVE', departmentId: 'dept-if', _count: { _all: 10 } }]);
      jest.spyOn(prisma.researchMethod, 'findMany').mockResolvedValue(mockResearchMethods);
      jest.spyOn(prisma.department, 'findMany').mockResolvedValue(mockDepartments);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([
        { keywords: 'wawancara, studi kasus', keywordsEn: 'interview, case study' }
      ]);

      const response = await request(app).get('/browse/methods?lang=id');

      expect(response.status).toBe(200);
      expect(response.text).toContain('Indeks Naskah Berdasarkan Metode Riset');
      expect(response.text).toContain('lg:col-span-5');
      expect(response.text).toContain('lg:col-span-7');
      expect(response.text).toContain('Telusuri Koleksi Skripsi');
      expect(response.text).toContain('/search?method=QUALITATIVE');
      expect(response.text).toContain('tabular-nums');
      expect(response.text).not.toContain('aria-label="Breadcrumb"');
      expect(response.text).not.toMatch(/dossier/i);
    });

    it('should render HTTP 200 in English locale when requested', async () => {
      jest.spyOn(prisma.thesis, 'groupBy')
        .mockResolvedValueOnce([{ researchMethodCode: 'QUALITATIVE', _count: { _all: 10 } }])
        .mockResolvedValueOnce([{ researchMethodCode: 'QUALITATIVE', departmentId: 'dept-if', _count: { _all: 10 } }]);
      jest.spyOn(prisma.researchMethod, 'findMany').mockResolvedValue(mockResearchMethods);
      jest.spyOn(prisma.department, 'findMany').mockResolvedValue(mockDepartments);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([]);

      const response = await request(app).get('/browse/methods?lang=en');

      expect(response.status).toBe(200);
      expect(response.text).toContain('Research Methods');
    });
  });
});
