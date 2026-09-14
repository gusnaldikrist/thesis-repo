import { describe, it, expect, jest, beforeEach, afterAll } from '@jest/globals';
import { createMockRequest, createMockResponse } from '../helpers/testHelpers.js';
import prisma from '../../src/config/database.js';
import { deleteCache, buildCacheKey } from '../../src/services/cacheService.js';
import {
  browseFaculties,
  facultyDetail,
  departmentDetail
} from '../../src/controllers/publicController.js';
import fs from 'fs';
import path from 'path';

describe('Public Browse by Faculty & Split Dossier Suite', () => {
  const clearTestCache = async () => {
    await deleteCache(buildCacheKey('public', 'browse_faculties_dossier', 'en'));
    await deleteCache(buildCacheKey('public', 'browse_faculties_dossier', 'id'));
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    await clearTestCache();
  });

  afterAll(async () => {
    await clearTestCache();
  });

  describe('1. Legacy Redirects (HTTP 301)', () => {
    it('facultyDetail should 301 redirect to /browse/faculties?faculty=:id', () => {
      const req = createMockRequest({ params: { id: 'faculty-123' } });
      const res = createMockResponse();

      facultyDetail(req, res);

      expect(res.redirect).toHaveBeenCalledWith(301, '/browse/faculties?faculty=faculty-123');
    });

    it('facultyDetail should redirect to /browse/faculties when id is missing', () => {
      const req = createMockRequest({ params: {} });
      const res = createMockResponse();

      facultyDetail(req, res);

      expect(res.redirect).toHaveBeenCalledWith(301, '/browse/faculties');
    });

    it('departmentDetail should 301 redirect to /search?department=:id', () => {
      const req = createMockRequest({ params: { id: 'dept-456' } });
      const res = createMockResponse();

      departmentDetail(req, res);

      expect(res.redirect).toHaveBeenCalledWith(301, '/search?department=dept-456');
    });

    it('departmentDetail should redirect to /search when id is missing', () => {
      const req = createMockRequest({ params: {} });
      const res = createMockResponse();

      departmentDetail(req, res);

      expect(res.redirect).toHaveBeenCalledWith(301, '/search');
    });
  });

  describe('2. browseFaculties Controller', () => {
    const mockFacultiesRaw = [
      {
        id: 'fac-1',
        name: 'Fakultas Teknik',
        nameEn: 'Faculty of Engineering',
        code: 'FT',
        description: 'Fakultas teknik terkemuka',
        departments: [
          { id: 'dept-1', name: 'Informatika', nameEn: 'Informatics', code: 'IF' },
          { id: 'dept-2', name: 'Sistem Informasi', nameEn: 'Information Systems', code: 'SI' }
        ]
      },
      {
        id: 'fac-2',
        name: 'Fakultas Ekonomi',
        nameEn: 'Faculty of Economics',
        code: 'FE',
        description: 'Fakultas ekonomi dan bisnis',
        departments: [
          { id: 'dept-3', name: 'Akuntansi', nameEn: 'Accounting', code: 'AK' }
        ]
      }
    ];

    const mockThesisGroups = [
      { departmentId: 'dept-1', _count: { _all: 25 } },
      { departmentId: 'dept-2', _count: { _all: 15 } },
      { departmentId: 'dept-3', _count: { _all: 40 } }
    ];

    const mockOpenAccessGroups = [
      { departmentId: 'dept-1', _count: { _all: 20 } },
      { departmentId: 'dept-2', _count: { _all: 10 } },
      { departmentId: 'dept-3', _count: { _all: 30 } }
    ];

    it('should query faculties, departments, and render browse-faculties', async () => {
      jest.spyOn(prisma.faculty, 'findMany').mockResolvedValue(mockFacultiesRaw);
      jest.spyOn(prisma.thesis, 'groupBy')
        .mockResolvedValueOnce(mockThesisGroups)
        .mockResolvedValueOnce(mockOpenAccessGroups);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([
        { keywords: 'data science, machine learning', keywordsEn: 'ai' }
      ]);

      const req = createMockRequest({ query: {} });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();

      await browseFaculties(req, res);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/browse-faculties',
        expect.objectContaining({
          title: 'Browse by Faculty',
          offline: false,
          activeFacultyId: expect.any(String),
          faculties: expect.any(Array)
        })
      );
    });

    it('should respect ?faculty=<id> query param', async () => {
      jest.spyOn(prisma.faculty, 'findMany').mockResolvedValue(mockFacultiesRaw);
      jest.spyOn(prisma.thesis, 'groupBy')
        .mockResolvedValueOnce(mockThesisGroups)
        .mockResolvedValueOnce(mockOpenAccessGroups);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([]);

      const req = createMockRequest({ query: { faculty: 'fac-2' } });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();

      await browseFaculties(req, res);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/browse-faculties',
        expect.objectContaining({
          activeFacultyId: 'fac-2'
        })
      );
    });
  });

  describe('3. Obsolete View Templates Cleaned Up', () => {
    it('views/public/department-detail.ejs should not exist', () => {
      const deptDetailPath = path.resolve('views/public/department-detail.ejs');
      expect(fs.existsSync(deptDetailPath)).toBe(false);
    });

    it('views/public/faculty-detail.ejs should not exist', () => {
      const facultyDetailPath = path.resolve('views/public/faculty-detail.ejs');
      expect(fs.existsSync(facultyDetailPath)).toBe(false);
    });
  });

  describe('4. Search Filter Collapse Threshold in views/public/search.ejs', () => {
    it('search.ejs should keep selected departments visible even beyond threshold', () => {
      const searchEjsContent = fs.readFileSync(path.resolve('views/public/search.ejs'), 'utf-8');
      expect(searchEjsContent).toContain('selectedDepartmentIds.includes(department.id) || deptIndex < DEPT_COLLAPSE_THRESHOLD');
      expect(searchEjsContent).toContain('selectedDepartmentIds.includes(department.id) || mobileDeptIndex < DEPT_COLLAPSE_THRESHOLD');
    });
  });

  describe('5. Browse Faculties View Template Compliance', () => {
    it('browse-faculties.ejs should implement Split Dossier and adhere to design rules', () => {
      const templateContent = fs.readFileSync(path.resolve('views/public/browse-faculties.ejs'), 'utf-8');
      
      // Split Dossier 5:7 columns
      expect(templateContent).toContain('lg:col-span-5');
      expect(templateContent).toContain('lg:col-span-7');

      // Sticky master rail
      expect(templateContent).toContain('sticky top-24');

      // Tabular nums on metrics
      expect(templateContent).toContain('tabular-nums');

      // Action button text
      expect(templateContent).toContain('Telusuri Koleksi Skripsi');

      // Search CTA link to /search?department=
      expect(templateContent).toContain('/search?department=');

      // No accreditation badges (Unggul, A, B badges banned)
      expect(templateContent).not.toMatch(/akreditasi/i);
      expect(templateContent).not.toMatch(/unggul/i);

      // No pure black hex
      expect(templateContent).not.toContain('#000000');
    });
  });
});
