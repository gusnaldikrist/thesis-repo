import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import ejs from 'ejs';
import path from 'path';
import fs from 'fs';
import { createMockRequest, createMockResponse } from '../helpers/testHelpers.js';
import prisma from '../../src/config/database.js';
import { resetCache } from '../../src/services/cacheService.js';
import publicController from '../../src/controllers/publicController.js';
import publicThesisController, { buildMeta, createSlug } from '../../src/controllers/publicThesisController.js';
import searchController from '../../src/controllers/searchController.js';

describe('SEO Hardening Test Suite (Backlog Item #4)', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await resetCache();
  });

  describe('1. Meta Robots Layout & Search Controller', () => {
    const mainLayoutPath = path.resolve('views/layouts/main.ejs');
    const layoutTemplate = fs.readFileSync(mainLayoutPath, 'utf8');

    const defaultLocals = {
      currentLocale: 'id',
      locale: 'id',
      title: 'Halaman',
      meta: {},
      branding: { universityName: 'SUAKA' },
      csrfToken: 'test-token',
      availableLocales: ['en', 'id'],
      activeServices: [],
      currentUrl: '/',
      user: null,
      flash: {},
      t: (k, fb) => fb || k,
      body: '<p>Content</p>',
    };

    it('views/layouts/main.ejs should render <meta name="robots"> tag when pageMeta.robots is provided', () => {
      const renderedHtml = ejs.render(layoutTemplate, {
        ...defaultLocals,
        title: 'Hasil Pencarian',
        meta: { robots: 'noindex, follow' },
      }, { filename: mainLayoutPath });

      expect(renderedHtml).toContain('<meta name="robots" content="noindex, follow" />');
    });

    it('views/layouts/main.ejs should NOT render <meta name="robots"> tag when pageMeta.robots is undefined', () => {
      const renderedHtml = ejs.render(layoutTemplate, {
        ...defaultLocals,
        title: 'Halaman Utama',
        meta: {},
      }, { filename: mainLayoutPath });

      expect(renderedHtml).not.toContain('<meta name="robots"');
    });

    it('views/layouts/main.ejs should render valid, unescaped JSON in <script type="application/ld+json"> without HTML entity corruption', () => {
      const mockJson = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Thesis',
        name: 'Pengujian Sistem & Algoritma',
      });
      const renderedHtml = ejs.render(layoutTemplate, {
        ...defaultLocals,
        title: 'Detail Skripsi',
        meta: { structuredData: mockJson },
      }, { filename: mainLayoutPath });

      expect(renderedHtml).not.toContain('&#34;@context&#34;');
      expect(renderedHtml).toContain('"@context":"https://schema.org"');
      const scriptMatch = renderedHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      expect(scriptMatch).not.toBeNull();
      const parsed = JSON.parse(scriptMatch[1].trim());
      expect(parsed['@context']).toBe('https://schema.org');
      expect(parsed['@type']).toBe('Thesis');
      expect(parsed.name).toBe('Pengujian Sistem & Algoritma');
    });

    it('views/layouts/main.ejs should render OpenGraph article tags with property="article:..." instead of property="og:article:..."', () => {
      const renderedHtml = ejs.render(layoutTemplate, {
        ...defaultLocals,
        title: 'Detail Skripsi',
        meta: {
          openGraph: {
            title: 'Skripsi AI',
            'article:published_time': '2024-08-01T00:00:00.000Z',
            'article:author': 'Budi Santoso',
          },
        },
      }, { filename: mainLayoutPath });

      expect(renderedHtml).toContain('<meta property="og:title" content="Skripsi AI" />');
      expect(renderedHtml).toContain('<meta property="article:published_time" content="2024-08-01T00:00:00.000Z" />');
      expect(renderedHtml).toContain('<meta property="article:author" content="Budi Santoso" />');
      expect(renderedHtml).not.toContain('property="og:article:published_time"');
    });

    it('searchController should set robots="noindex, follow" for filtered search queries', async () => {
      jest.spyOn(prisma.faculty, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.thesis, 'groupBy').mockResolvedValue([]);
      jest.spyOn(prisma.researchMethod, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.thesis, 'count').mockResolvedValue(0);

      const filterCases = [
        { q: 'deep learning' },
        { department: 'dept-1' },
        { faculty: 'fac-1' },
        { year: '2024' },
        { method: 'QUALITATIVE' },
        { sort: 'newest' },
        { page: '2' },
        { searchIn: 'title' },
      ];

      for (const query of filterCases) {
        const req = createMockRequest({ query });
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();
        const next = jest.fn();

        await searchController.search(req, res, next);

        expect(res.renderWithLayout).toHaveBeenCalledWith(
          'public/search',
          expect.objectContaining({
            meta: { robots: 'noindex, follow' },
          })
        );
      }
    });

    it('searchController should keep meta.robots empty for blank search without filter params', async () => {
      jest.spyOn(prisma.faculty, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.thesis, 'groupBy').mockResolvedValue([]);
      jest.spyOn(prisma.researchMethod, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.thesis, 'count').mockResolvedValue(0);

      const req = createMockRequest({ query: {} });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await searchController.search(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/search',
        expect.objectContaining({
          meta: {},
        })
      );
    });

    it('searchController should keep meta.robots empty when filter params contain only whitespace strings', async () => {
      jest.spyOn(prisma.faculty, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.thesis, 'groupBy').mockResolvedValue([]);
      jest.spyOn(prisma.researchMethod, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.thesis, 'count').mockResolvedValue(0);

      const req = createMockRequest({
        query: {
          q: '   ',
          faculty: '   ',
          department: '   ',
          method: '   ',
          sort: '   ',
          searchIn: '   ',
        },
      });
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await searchController.search(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/search',
        expect.objectContaining({
          meta: {},
        })
      );
    });
  });

  describe('2. Sitemap XML Coverage & Canonical URLs', () => {
    it('publicController.sitemap should generate valid XML including discovery/static pages and approved theses', async () => {
      const mockApprovedTheses = [
        {
          id: 'thesis-sitemap-1',
          title: 'Implementasi Algoritma Genetika',
          updatedAt: new Date('2025-05-15T00:00:00.000Z'),
        },
        {
          id: 'thesis-sitemap-2',
          title: 'Analisis Big Data',
          updatedAt: new Date('2025-06-20T00:00:00.000Z'),
        },
      ];

      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue(mockApprovedTheses);

      const req = createMockRequest({
        headers: { host: 'repository.ac.id' },
        protocol: 'https',
      });
      let responseType = '';
      let responseBody = '';
      const res = {
        type: jest.fn((type) => {
          responseType = type;
          return {
            send: jest.fn((body) => {
              responseBody = body;
            }),
          };
        }),
      };
      const next = jest.fn();

      await publicController.sitemap(req, res, next);

      expect(res.type).toHaveBeenCalledWith('application/xml');
      expect(responseBody).toContain('<?xml version="1.0" encoding="UTF-8"?>');
      expect(responseBody).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');

      // Check all 9 static discovery pages
      const expectedStaticUrls = [
        { path: 'https://repository.ac.id/', priority: '1.0', changefreq: 'daily' },
        { path: 'https://repository.ac.id/browse', priority: '0.8', changefreq: 'daily' },
        { path: 'https://repository.ac.id/browse/faculties', priority: '0.8', changefreq: 'daily' },
        { path: 'https://repository.ac.id/browse/methods', priority: '0.8', changefreq: 'weekly' },
        { path: 'https://repository.ac.id/browse/years', priority: '0.8', changefreq: 'weekly' },
        { path: 'https://repository.ac.id/services', priority: '0.7', changefreq: 'monthly' },
        { path: 'https://repository.ac.id/about', priority: '0.5', changefreq: 'monthly' },
        { path: 'https://repository.ac.id/faq', priority: '0.5', changefreq: 'monthly' },
        { path: 'https://repository.ac.id/contact', priority: '0.5', changefreq: 'monthly' },
      ];

      for (const item of expectedStaticUrls) {
        expect(responseBody).toContain(`<loc>${item.path}</loc>`);
        expect(responseBody).toContain(`<changefreq>${item.changefreq}</changefreq>`);
        expect(responseBody).toContain(`<priority>${item.priority}</priority>`);
      }

      // Check thesis detail URLs
      const slug1 = createSlug(mockApprovedTheses[0].title);
      expect(responseBody).toContain(`<loc>https://repository.ac.id/thesis/thesis-sitemap-1/${slug1}</loc>`);
      expect(responseBody).toContain('<lastmod>2025-05-15</lastmod>');

      const slug2 = createSlug(mockApprovedTheses[1].title);
      expect(responseBody).toContain(`<loc>https://repository.ac.id/thesis/thesis-sitemap-2/${slug2}</loc>`);
      expect(responseBody).toContain('<lastmod>2025-06-20</lastmod>');

      // Must NOT contain /search
      expect(responseBody).not.toContain('/search');
    });

    it('browseIndex should render browseFaculties (HTTP 200) instead of redirecting', async () => {
      jest.spyOn(prisma.faculty, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.thesis, 'groupBy').mockResolvedValue([]);

      const req = createMockRequest();
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await publicController.browseIndex(req, res, next);

      expect(res.redirect).not.toHaveBeenCalled();
      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/browse-faculties',
        expect.any(Object)
      );
    });

    it('alternative route /theses/:id should redirect 301 to canonical /thesis/:id/:slug', async () => {
      const mockThesis = {
        id: 'thesis-alt-1',
        title: 'Optimasi Jaringan Syaraf Tiruan',
        status: 'APPROVED',
        files: [],
      };
      jest.spyOn(prisma.thesis, 'findFirst').mockResolvedValue(mockThesis);

      const req = createMockRequest({
        params: { id: 'thesis-alt-1' },
        originalUrl: '/theses/thesis-alt-1',
        path: '/theses/thesis-alt-1',
      });
      const res = createMockResponse();
      const next = jest.fn();

      await publicThesisController.show(req, res, next);

      const expectedSlug = createSlug(mockThesis.title);
      expect(res.redirect).toHaveBeenCalledWith(
        301,
        `/thesis/thesis-alt-1/${expectedSlug}`
      );
    });

    it('publicController.sitemap should safely format lastmod when updatedAt is provided as a date string', async () => {
      jest.spyOn(prisma.thesis, 'findMany').mockResolvedValue([
        {
          id: 'thesis-date-str',
          title: 'Uji String Tanggal',
          updatedAt: '2025-11-20T12:00:00.000Z',
        },
      ]);

      const req = createMockRequest({ headers: { host: 'localhost:3000' } });
      let output = '';
      const res = {
        type: jest.fn().mockReturnValue({
          send: jest.fn((body) => {
            output = body;
          }),
        }),
      };
      const next = jest.fn();

      await publicController.sitemap(req, res, next);

      expect(output).toContain('<lastmod>2025-11-20</lastmod>');
    });
  });

  describe('3. Social Metadata (og:image & Twitter) and JSON-LD Publisher', () => {
    const mockThesisWithCover = {
      id: 'thesis-meta-1',
      title: 'Studi Komparasi Model Pembelajaran Mesin',
      authorName: 'Siti Aminah',
      graduationYear: 2024,
      publishedAt: new Date('2024-08-01'),
      abstractId: 'Abstrak penelitian komparasi.',
      keywords: 'machine learning, komparasi',
      files: [
        {
          id: 'file-cover',
          fileType: 'COVER',
          accessLevel: 'PUBLIC',
          filePath: 'public/uploads/theses/cover-sample.jpg',
          embargoUntil: null,
        },
      ],
    };

    const mockThesisWithoutCover = {
      id: 'thesis-meta-2',
      title: 'Analisis Keamanan Siber',
      authorName: 'Bambang Sudarsono',
      graduationYear: 2023,
      publishedAt: new Date('2023-11-15'),
      abstractId: 'Abstrak keamanan siber.',
      keywords: 'cyber security, audit',
      files: [
        {
          id: 'file-pdf',
          fileType: 'CHAPTER_1',
          accessLevel: 'PUBLIC',
          filePath: 'public/uploads/theses/bab1.pdf',
          embargoUntil: null,
        },
      ],
    };

    it('buildMeta should use cover file for og:image and twitter:image when COVER file exists', () => {
      const canonicalUrl = 'https://repository.ac.id/thesis/thesis-meta-1/studi-komparasi';
      const meta = buildMeta(mockThesisWithCover, canonicalUrl, {
        baseUrl: 'https://repository.ac.id',
        branding: {
          universityName: 'Universitas Indonesia',
          logoUrl: '/uploads/branding/logo.png',
        },
      });

      expect(meta.openGraph.image).toBe('https://repository.ac.id/uploads/theses/cover-sample.jpg');
      expect(meta.twitter.image).toBe('https://repository.ac.id/uploads/theses/cover-sample.jpg');
    });

    it('buildMeta should fallback og:image to branding logo when no COVER file exists', () => {
      const canonicalUrl = 'https://repository.ac.id/thesis/thesis-meta-2/analisis-keamanan-siber';
      const meta = buildMeta(mockThesisWithoutCover, canonicalUrl, {
        baseUrl: 'https://repository.ac.id',
        branding: {
          universityName: 'Institut Teknologi Bandung',
          logoUrl: '/uploads/branding/itb-logo.png',
        },
      });

      expect(meta.openGraph.image).toBe('https://repository.ac.id/uploads/branding/itb-logo.png');
      expect(meta.twitter.image).toBe('https://repository.ac.id/uploads/branding/itb-logo.png');
    });

    it('buildMeta should fallback og:image to placeholder when no COVER and no branding logo', () => {
      const canonicalUrl = 'https://repository.ac.id/thesis/thesis-meta-2/analisis-keamanan-siber';
      const meta = buildMeta(mockThesisWithoutCover, canonicalUrl, {
        baseUrl: 'https://repository.ac.id',
        branding: {
          universityName: 'Universitas Suaka',
          logoUrl: null,
        },
      });

      expect(meta.openGraph.image).toBe('https://repository.ac.id/images/placeholder-cover.svg');
      expect(meta.twitter.image).toBe('https://repository.ac.id/images/placeholder-cover.svg');
    });

    it('JSON-LD structuredData publisher should use institution branding name and ImageObject logo', () => {
      const canonicalUrl = 'https://repository.ac.id/thesis/thesis-meta-1/studi-komparasi';
      const meta = buildMeta(mockThesisWithCover, canonicalUrl, {
        baseUrl: 'https://repository.ac.id',
        branding: {
          universityName: 'Universitas Gadjah Mada',
          logoUrl: '/uploads/branding/ugm-logo.png',
        },
      });

      const jsonLd = JSON.parse(meta.structuredData);

      expect(jsonLd['@context']).toBe('https://schema.org');
      expect(jsonLd['@type']).toBe('Thesis');
      expect(jsonLd.publisher).toEqual({
        '@type': 'CollegeOrUniversity',
        name: 'Universitas Gadjah Mada',
        logo: {
          '@type': 'ImageObject',
          url: 'https://repository.ac.id/uploads/branding/ugm-logo.png',
        },
      });
    });

    it('buildMeta should normalize Windows backslashes in cover filePath to web URL forward slashes', () => {
      const mockThesisWithWindowsPath = {
        ...mockThesisWithCover,
        files: [
          {
            id: 'file-win',
            fileType: 'COVER',
            accessLevel: 'PUBLIC',
            filePath: 'public\\uploads\\theses\\win-cover.jpg',
            embargoUntil: null,
          },
        ],
      };

      const meta = buildMeta(mockThesisWithWindowsPath, 'https://repository.ac.id/thesis/1/slug', {
        baseUrl: 'https://repository.ac.id',
      });

      expect(meta.openGraph.image).toBe('https://repository.ac.id/uploads/theses/win-cover.jpg');
      expect(meta.openGraph.image).not.toContain('\\');
    });
  });
});
