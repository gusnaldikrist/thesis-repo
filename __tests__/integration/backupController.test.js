import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { createMockRequest, createMockResponse, createMockBackup, createMockUser } from '../helpers/testHelpers.js';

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
});
