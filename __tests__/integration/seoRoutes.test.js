import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import prisma from '../../src/config/database.js';
import { resetCache } from '../../src/services/cacheService.js';
import { createSlug } from '../../src/controllers/publicThesisController.js';

describe('SEO Routes Integration Tests (Supertest)', () => {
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

  describe('GET /theses/:id (Legacy Route 301 Canonical Redirect)', () => {
    it('should return HTTP 301 redirecting to /thesis/:id/:slug when thesis exists', async () => {
      const mockThesis = {
        id: 'thesis-test-123',
        title: 'Pengujian Sistem Informasi Kampus',
        status: 'APPROVED',
        files: [],
      };
      jest.spyOn(prisma.thesis, 'findFirst').mockResolvedValue(mockThesis);

      const response = await request(app).get('/theses/thesis-test-123');

      expect(response.status).toBe(301);
      const slug = createSlug(mockThesis.title);
      expect(response.headers.location).toBe(`/thesis/thesis-test-123/${slug}`);
    });

    it('should return HTTP 404 when thesis does not exist', async () => {
      jest.spyOn(prisma.thesis, 'findFirst').mockResolvedValue(null);

      const response = await request(app).get('/theses/non-existent-id');

      expect(response.status).toBe(404);
    });

    it('should return HTTP 301 redirecting to /thesis/:id/:slug when accessed via /theses/:id/:slug', async () => {
      const mockThesis = {
        id: 'thesis-test-456',
        title: 'Pengembangan Aplikasi Mobile',
        status: 'APPROVED',
        files: [],
      };
      jest.spyOn(prisma.thesis, 'findFirst').mockResolvedValue(mockThesis);

      const response = await request(app).get('/theses/thesis-test-456/legacy-slug-parameter');

      expect(response.status).toBe(301);
      const slug = createSlug(mockThesis.title);
      expect(response.headers.location).toBe(`/thesis/thesis-test-456/${slug}`);
    });

    it('should return HTTP 301 redirecting to /thesis/:id/:slug when accessed with trailing slash /theses/:id/', async () => {
      const mockThesis = {
        id: 'thesis-test-789',
        title: 'Optimasi Sistem Jaringan',
        status: 'APPROVED',
        files: [],
      };
      jest.spyOn(prisma.thesis, 'findFirst').mockResolvedValue(mockThesis);

      const response = await request(app).get('/theses/thesis-test-789/');

      expect(response.status).toBe(301);
      const slug = createSlug(mockThesis.title);
      expect(response.headers.location).toBe(`/thesis/thesis-test-789/${slug}`);
    });
  });

  describe('GET /sitemap.xml', () => {
    it('should return HTTP 200 with XML content-type and valid sitemap entries', async () => {
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([
        {
          id: 'thesis-abc',
          title: 'Analisis Algoritma',
          updatedAt: new Date('2025-01-01'),
        },
      ]);

      const response = await request(app).get('/sitemap.xml');

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toContain('application/xml');
      expect(response.text).toContain('/browse/faculties');
      expect(response.text).toContain('/thesis/thesis-abc/analisis-algoritma');
      expect(response.text).not.toContain('/search');
    });
  });

  describe('GET /search Robots Meta Tag', () => {
    it('should include <meta name="robots" content="noindex, follow" /> on filtered search', async () => {
      jest.spyOn(prisma.faculty, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.thesis, 'groupBy').mockResolvedValue([]);
      jest.spyOn(prisma.researchMethod, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.thesis, 'count').mockResolvedValue(0);

      const response = await request(app).get('/search?q=testing');

      expect(response.status).toBe(200);
      expect(response.text).toContain('<meta name="robots" content="noindex, follow" />');
    });

    it('should NOT include meta robots tag on unfiltered empty /search', async () => {
      jest.spyOn(prisma.faculty, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.thesis, 'groupBy').mockResolvedValue([]);
      jest.spyOn(prisma.researchMethod, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.thesis, 'count').mockResolvedValue(0);

      const response = await request(app).get('/search');

      expect(response.status).toBe(200);
      expect(response.text).not.toContain('<meta name="robots"');
    });
  });
});
