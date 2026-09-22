import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import prisma from '../../src/config/database.js';
import {
  releaseExpiredEmbargoes,
  releaseEmbargoForFile,
  getEmbargoedFiles,
} from '../../src/services/embargoService.js';

describe('Embargo Service Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('releaseExpiredEmbargoes', () => {
    it('should release files whose embargo date has passed and update to PUBLIC', async () => {
      const dueFiles = [
        { id: 'file-1' },
        { id: 'file-2' },
      ];
      const releasedFiles = [
        { id: 'file-1', thesisId: 'thesis-1', fileType: 'CHAPTER_4', embargoUntil: null, embargoReason: null },
        { id: 'file-2', thesisId: 'thesis-2', fileType: 'CHAPTER_5', embargoUntil: null, embargoReason: null },
      ];

      const mockTx = {
        thesisFile: {
          findMany: jest.fn()
            .mockResolvedValueOnce(dueFiles)
            .mockResolvedValueOnce(releasedFiles),
          updateMany: jest.fn().mockResolvedValue({ count: 2 }),
        },
      };

      jest.spyOn(prisma, '$transaction').mockImplementation(async (callback) => {
        return callback(mockTx);
      });

      const result = await releaseExpiredEmbargoes();

      expect(mockTx.thesisFile.findMany).toHaveBeenNthCalledWith(1, {
        where: {
          accessLevel: { in: ['EMBARGOED', 'RESTRICTED'] },
          embargoUntil: { lte: expect.any(Date), not: null },
        },
        select: { id: true },
      });

      expect(mockTx.thesisFile.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['file-1', 'file-2'] } },
        data: {
          accessLevel: 'PUBLIC',
          embargoUntil: null,
          embargoReason: null,
        },
      });

      expect(result.releasedCount).toBe(2);
      expect(result.releasedFiles).toHaveLength(2);
      expect(result.releasedFiles[0].id).toBe('file-1');
    });

    it('should return 0 released count and skip updateMany when no files are due for release', async () => {
      const mockTx = {
        thesisFile: {
          findMany: jest.fn().mockResolvedValueOnce([]),
          updateMany: jest.fn(),
        },
      };

      jest.spyOn(prisma, '$transaction').mockImplementation(async (callback) => {
        return callback(mockTx);
      });

      const result = await releaseExpiredEmbargoes();

      expect(result.releasedCount).toBe(0);
      expect(result.releasedFiles).toHaveLength(0);
      expect(mockTx.thesisFile.updateMany).not.toHaveBeenCalled();
    });

    it('should propagate database error if transaction fails during embargo release', async () => {
      const dbError = new Error('Database transaction deadlocked');
      jest.spyOn(prisma, '$transaction').mockRejectedValueOnce(dbError);

      await expect(releaseExpiredEmbargoes()).rejects.toThrow('Database transaction deadlocked');
    });

    it('should enforce where clause so future and null embargo dates are strictly excluded', async () => {
      let capturedWhere = null;
      const mockTx = {
        thesisFile: {
          findMany: jest.fn().mockImplementation(({ where }) => {
            capturedWhere = where;
            return [];
          }),
          updateMany: jest.fn(),
        },
      };

      jest.spyOn(prisma, '$transaction').mockImplementation(async (cb) => cb(mockTx));

      const beforeCall = new Date();
      await releaseExpiredEmbargoes();
      const afterCall = new Date();

      expect(capturedWhere).toBeDefined();
      expect(capturedWhere.accessLevel.in).toEqual(['EMBARGOED', 'RESTRICTED']);
      expect(capturedWhere.embargoUntil.not).toBeNull();
      expect(capturedWhere.embargoUntil.lte.getTime()).toBeGreaterThanOrEqual(beforeCall.getTime());
      expect(capturedWhere.embargoUntil.lte.getTime()).toBeLessThanOrEqual(afterCall.getTime());
    });
  });

  describe('releaseEmbargoForFile', () => {
    it('should release a single eligible embargoed file to PUBLIC', async () => {
      jest.spyOn(prisma.thesisFile, 'findUnique').mockResolvedValue({
        id: 'file-123',
        accessLevel: 'EMBARGOED',
      });

      jest.spyOn(prisma.thesisFile, 'update').mockResolvedValue({
        id: 'file-123',
        thesisId: 'thesis-456',
        fileType: 'FULL_TEXT',
        embargoUntil: null,
        embargoReason: null,
      });

      const result = await releaseEmbargoForFile('file-123');

      expect(result.released).toBe(true);
      expect(result.file.id).toBe('file-123');
      expect(prisma.thesisFile.update).toHaveBeenCalledWith({
        where: { id: 'file-123' },
        data: {
          accessLevel: 'PUBLIC',
          embargoUntil: null,
          embargoReason: null,
        },
        select: {
          id: true,
          thesisId: true,
          fileType: true,
          embargoUntil: true,
          embargoReason: true,
        },
      });
    });

    it('should return released=false if file is not found or not in eligible status', async () => {
      jest.spyOn(prisma.thesisFile, 'findUnique').mockResolvedValue({
        id: 'file-public',
        accessLevel: 'PUBLIC',
      });

      const result = await releaseEmbargoForFile('file-public');

      expect(result.released).toBe(false);
      expect(result.file).toBeNull();
    });

    it('should return released=false when fileId is null or undefined', async () => {
      const result = await releaseEmbargoForFile(null);
      expect(result.released).toBe(false);
      expect(result.file).toBeNull();
    });
  });

  describe('getEmbargoedFiles', () => {
    it('should fetch all files with EMBARGOED or RESTRICTED accessLevel', async () => {
      const mockList = [
        {
          id: 'file-1',
          accessLevel: 'EMBARGOED',
          embargoUntil: new Date('2025-01-01'),
          thesis: { id: 't-1', title: 'Skripsi 1' },
        },
      ];

      jest.spyOn(prisma.thesisFile, 'findMany').mockResolvedValue(mockList);

      const result = await getEmbargoedFiles();

      expect(prisma.thesisFile.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { accessLevel: { in: ['EMBARGOED', 'RESTRICTED'] } },
        })
      );
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('file-1');
    });
  });
});
