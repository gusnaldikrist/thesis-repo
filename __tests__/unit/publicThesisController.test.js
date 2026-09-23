import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import fs from 'fs';
import path from 'path';
import { createMockRequest, createMockResponse } from '../helpers/testHelpers.js';
import prisma from '../../src/config/database.js';
import { resetCache } from '../../src/services/cacheService.js';
import {
  show,
  download,
  preview,
  exportBibtex,
  createSlug,
} from '../../src/controllers/publicThesisController.js';

describe('Public Thesis Controller Unit Tests', () => {
  const futureDate = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000); // 60 days in future

  const mockApprovedThesis = {
    id: 'thesis-uuid-1',
    title: 'Analisis Performa Sistem Repositori Berkas Akademik',
    titleEn: 'Performance Analysis of Academic Repository File System',
    authorName: 'Budi Santoso',
    studentId: '2001001',
    graduationYear: 2024,
    defenseDate: new Date('2024-06-15'),
    publishedAt: new Date('2024-07-01'),
    abstractId: 'Abstrak bahasa Indonesia mengenai performa repositori.',
    abstractEn: 'English abstract regarding repository performance.',
    keywords: 'performa, repositori, akademik',
    keywordsEn: 'performance, repository, academic',
    researchMethodCode: 'QUANTITATIVE',
    viewCount: 50,
    downloadCount: 20,
    status: 'APPROVED',
    department: {
      id: 'dept-if',
      name: 'Teknik Informatika',
      faculty: {
        id: 'fac-ft',
        name: 'Fakultas Teknik',
      },
    },
    submitter: {
      id: 'user-admin',
      name: 'Staf Perpustakaan',
    },
    advisor1: {
      id: 'adv-1',
      name: 'Dr. Pembimbing Satu',
      displayName: 'Dr. Pembimbing Satu, M.T.',
      department: { id: 'dept-if', name: 'Teknik Informatika' },
    },
    advisor2: null,
    examiner1: {
      id: 'ex-1',
      name: 'Dr. Penguji Satu',
      displayName: 'Dr. Penguji Satu, M.Sc.',
      department: { id: 'dept-if', name: 'Teknik Informatika' },
    },
    examiner2: null,
    examiner3: null,
    files: [
      {
        id: 'file-pub-1',
        thesisId: 'thesis-uuid-1',
        fileType: 'COVER',
        label: 'Halaman Judul & Cover',
        filename: 'cover.pdf',
        originalFilename: 'cover-budi.pdf',
        filePath: 'public/uploads/theses/cover.pdf',
        fileSize: 102400,
        mimeType: 'application/pdf',
        accessLevel: 'PUBLIC',
        embargoUntil: null,
        embargoReason: null,
        downloadCount: 15,
        sequenceOrder: 1,
        isExternal: false,
        externalUrl: null,
      },
      {
        id: 'file-restricted-1',
        thesisId: 'thesis-uuid-1',
        fileType: 'CHAPTER_4',
        label: 'Bab IV Hasil dan Pembahasan',
        filename: 'bab4.pdf',
        originalFilename: 'bab4-budi.pdf',
        filePath: 'public/uploads/theses/bab4.pdf',
        fileSize: 512000,
        mimeType: 'application/pdf',
        accessLevel: 'RESTRICTED',
        embargoUntil: null,
        embargoReason: 'Data rahasia mitra industri',
        downloadCount: 0,
        sequenceOrder: 4,
        isExternal: false,
        externalUrl: null,
      },
      {
        id: 'file-embargoed-active',
        thesisId: 'thesis-uuid-1',
        fileType: 'FULL_TEXT',
        label: 'Naskah Lengkap Skripsi',
        filename: 'fulltext.pdf',
        originalFilename: 'fulltext-budi.pdf',
        filePath: 'public/uploads/theses/fulltext.pdf',
        fileSize: 1048576,
        mimeType: 'application/pdf',
        accessLevel: 'EMBARGOED',
        embargoUntil: futureDate,
        embargoReason: 'Pendaftaran paten sedang berlangsung',
        downloadCount: 0,
        sequenceOrder: 99,
        isExternal: false,
        externalUrl: null,
      },
    ],
  };

const createTestResponse = () => {
  const res = createMockResponse();
  res.set = jest.fn().mockReturnThis();
  res.setHeader = jest.fn().mockReturnThis();
  res.on = jest.fn();
  res.removeListener = jest.fn();
  return res;
};

  beforeEach(async () => {
    jest.clearAllMocks();
    await resetCache();

    if (prisma?.systemSetting?.findMany) {
      jest.spyOn(prisma.systemSetting, 'findMany').mockResolvedValue([]);
    }

    if (prisma?.$transaction) {
      jest.spyOn(prisma, '$transaction').mockImplementation(async (cb) => {
        if (typeof cb === 'function') {
          return cb({
            thesis: { update: jest.fn().mockResolvedValue({ viewCount: 51 }) },
            statisticsLog: { create: jest.fn().mockResolvedValue({ id: 'log-1' }) },
          });
        }
        return null;
      });
    }

    jest.spyOn(prisma.thesis, 'findFirst').mockResolvedValue(mockApprovedThesis);
    jest.spyOn(prisma.thesis, 'count').mockResolvedValue(1);
    jest.spyOn(prisma.thesisFile, 'findFirst').mockImplementation(async ({ where }) => {
      const targetFile = mockApprovedThesis.files.find((f) => f.id === where.id);
      if (!targetFile) return null;
      return {
        ...targetFile,
        thesis: {
          id: mockApprovedThesis.id,
          status: mockApprovedThesis.status,
        },
      };
    });
  });

  describe('1. Detail Skripsi & Metadata Rendering (show)', () => {
    it('should render thesis-detail layout with complete metadata and APA citation', async () => {
      const req = createMockRequest({
        params: { id: 'thesis-uuid-1' },
      });
      const res = createTestResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await show(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/thesis-detail',
        expect.objectContaining({
          title: 'Analisis Performa Sistem Repositori Berkas Akademik',
          thesis: expect.objectContaining({
            id: 'thesis-uuid-1',
            authorName: 'Budi Santoso',
            graduationYear: 2024,
            citation: expect.stringContaining('Santoso, B.'),
          }),
          meta: expect.objectContaining({
            title: expect.any(String),
            description: expect.any(String),
            structuredData: expect.any(String),
            openGraph: expect.any(Object),
            twitter: expect.any(Object),
          }),
        })
      );
    });

    it('should return 404 when thesis does not exist or status is not APPROVED', async () => {
      jest.spyOn(prisma.thesis, 'findFirst').mockResolvedValue(null);

      const req = createMockRequest({ params: { id: 'non-existent' } });
      const res = createTestResponse();
      const next = jest.fn();

      await show(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.render).toHaveBeenCalledWith('errors/404', expect.objectContaining({
        statusCode: 404,
      }));
    });

    it('should include og:image from public COVER file and structuredData publisher with logo', async () => {
      const req = createMockRequest({
        params: { id: 'thesis-uuid-1', slug: createSlug(mockApprovedThesis.title) },
        headers: { host: 'localhost:3000' },
      });
      const res = createTestResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await show(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/thesis-detail',
        expect.objectContaining({
          meta: expect.objectContaining({
            openGraph: expect.objectContaining({
              image: 'http://localhost:3000/uploads/theses/cover.pdf',
            }),
            twitter: expect.objectContaining({
              image: 'http://localhost:3000/uploads/theses/cover.pdf',
            }),
          }),
        })
      );

      const renderCall = res.renderWithLayout.mock.calls[0];
      const renderedMeta = renderCall[1].meta;
      const structuredData = JSON.parse(renderedMeta.structuredData);

      expect(structuredData['@type']).toBe('Thesis');
      expect(structuredData.publisher).toBeDefined();
      expect(structuredData.publisher['@type']).toBe('CollegeOrUniversity');
      expect(structuredData.publisher.name).toBeDefined();
      expect(structuredData.publisher.logo).toBeDefined();
      expect(structuredData.publisher.logo['@type']).toBe('ImageObject');
      expect(structuredData.publisher.logo.url).toBeDefined();
    });

    it('should fallback og:image to institution logo/placeholder when no COVER file exists', async () => {
      const thesisWithoutCover = {
        ...mockApprovedThesis,
        id: 'thesis-no-cover',
        files: mockApprovedThesis.files.filter((f) => f.fileType !== 'COVER'),
      };
      jest.spyOn(prisma.thesis, 'findFirst').mockResolvedValue(thesisWithoutCover);

      const req = createMockRequest({
        params: { id: 'thesis-no-cover', slug: createSlug(thesisWithoutCover.title) },
        headers: { host: 'localhost:3000' },
      });
      const res = createTestResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      await show(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        'public/thesis-detail',
        expect.objectContaining({
          meta: expect.objectContaining({
            openGraph: expect.objectContaining({
              image: expect.stringMatching(/(\/branding\/|\/placeholder-cover\.svg)/),
            }),
          }),
        })
      );
    });
  });

  describe('2. Canonical Slug 301 Redirect', () => {
    it('should redirect 301 to canonical slug when slug param is incorrect', async () => {
      const expectedCanonicalSlug = createSlug(mockApprovedThesis.title);

      const req = createMockRequest({
        params: {
          id: 'thesis-uuid-1',
          slug: 'wrong-or-outdated-slug-value',
        },
      });
      const res = createTestResponse();
      const next = jest.fn();

      await show(req, res, next);

      expect(res.redirect).toHaveBeenCalledWith(
        301,
        `/thesis/thesis-uuid-1/${expectedCanonicalSlug}`
      );
    });

    it('should redirect 301 to canonical slug when accessed via alternative /theses/:id route', async () => {
      const expectedCanonicalSlug = createSlug(mockApprovedThesis.title);

      const req = createMockRequest({
        params: { id: 'thesis-uuid-1' },
        originalUrl: '/theses/thesis-uuid-1',
        path: '/theses/thesis-uuid-1',
      });
      const res = createTestResponse();
      const next = jest.fn();

      await show(req, res, next);

      expect(res.redirect).toHaveBeenCalledWith(
        301,
        `/thesis/thesis-uuid-1/${expectedCanonicalSlug}`
      );
    });
  });

  describe('3. SEC-01 Embargo Enforcement for Guest Visitors', () => {
    it('should reject guest download of RESTRICTED file with HTTP 403 Access Restricted', async () => {
      const req = createMockRequest({
        params: { id: 'thesis-uuid-1', fileId: 'file-restricted-1' },
        user: undefined, // Guest / Anonymous visitor
      });
      const res = createTestResponse();
      const next = jest.fn();

      await download(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.render).toHaveBeenCalledWith('errors/403', expect.objectContaining({
        statusCode: 403,
        title: 'Access Restricted',
        message: 'Access to this file is restricted.',
      }));
    });

    it('should reject guest download of active EMBARGOED file with HTTP 403 File Embargoed', async () => {
      const req = createMockRequest({
        params: { id: 'thesis-uuid-1', fileId: 'file-embargoed-active' },
        user: undefined, // Guest visitor
      });
      const res = createTestResponse();
      const next = jest.fn();

      await download(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.render).toHaveBeenCalledWith('errors/403', expect.objectContaining({
        statusCode: 403,
        title: 'File Embargoed',
        message: expect.stringContaining('This file is embargoed until'),
      }));
    });

    it('should allow guest to download EMBARGOED file if embargo date has passed (expired)', async () => {
      const pastDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000); // 10 days ago
      const expiredFile = {
        ...mockApprovedThesis.files[0],
        id: 'file-embargo-expired',
        accessLevel: 'EMBARGOED',
        embargoUntil: pastDate,
      };

      jest.spyOn(prisma.thesisFile, 'findFirst').mockResolvedValueOnce({
        ...expiredFile,
        thesis: { id: mockApprovedThesis.id, status: 'APPROVED' },
      });

      jest.spyOn(fs.promises, 'stat').mockResolvedValue({ size: 102400 });
      const mockStream = { pipe: jest.fn(), on: jest.fn(), destroy: jest.fn() };
      jest.spyOn(fs, 'createReadStream').mockReturnValue(mockStream);

      const req = createMockRequest({
        params: { id: 'thesis-uuid-1', fileId: 'file-embargo-expired' },
        user: undefined, // Guest visitor
      });
      const res = createTestResponse();
      const next = jest.fn();

      await download(req, res, next);

      expect(res.set).toHaveBeenCalledWith(expect.objectContaining({
        'Content-Type': 'application/pdf',
        'Content-Disposition': expect.stringContaining('attachment; filename='),
      }));
      expect(mockStream.pipe).toHaveBeenCalledWith(res);
    });

    it('should return 404 when thesis status is not APPROVED', async () => {
      jest.spyOn(prisma.thesisFile, 'findFirst').mockResolvedValueOnce({
        ...mockApprovedThesis.files[0],
        thesis: { id: mockApprovedThesis.id, status: 'DRAFT' },
      });

      const req = createMockRequest({
        params: { id: 'thesis-uuid-1', fileId: 'file-pub-1' },
      });
      const res = createTestResponse();
      const next = jest.fn();

      await download(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.render).toHaveBeenCalledWith('errors/404', expect.objectContaining({
        statusCode: 404,
      }));
    });

    it('should return 404 when file path attempts directory traversal', async () => {
      jest.spyOn(prisma.thesisFile, 'findFirst').mockResolvedValueOnce({
        ...mockApprovedThesis.files[0],
        filePath: 'public/../../etc/passwd',
        thesis: { id: mockApprovedThesis.id, status: 'APPROVED' },
      });

      const req = createMockRequest({
        params: { id: 'thesis-uuid-1', fileId: 'file-pub-1' },
      });
      const res = createTestResponse();
      const next = jest.fn();

      await download(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.render).toHaveBeenCalledWith('errors/404', expect.objectContaining({
        statusCode: 404,
      }));
    });

    it('should reject preview of RESTRICTED file for guest with HTTP 403', async () => {
      const req = createMockRequest({
        params: { id: 'thesis-uuid-1', fileId: 'file-restricted-1' },
        user: undefined,
      });
      const res = createTestResponse();
      const next = jest.fn();

      await preview(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.send).toHaveBeenCalledWith('Access restricted to administrators.');
    });
  });

  describe('4. SEC-03 Role Hierarchy Bypass for Administrators', () => {
    it('should allow ADMIN to preview RESTRICTED file', async () => {
      const req = createMockRequest({
        params: { id: 'thesis-uuid-1', fileId: 'file-restricted-1' },
        user: { id: 'admin-1', role: 'ADMIN' },
      });
      const res = createTestResponse();
      const next = jest.fn();

      jest.spyOn(fs.promises, 'stat').mockResolvedValue({ size: 512000 });
      const mockStream = { pipe: jest.fn(), on: jest.fn(), destroy: jest.fn() };
      jest.spyOn(fs, 'createReadStream').mockReturnValue(mockStream);

      await preview(req, res, next);

      expect(res.set).toHaveBeenCalledWith(expect.objectContaining({
        'Content-Type': 'application/pdf',
        'Content-Disposition': expect.stringContaining('inline; filename='),
      }));
      expect(mockStream.pipe).toHaveBeenCalledWith(res);
    });
    it('should allow SUPER_ADMIN to download RESTRICTED file', async () => {
      const req = createMockRequest({
        params: { id: 'thesis-uuid-1', fileId: 'file-restricted-1' },
        user: { id: 'admin-super', role: 'SUPER_ADMIN' },
      });
      const res = createTestResponse();
      const next = jest.fn();

      jest.spyOn(fs.promises, 'stat').mockResolvedValue({ size: 512000 });
      const mockStream = {
        pipe: jest.fn(),
        on: jest.fn(),
        destroy: jest.fn(),
      };
      jest.spyOn(fs, 'createReadStream').mockReturnValue(mockStream);

      await download(req, res, next);

      expect(res.set).toHaveBeenCalledWith(expect.objectContaining({
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="bab4-budi.pdf"',
        'Content-Length': 512000,
      }));
      expect(mockStream.pipe).toHaveBeenCalledWith(res);
    });

    it('should allow regular ADMIN to download RESTRICTED file', async () => {
      const req = createMockRequest({
        params: { id: 'thesis-uuid-1', fileId: 'file-restricted-1' },
        user: { id: 'admin-1', role: 'ADMIN' },
      });
      const res = createTestResponse();
      const next = jest.fn();

      jest.spyOn(fs.promises, 'stat').mockResolvedValue({ size: 512000 });
      const mockStream = {
        pipe: jest.fn(),
        on: jest.fn(),
        destroy: jest.fn(),
      };
      jest.spyOn(fs, 'createReadStream').mockReturnValue(mockStream);

      await download(req, res, next);

      expect(res.set).toHaveBeenCalledWith(expect.objectContaining({
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="bab4-budi.pdf"',
        'Content-Length': 512000,
      }));
      expect(mockStream.pipe).toHaveBeenCalledWith(res);
    });
  });

  describe('5. Public File Download', () => {
    it('should stream PUBLIC file with attachment disposition', async () => {
      const req = createMockRequest({
        params: { id: 'thesis-uuid-1', fileId: 'file-pub-1' },
        user: undefined, // guest can download public files
      });
      const res = createTestResponse();
      const next = jest.fn();

      jest.spyOn(fs.promises, 'stat').mockResolvedValue({ size: 102400 });
      const mockStream = {
        pipe: jest.fn(),
        on: jest.fn(),
        destroy: jest.fn(),
      };
      jest.spyOn(fs, 'createReadStream').mockReturnValue(mockStream);

      await download(req, res, next);

      expect(res.set).toHaveBeenCalledWith(expect.objectContaining({
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="cover-budi.pdf"',
        'Content-Length': 102400,
      }));
      expect(mockStream.pipe).toHaveBeenCalledWith(res);
    });

    it('should return 404 if file does not exist on disk', async () => {
      const req = createMockRequest({
        params: { id: 'thesis-uuid-1', fileId: 'file-pub-1' },
      });
      const res = createTestResponse();
      const next = jest.fn();

      const enoent = new Error('File not found');
      enoent.code = 'ENOENT';
      jest.spyOn(fs.promises, 'stat').mockRejectedValue(enoent);

      await download(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.render).toHaveBeenCalledWith('errors/404', expect.objectContaining({
        statusCode: 404,
      }));
    });
  });

  describe('6. BibTeX Citation Export', () => {
    it('should export BibTeX file with application/x-bibtex content type', async () => {
      const req = createMockRequest({
        params: { id: 'thesis-uuid-1' },
      });
      const res = createTestResponse();
      const next = jest.fn();

      await exportBibtex(req, res, next);

      expect(res.set).toHaveBeenCalledWith(expect.objectContaining({
        'Content-Type': 'application/x-bibtex; charset=utf-8',
        'Content-Disposition': 'attachment; filename="thesis_thesis-uuid-1.bib"',
      }));
      expect(res.send).toHaveBeenCalledWith(expect.any(Buffer));
    });

    it('should return 404 when thesisId is missing in exportBibtex', async () => {
      const req = createMockRequest({ params: {} });
      const res = createTestResponse();
      const next = jest.fn();

      await exportBibtex(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.send).toHaveBeenCalledWith('Thesis not found');
    });
  });
});
