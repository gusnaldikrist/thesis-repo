import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';
import { createMockRequest, createMockResponse, createMockBackup, createMockUser } from '../helpers/testHelpers.js';
import { verifyToken, generateToken } from '../../src/middleware/csrfProtection.js';
import { handleUploadRestoreFromFile, backupFileFilter } from '../../src/controllers/backupController.js';
import prisma from '../../src/config/database.js';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

// Mock Prisma
const mockPrisma = {
  backupHistory: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    count: jest.fn(),
    delete: jest.fn(),
    aggregate: jest.fn()
  }
};

// Mock backup service
const mockBackupService = {
  createFullBackup: jest.fn(),
  createDatabaseOnlyBackup: jest.fn(),
  createFilesOnlyBackup: jest.fn(),
  validateBackup: jest.fn(),
  cleanupOldBackups: jest.fn(),
  getBackupStats: jest.fn()
};

describe('Backup Controller Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('listBackups', () => {
    it('should list all backups with pagination', async () => {
      const mockBackups = [
        createMockBackup({ id: '1' }),
        createMockBackup({ id: '2' }),
        createMockBackup({ id: '3' })
      ];

      mockPrisma.backupHistory.findMany.mockResolvedValue(mockBackups);
      mockPrisma.backupHistory.count.mockResolvedValue(3);

      const listBackups = async (req, res) => {
        const page = parseInt(req.query.page) || 1;
        const limit = 10;
        const skip = (page - 1) * limit;

        const backups = await mockPrisma.backupHistory.findMany({
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: { triggeredBy: true }
        });

        const totalItems = await mockPrisma.backupHistory.count();
        const totalPages = Math.ceil(totalItems / limit);

        res.render('admin/backups/index', {
          backups,
          currentPage: page,
          totalPages,
          totalItems
        });
      };

      const req = createMockRequest({ query: { page: '1' } });
      const res = createMockResponse();

      await listBackups(req, res);

      expect(mockPrisma.backupHistory.findMany).toHaveBeenCalled();
      expect(mockPrisma.backupHistory.count).toHaveBeenCalled();
      expect(res.render).toHaveBeenCalledWith(
        'admin/backups/index',
        expect.objectContaining({
          backups: mockBackups,
          currentPage: 1,
          totalPages: 1
        })
      );
    });

    it('should filter backups by status', async () => {
      const mockBackups = [createMockBackup({ status: 'COMPLETED' })];

      mockPrisma.backupHistory.findMany.mockResolvedValue(mockBackups);
      mockPrisma.backupHistory.count.mockResolvedValue(1);

      const listBackups = async (req, res) => {
        const filters = {};

        if (req.query.status) {
          filters.status = req.query.status;
        }

        const backups = await mockPrisma.backupHistory.findMany({
          where: filters,
          orderBy: { createdAt: 'desc' }
        });

        const totalItems = await mockPrisma.backupHistory.count({ where: filters });

        res.render('admin/backups/index', {
          backups,
          totalItems,
          filters: req.query
        });
      };

      const req = createMockRequest({ query: { status: 'COMPLETED' } });
      const res = createMockResponse();

      await listBackups(req, res);

      expect(mockPrisma.backupHistory.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: 'COMPLETED' }
        })
      );
    });

    it('should filter backups by type', async () => {
      const mockBackups = [createMockBackup({ backupType: 'FULL' })];

      mockPrisma.backupHistory.findMany.mockResolvedValue(mockBackups);
      mockPrisma.backupHistory.count.mockResolvedValue(1);

      const listBackups = async (req, res) => {
        const filters = {};

        if (req.query.type) {
          filters.backupType = req.query.type;
        }

        const backups = await mockPrisma.backupHistory.findMany({
          where: filters,
          orderBy: { createdAt: 'desc' }
        });

        res.render('admin/backups/index', { backups });
      };

      const req = createMockRequest({ query: { type: 'FULL' } });
      const res = createMockResponse();

      await listBackups(req, res);

      expect(mockPrisma.backupHistory.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { backupType: 'FULL' }
        })
      );
    });
  });

  describe('createBackup', () => {
    it('should create a full backup', async () => {
      const mockBackup = createMockBackup({ backupType: 'FULL' });
      mockBackupService.createFullBackup.mockResolvedValue(mockBackup);

      const createBackup = async (req, res) => {
        const { backupType, notes } = req.body;
        const userId = req.user.id;

        let backup;

        if (backupType === 'FULL') {
          backup = await mockBackupService.createFullBackup(userId, notes);
        } else if (backupType === 'DATABASE') {
          backup = await mockBackupService.createDatabaseOnlyBackup(userId, notes);
        } else if (backupType === 'FILES') {
          backup = await mockBackupService.createFilesOnlyBackup(userId, notes);
        }

        res.json({ success: true, backup });
      };

      const req = createMockRequest({
        body: { backupType: 'FULL', notes: 'Test backup' }
      });
      const res = createMockResponse();

      await createBackup(req, res);

      expect(mockBackupService.createFullBackup).toHaveBeenCalledWith(
        req.user.id,
        'Test backup'
      );
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        backup: mockBackup
      });
    });

    it('should create a database-only backup', async () => {
      const mockBackup = createMockBackup({ backupType: 'DATABASE' });
      mockBackupService.createDatabaseOnlyBackup.mockResolvedValue(mockBackup);

      const createBackup = async (req, res) => {
        const { backupType, notes } = req.body;
        const userId = req.user.id;

        let backup;

        if (backupType === 'DATABASE') {
          backup = await mockBackupService.createDatabaseOnlyBackup(userId, notes);
        }

        res.json({ success: true, backup });
      };

      const req = createMockRequest({
        body: { backupType: 'DATABASE', notes: 'DB backup' }
      });
      const res = createMockResponse();

      await createBackup(req, res);

      expect(mockBackupService.createDatabaseOnlyBackup).toHaveBeenCalledWith(
        req.user.id,
        'DB backup'
      );
    });

    it('should handle backup creation errors', async () => {
      mockBackupService.createFullBackup.mockRejectedValue(new Error('Backup failed'));

      const createBackup = async (req, res) => {
        try {
          const { backupType, notes } = req.body;
          const userId = req.user.id;

          await mockBackupService.createFullBackup(userId, notes);

          res.json({ success: true });
        } catch (error) {
          res.status(500).json({
            success: false,
            message: error.message
          });
        }
      };

      const req = createMockRequest({
        body: { backupType: 'FULL' }
      });
      const res = createMockResponse();

      await createBackup(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Backup failed'
      });
    });

    it('should require authentication', async () => {
      const createBackup = async (req, res) => {
        if (!req.user) {
          return res.status(401).json({ message: 'Unauthorized' });
        }

        const backup = await mockBackupService.createFullBackup(req.user.id);
        res.json({ success: true, backup });
      };

      const req = createMockRequest({ user: null });
      const res = createMockResponse();

      await createBackup(req, res);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(mockBackupService.createFullBackup).not.toHaveBeenCalled();
    });

    it('should require SUPER_ADMIN role', async () => {
      const createBackup = async (req, res) => {
        if (!req.user || req.user.role !== 'SUPER_ADMIN') {
          return res.status(403).json({ message: 'Forbidden: SUPER_ADMIN access required' });
        }

        const backup = await mockBackupService.createFullBackup(req.user.id);
        res.json({ success: true, backup });
      };

      const req = createMockRequest({
        user: createMockUser({ role: 'ADMIN' })
      });
      const res = createMockResponse();

      await createBackup(req, res);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(mockBackupService.createFullBackup).not.toHaveBeenCalled();
    });
  });

  describe('showBackupDetails', () => {
    it('should show backup details', async () => {
      const mockBackup = createMockBackup();
      mockPrisma.backupHistory.findUnique.mockResolvedValue(mockBackup);

      const showBackupDetails = async (req, res) => {
        const backup = await mockPrisma.backupHistory.findUnique({
          where: { id: req.params.id },
          include: { triggeredBy: true }
        });

        if (!backup) {
          return res.status(404).render('errors/404');
        }

        res.render('admin/backups/show', { backup });
      };

      const req = createMockRequest({ params: { id: mockBackup.id } });
      const res = createMockResponse();

      await showBackupDetails(req, res);

      expect(mockPrisma.backupHistory.findUnique).toHaveBeenCalledWith({
        where: { id: mockBackup.id },
        include: { triggeredBy: true }
      });
      expect(res.render).toHaveBeenCalledWith('admin/backups/show', { backup: mockBackup });
    });

    it('should return 404 for non-existent backup', async () => {
      mockPrisma.backupHistory.findUnique.mockResolvedValue(null);

      const showBackupDetails = async (req, res) => {
        const backup = await mockPrisma.backupHistory.findUnique({
          where: { id: req.params.id }
        });

        if (!backup) {
          return res.status(404).render('errors/404');
        }

        res.render('admin/backups/show', { backup });
      };

      const req = createMockRequest({ params: { id: 'nonexistent' } });
      const res = createMockResponse();

      await showBackupDetails(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('deleteBackup', () => {
    it('should delete a backup', async () => {
      const mockBackup = createMockBackup();
      mockPrisma.backupHistory.findUnique.mockResolvedValue(mockBackup);
      mockPrisma.backupHistory.delete.mockResolvedValue(mockBackup);

      const deleteBackup = async (req, res) => {
        const backup = await mockPrisma.backupHistory.findUnique({
          where: { id: req.params.id }
        });

        if (!backup) {
          return res.status(404).json({ message: 'Backup not found' });
        }

        await mockPrisma.backupHistory.delete({
          where: { id: req.params.id }
        });

        res.json({ success: true, message: 'Backup deleted successfully' });
      };

      const req = createMockRequest({ params: { id: mockBackup.id } });
      const res = createMockResponse();

      await deleteBackup(req, res);

      expect(mockPrisma.backupHistory.delete).toHaveBeenCalledWith({
        where: { id: mockBackup.id }
      });
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'Backup deleted successfully'
      });
    });

    it('should not delete backup that is in progress', async () => {
      const mockBackup = createMockBackup({ status: 'IN_PROGRESS' });
      mockPrisma.backupHistory.findUnique.mockResolvedValue(mockBackup);

      const deleteBackup = async (req, res) => {
        const backup = await mockPrisma.backupHistory.findUnique({
          where: { id: req.params.id }
        });

        if (backup.status === 'IN_PROGRESS') {
          return res.status(400).json({
            message: 'Cannot delete backup that is in progress'
          });
        }

        await mockPrisma.backupHistory.delete({
          where: { id: req.params.id }
        });

        res.json({ success: true });
      };

      const req = createMockRequest({ params: { id: mockBackup.id } });
      const res = createMockResponse();

      await deleteBackup(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(mockPrisma.backupHistory.delete).not.toHaveBeenCalled();
    });
  });

  describe('validateBackup', () => {
    it('should validate a backup', async () => {
      const mockBackup = createMockBackup();
      mockPrisma.backupHistory.findUnique.mockResolvedValue(mockBackup);
      mockBackupService.validateBackup.mockResolvedValue({ valid: true });

      const validateBackup = async (req, res) => {
        const backup = await mockPrisma.backupHistory.findUnique({
          where: { id: req.params.id }
        });

        if (!backup) {
          return res.status(404).json({ message: 'Backup not found' });
        }

        const validation = await mockBackupService.validateBackup(backup.filePath);

        res.json(validation);
      };

      const req = createMockRequest({ params: { id: mockBackup.id } });
      const res = createMockResponse();

      await validateBackup(req, res);

      expect(mockBackupService.validateBackup).toHaveBeenCalledWith(mockBackup.filePath);
      expect(res.json).toHaveBeenCalledWith({ valid: true });
    });
  });

  describe('getBackupStats', () => {
    it('should return backup statistics', async () => {
      const mockStats = {
        total: 10,
        completed: 8,
        failed: 1,
        inProgress: 1,
        totalSize: BigInt(1024 * 1024 * 1024), // 1GB
        lastBackup: new Date()
      };

      mockBackupService.getBackupStats.mockResolvedValue(mockStats);

      const getBackupStats = async (req, res) => {
        const stats = await mockBackupService.getBackupStats();
        res.json(stats);
      };

      const req = createMockRequest();
      const res = createMockResponse();

      await getBackupStats(req, res);

      expect(mockBackupService.getBackupStats).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(mockStats);
    });
  });

  describe('cleanupOldBackups', () => {
    it('should cleanup old backups', async () => {
      mockBackupService.cleanupOldBackups.mockResolvedValue({ deleted: 5 });

      const cleanupBackups = async (req, res) => {
        const result = await mockBackupService.cleanupOldBackups();
        res.json({
          success: true,
          message: `Deleted ${result.deleted} old backups`
        });
      };

      const req = createMockRequest();
      const res = createMockResponse();

      await cleanupBackups(req, res);

      expect(mockBackupService.cleanupOldBackups).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'Deleted 5 old backups'
      });
    });
  });

  describe('Restore from File & CSRF Protection (handleUploadRestoreFromFile)', () => {
    let validCsrfToken;
    let mockSession;

    beforeEach(() => {
      mockSession = {};
      const genReq = createMockRequest({ session: mockSession });
      const genRes = createMockResponse();
      generateToken(genReq, genRes, () => {});
      validCsrfToken = genRes.locals.csrfToken;
    });

    describe('CSRF Protection Verification', () => {
      it('should reject POST request without CSRF token with HTTP 403', () => {
        const req = createMockRequest({
          method: 'POST',
          url: '/admin/backups/restore-from-file',
          session: mockSession,
          headers: {}
        });
        const res = createMockResponse();
        const next = jest.fn();

        verifyToken(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith({
          success: false,
          message: 'CSRF token missing'
        });
        expect(next).not.toHaveBeenCalled();
      });

      it('should reject POST request with invalid CSRF token with HTTP 403', () => {
        const req = createMockRequest({
          method: 'POST',
          url: '/admin/backups/restore-from-file',
          session: mockSession,
          headers: {
            'x-csrf-token': 'invalid-token-value'
          }
        });
        const res = createMockResponse();
        const next = jest.fn();

        verifyToken(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith({
          success: false,
          message: 'CSRF token validation failed'
        });
        expect(next).not.toHaveBeenCalled();
      });

      it('should allow POST request with valid X-CSRF-Token header', () => {
        const req = createMockRequest({
          method: 'POST',
          url: '/admin/backups/restore-from-file',
          session: mockSession,
          headers: {
            'x-csrf-token': validCsrfToken
          }
        });
        const res = createMockResponse();
        const next = jest.fn();

        verifyToken(req, res, next);

        expect(next).toHaveBeenCalled();
        expect(res.status).not.toHaveBeenCalled();
      });

      it('should allow POST request with fallback csrf-token header', () => {
        const req = createMockRequest({
          method: 'POST',
          url: '/admin/backups/restore-from-file',
          session: mockSession,
          headers: {
            'csrf-token': validCsrfToken
          }
        });
        const res = createMockResponse();
        const next = jest.fn();

        verifyToken(req, res, next);

        expect(next).toHaveBeenCalled();
        expect(res.status).not.toHaveBeenCalled();
      });

      it('should reject rollback POST request without CSRF token with HTTP 403', () => {
        const req = createMockRequest({
          method: 'POST',
          url: '/admin/restores/restore-123/rollback',
          session: mockSession,
          headers: {}
        });
        const res = createMockResponse();
        const next = jest.fn();

        verifyToken(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith({
          success: false,
          message: 'CSRF token missing'
        });
        expect(next).not.toHaveBeenCalled();
      });

      it('should allow rollback POST request with valid X-CSRF-Token header', () => {
        const req = createMockRequest({
          method: 'POST',
          url: '/admin/restores/restore-123/rollback',
          session: mockSession,
          headers: {
            'x-csrf-token': validCsrfToken
          }
        });
        const res = createMockResponse();
        const next = jest.fn();

        verifyToken(req, res, next);

        expect(next).toHaveBeenCalled();
        expect(res.status).not.toHaveBeenCalled();
      });
    });

    describe('Controller Content Negotiation & File Handling', () => {
      let tempFilePath;

      beforeEach(async () => {
        tempFilePath = path.join(os.tmpdir(), `test-restore-${Date.now()}-${Math.random().toString(36).substring(2)}.tar.gz`);
        await fs.writeFile(tempFilePath, 'dummy archive content for testing');
      });

      afterEach(async () => {
        try {
          await fs.unlink(tempFilePath);
        } catch {
          // ignore
        }
      });

      it('should return HTTP 400 JSON when AJAX request is missing file', async () => {
        const req = createMockRequest({
          method: 'POST',
          xhr: true,
          headers: { 'x-requested-with': 'XMLHttpRequest' },
          file: null
        });
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();
        const next = jest.fn();

        await handleUploadRestoreFromFile(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith(
          expect.objectContaining({
            success: false,
            message: 'Please select a backup file to upload.'
          })
        );
      });

      it('should return JSON with backupId and redirectUrl for AJAX upload with valid file', async () => {
        const mockCreatedBackup = createMockBackup({ id: 'backup-test-123' });
        jest.spyOn(prisma.backupHistory, 'create').mockResolvedValue(mockCreatedBackup);

        const req = createMockRequest({
          method: 'POST',
          xhr: true,
          headers: { 'x-requested-with': 'XMLHttpRequest' },
          file: {
            path: tempFilePath,
            originalname: 'backup-suaka.tar.gz',
            size: 100
          }
        });
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();
        const next = jest.fn();

        await handleUploadRestoreFromFile(req, res, next);

        expect(prisma.backupHistory.create).toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith({
          success: true,
          backupId: 'backup-test-123',
          redirectUrl: '/admin/backups/backup-test-123/restore'
        });
      });

      it('should redirect for non-AJAX upload with valid file', async () => {
        const mockCreatedBackup = createMockBackup({ id: 'backup-test-456' });
        jest.spyOn(prisma.backupHistory, 'create').mockResolvedValue(mockCreatedBackup);

        const req = createMockRequest({
          method: 'POST',
          xhr: false,
          headers: {},
          file: {
            path: tempFilePath,
            originalname: 'backup-suaka.tar.gz',
            size: 100
          }
        });
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();
        const next = jest.fn();

        await handleUploadRestoreFromFile(req, res, next);

        expect(prisma.backupHistory.create).toHaveBeenCalled();
        expect(res.redirect).toHaveBeenCalledWith('/admin/backups/backup-test-456/restore');
      });

      it('should safely unlink temporary file if database registration fails', async () => {
        jest.spyOn(prisma.backupHistory, 'create').mockRejectedValue(new Error('DB connection failed'));

        const req = createMockRequest({
          method: 'POST',
          xhr: true,
          headers: { 'x-requested-with': 'XMLHttpRequest' },
          file: {
            path: tempFilePath,
            originalname: 'corrupt-backup.tar.gz',
            size: 50
          }
        });
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();
        const next = jest.fn();

        await handleUploadRestoreFromFile(req, res, next);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith(
          expect.objectContaining({
            success: false,
            message: 'DB connection failed'
          })
        );

        // Verify the file was cleaned up / unlinked from disk
        let fileStillExists = true;
        try {
          await fs.access(tempFilePath);
        } catch {
          fileStillExists = false;
        }
        expect(fileStillExists).toBe(false);
      });

      it('should reject empty 0-byte file with HTTP 400 and safely unlink it', async () => {
        const emptyFilePath = path.join(os.tmpdir(), `test-empty-${Date.now()}.tar.gz`);
        await fs.writeFile(emptyFilePath, '');

        const req = createMockRequest({
          method: 'POST',
          xhr: true,
          headers: { 'x-requested-with': 'XMLHttpRequest' },
          file: {
            path: emptyFilePath,
            originalname: 'empty-backup.tar.gz',
            size: 0
          }
        });
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();
        const next = jest.fn();

        await handleUploadRestoreFromFile(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({
          success: false,
          message: 'The uploaded backup file is empty.'
        });

        let fileStillExists = true;
        try {
          await fs.access(emptyFilePath);
        } catch {
          fileStillExists = false;
        }
        expect(fileStillExists).toBe(false);
      });

      it('should recognize case-insensitive xmlhttprequest in x-requested-with header', async () => {
        const mockCreatedBackup = createMockBackup({ id: 'backup-test-lower-xhr' });
        jest.spyOn(prisma.backupHistory, 'create').mockResolvedValue(mockCreatedBackup);

        const req = createMockRequest({
          method: 'POST',
          xhr: false,
          headers: { 'x-requested-with': 'xmlhttprequest' },
          file: {
            path: tempFilePath,
            originalname: 'backup-suaka.tar.gz',
            size: 100
          }
        });
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();
        const next = jest.fn();

        await handleUploadRestoreFromFile(req, res, next);

        expect(res.json).toHaveBeenCalledWith(
          expect.objectContaining({
            success: true,
            backupId: 'backup-test-lower-xhr'
          })
        );
      });

      it('should return JSON when Accept header specifies application/json without x-requested-with', async () => {
        const mockCreatedBackup = createMockBackup({ id: 'backup-test-accept-json' });
        jest.spyOn(prisma.backupHistory, 'create').mockResolvedValue(mockCreatedBackup);

        const req = createMockRequest({
          method: 'POST',
          xhr: false,
          headers: { accept: 'application/json, text/plain, */*' },
          file: {
            path: tempFilePath,
            originalname: 'backup-suaka.tar.gz',
            size: 100
          }
        });
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();
        const next = jest.fn();

        await handleUploadRestoreFromFile(req, res, next);

        expect(res.json).toHaveBeenCalledWith(
          expect.objectContaining({
            success: true,
            backupId: 'backup-test-accept-json'
          })
        );
      });

      it('should set status 400 and render layout when non-AJAX upload is missing file', async () => {
        const req = createMockRequest({
          method: 'POST',
          xhr: false,
          headers: {},
          file: null
        });
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();
        const next = jest.fn();

        await handleUploadRestoreFromFile(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.renderWithLayout).toHaveBeenCalledWith(
          'admin/backups/restore-from-file',
          expect.objectContaining({
            error: 'Please select a backup file to upload.'
          }),
          'layouts/admin'
        );
      });

      it('should set status 400, unlink file, and render layout when non-AJAX upload is 0 bytes', async () => {
        const emptyFilePath = path.join(os.tmpdir(), `test-empty-nonajax-${Date.now()}.tar.gz`);
        await fs.writeFile(emptyFilePath, '');

        const req = createMockRequest({
          method: 'POST',
          xhr: false,
          headers: {},
          file: {
            path: emptyFilePath,
            originalname: 'empty.tar.gz',
            size: 0
          }
        });
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();
        const next = jest.fn();

        await handleUploadRestoreFromFile(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.renderWithLayout).toHaveBeenCalledWith(
          'admin/backups/restore-from-file',
          expect.objectContaining({
            error: 'The uploaded backup file is empty.'
          }),
          'layouts/admin'
        );

        let exists = true;
        try {
          await fs.access(emptyFilePath);
        } catch {
          exists = false;
        }
        expect(exists).toBe(false);
      });

      it('should set status 500, unlink file, and render layout when database fails in non-AJAX upload', async () => {
        jest.spyOn(prisma.backupHistory, 'create').mockRejectedValue(new Error('DB non-AJAX error'));

        const req = createMockRequest({
          method: 'POST',
          xhr: false,
          headers: {},
          file: {
            path: tempFilePath,
            originalname: 'corrupt-nonajax.tar.gz',
            size: 200
          }
        });
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();
        const next = jest.fn();

        await handleUploadRestoreFromFile(req, res, next);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.renderWithLayout).toHaveBeenCalledWith(
          'admin/backups/restore-from-file',
          expect.objectContaining({
            error: 'DB non-AJAX error'
          }),
          'layouts/admin'
        );

        let exists = true;
        try {
          await fs.access(tempFilePath);
        } catch {
          exists = false;
        }
        expect(exists).toBe(false);
      });

      it('should infer DATABASE_ONLY backup type and isEncrypted flag from filename', async () => {
        let capturedData;
        jest.spyOn(prisma.backupHistory, 'create').mockImplementation(async (args) => {
          capturedData = args.data;
          return createMockBackup({ id: 'backup-inferred', ...args.data });
        });

        const encDumpPath = path.join(os.tmpdir(), `test-db-${Date.now()}.dump.enc`);
        await fs.writeFile(encDumpPath, 'encrypted dump content');

        const req = createMockRequest({
          method: 'POST',
          xhr: true,
          headers: { 'x-requested-with': 'XMLHttpRequest' },
          file: {
            path: encDumpPath,
            originalname: 'production-database.dump.enc',
            size: 500
          }
        });
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();
        const next = jest.fn();

        await handleUploadRestoreFromFile(req, res, next);

        expect(capturedData.backupType).toBe('DATABASE_ONLY');
        expect(capturedData.isEncrypted).toBe(true);
        expect(res.json).toHaveBeenCalledWith(
          expect.objectContaining({
            success: true,
            backupId: 'backup-inferred'
          })
        );

        try {
          await fs.unlink(encDumpPath);
        } catch {
          // ignore
        }
      });

      it('should infer FILES_ONLY backup type and isEncrypted flag from filename', async () => {
        let capturedData;
        jest.spyOn(prisma.backupHistory, 'create').mockImplementation(async (args) => {
          capturedData = args.data;
          return createMockBackup({ id: 'backup-files-inferred', ...args.data });
        });

        const encFilesPath = path.join(os.tmpdir(), `test-files-${Date.now()}.tar.gz.enc`);
        await fs.writeFile(encFilesPath, 'encrypted files content');

        const req = createMockRequest({
          method: 'POST',
          xhr: true,
          headers: { 'x-requested-with': 'XMLHttpRequest' },
          file: {
            path: encFilesPath,
            originalname: 'backup-files-only-2026-09-21.tar.gz.enc',
            size: 800
          }
        });
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();
        const next = jest.fn();

        await handleUploadRestoreFromFile(req, res, next);

        expect(capturedData.backupType).toBe('FILES_ONLY');
        expect(capturedData.isEncrypted).toBe(true);
        expect(res.json).toHaveBeenCalledWith(
          expect.objectContaining({
            success: true,
            backupId: 'backup-files-inferred'
          })
        );

        try {
          await fs.unlink(encFilesPath);
        } catch {
          // ignore
        }
      });

      it('should infer FULL backup type when filename contains full even if database or files keyword is present', async () => {
        let capturedData;
        jest.spyOn(prisma.backupHistory, 'create').mockImplementation(async (args) => {
          capturedData = args.data;
          return createMockBackup({ id: 'backup-full-inferred', ...args.data });
        });

        const fullPath = path.join(os.tmpdir(), `test-full-${Date.now()}.tar.gz`);
        await fs.writeFile(fullPath, 'full backup content');

        const req = createMockRequest({
          method: 'POST',
          xhr: true,
          headers: { 'x-requested-with': 'XMLHttpRequest' },
          file: {
            path: fullPath,
            originalname: 'backup-full-database-and-files.tar.gz',
            size: 1500
          }
        });
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();
        const next = jest.fn();

        await handleUploadRestoreFromFile(req, res, next);

        expect(capturedData.backupType).toBe('FULL');
        expect(capturedData.isEncrypted).toBe(false);

        try {
          await fs.unlink(fullPath);
        } catch {
          // ignore
        }
      });
    });

    describe('Multer File Filter (backupFileFilter)', () => {
      it('should reject unsupported file extensions (.exe, .zip, .pdf) with UNSUPPORTED_TYPE code and status 400', (done) => {
        const file = { originalname: 'malicious.exe', mimetype: 'application/octet-stream' };
        backupFileFilter({}, file, (err, accepted) => {
          expect(err).toBeInstanceOf(Error);
          expect(err.code).toBe('UNSUPPORTED_TYPE');
          expect(err.status).toBe(400);
          expect(accepted).toBeFalsy();
          done();
        });
      });

      it('should accept valid archive extensions (.tar.gz, .tgz, .dump, .sql, .enc)', (done) => {
        const validFiles = [
          { originalname: 'backup.tar.gz', mimetype: 'application/gzip' },
          { originalname: 'archive.tgz', mimetype: 'application/x-tar' },
          { originalname: 'database.dump', mimetype: 'application/octet-stream' },
          { originalname: 'db.sql', mimetype: 'text/plain' },
          { originalname: 'secure.dump.enc', mimetype: 'application/octet-stream' },
        ];

        let count = 0;
        validFiles.forEach((f) => {
          backupFileFilter({}, f, (err, accepted) => {
            expect(err).toBeNull();
            expect(accepted).toBe(true);
            count++;
            if (count === validFiles.length) done();
          });
        });
      });

      it('should return false when file is undefined or null', (done) => {
        backupFileFilter({}, null, (err, accepted) => {
          expect(err).toBeNull();
          expect(accepted).toBe(false);
          done();
        });
      });
    });

    describe('Template Security & Windows Path Escaping Guard', () => {
      it('should verify views/admin/restores/show.ejs safely encodes Windows paths with JSON.stringify', async () => {
        const templatePath = path.resolve('views/admin/restores/show.ejs');
        const content = await fs.readFile(templatePath, 'utf8');

        // Must NOT contain bare unescaped string injection for paths in JS literals
        expect(content).not.toMatch(/'<%= restore\.dbRestorePointPath/);
        expect(content).not.toMatch(/'<%= restore\.filesBackupPath/);

        // Must contain safe JSON.stringify interpolation
        expect(content).toMatch(/<%-\s*JSON\.stringify\(restore\.dbRestorePointPath/);
        expect(content).toMatch(/<%-\s*JSON\.stringify\(restore\.filesBackupPath/);
        expect(content).toMatch(/<%-\s*JSON\.stringify\(restore\.id/);
      });

      it('should verify views/admin/restores/show.ejs does not contain literal \\\\n in confirm or alert strings', async () => {
        const templatePath = path.resolve('views/admin/restores/show.ejs');
        const content = await fs.readFile(templatePath, 'utf8');

        // Inside <script>, confirm/alert strings must not contain '\\n' which displays literal '\n' characters in browser prompts
        expect(content).not.toMatch(/confirm\([^)]*\\\\n/);
        expect(content).not.toMatch(/alert\([^)]*\\\\n/);
      });

      it('should verify views/admin/restores/show.ejs uses restoreId with JSON.stringify and encodeURIComponent', async () => {
        const templatePath = path.resolve('views/admin/restores/show.ejs');
        const content = await fs.readFile(templatePath, 'utf8');

        expect(content).toMatch(/encodeURIComponent\(restoreId\)/);
      });

      it('should verify views/admin/backups/restore-from-file.ejs validates relative redirectUrl', async () => {
        const templatePath = path.resolve('views/admin/backups/restore-from-file.ejs');
        const content = await fs.readFile(templatePath, 'utf8');

        expect(content).toMatch(/redirectUrl\.startsWith\('\/'\)/);
      });
    });
  });
});
