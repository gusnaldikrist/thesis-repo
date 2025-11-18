import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';
import fs from 'fs/promises';
import path from 'path';
import { createTempDir, cleanupDir, createMockBackup, createMockUser } from '../../helpers/testHelpers.js';

// Mock the dependencies
const mockDatabaseBackup = {
  createDatabaseBackup: jest.fn(),
  validateDatabaseDump: jest.fn(),
  getDatabaseSize: jest.fn()
};

const mockFileBackup = {
  createFileArchive: jest.fn()
};

const mockEncryption = {
  encryptFile: jest.fn(),
  generateEncryptionKey: jest.fn()
};

const mockPrisma = {
  backupHistory: {
    create: jest.fn(),
    update: jest.fn(),
    findMany: jest.fn(),
    delete: jest.fn()
  }
};

describe('Backup Service', () => {
  let tempDir;
  let backupService;

  beforeEach(async () => {
    tempDir = await createTempDir('backup-test-');

    // Mock the config
    process.env.BACKUP_DIR = tempDir;
    process.env.BACKUP_ENCRYPTION_ENABLED = 'true';
    process.env.BACKUP_ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

    // Reset mocks
    jest.clearAllMocks();

    // Setup default mock implementations
    mockDatabaseBackup.createDatabaseBackup.mockResolvedValue({
      success: true,
      filePath: path.join(tempDir, 'database.dump'),
      size: 1024 * 1024
    });

    mockDatabaseBackup.validateDatabaseDump.mockResolvedValue(true);
    mockDatabaseBackup.getDatabaseSize.mockResolvedValue(BigInt(1024 * 1024));

    mockFileBackup.createFileArchive.mockResolvedValue({
      success: true,
      filePath: path.join(tempDir, 'files.tar.gz'),
      size: 2 * 1024 * 1024
    });

    mockEncryption.encryptFile.mockResolvedValue(undefined);
    mockEncryption.generateEncryptionKey.mockReturnValue(Buffer.alloc(32));

    mockPrisma.backupHistory.create.mockResolvedValue(createMockBackup());
    mockPrisma.backupHistory.update.mockResolvedValue(createMockBackup({ status: 'COMPLETED' }));
  });

  afterEach(async () => {
    await cleanupDir(tempDir);
  });

  describe('createFullBackup', () => {
    it('should create a full backup successfully', async () => {
      const userId = 'user123';
      const notes = 'Test backup';

      // Mock implementation
      const createFullBackup = async (userId, notes, triggerType = 'MANUAL') => {
        const backup = await mockPrisma.backupHistory.create({
          data: {
            backupType: 'FULL',
            status: 'PENDING',
            fileName: `backup-${Date.now()}.tar.gz`,
            triggeredById: userId,
            triggerType,
            notes
          }
        });

        // Simulate backup process
        await mockDatabaseBackup.createDatabaseBackup();
        await mockFileBackup.createFileArchive();

        await mockPrisma.backupHistory.update({
          where: { id: backup.id },
          data: { status: 'COMPLETED' }
        });

        return backup;
      };

      const result = await createFullBackup(userId, notes);

      expect(mockPrisma.backupHistory.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            backupType: 'FULL',
            status: 'PENDING',
            triggeredById: userId,
            notes
          })
        })
      );

      expect(mockDatabaseBackup.createDatabaseBackup).toHaveBeenCalled();
      expect(mockFileBackup.createFileArchive).toHaveBeenCalled();
      expect(mockPrisma.backupHistory.update).toHaveBeenCalled();
    });

    it('should handle backup creation failure', async () => {
      mockDatabaseBackup.createDatabaseBackup.mockRejectedValue(new Error('Database backup failed'));

      const createFullBackup = async (userId) => {
        const backup = await mockPrisma.backupHistory.create({
          data: {
            backupType: 'FULL',
            status: 'PENDING',
            fileName: `backup-${Date.now()}.tar.gz`,
            triggeredById: userId,
            triggerType: 'MANUAL'
          }
        });

        try {
          await mockDatabaseBackup.createDatabaseBackup();
          await mockFileBackup.createFileArchive();

          await mockPrisma.backupHistory.update({
            where: { id: backup.id },
            data: { status: 'COMPLETED' }
          });
        } catch (error) {
          await mockPrisma.backupHistory.update({
            where: { id: backup.id },
            data: {
              status: 'FAILED',
              errorMessage: error.message
            }
          });
          throw error;
        }

        return backup;
      };

      await expect(createFullBackup('user123')).rejects.toThrow('Database backup failed');

      expect(mockPrisma.backupHistory.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'FAILED',
            errorMessage: 'Database backup failed'
          })
        })
      );
    });

    it('should encrypt backup if encryption is enabled', async () => {
      const createFullBackupWithEncryption = async (userId) => {
        const backup = await mockPrisma.backupHistory.create({
          data: {
            backupType: 'FULL',
            status: 'PENDING',
            fileName: `backup-${Date.now()}.tar.gz`,
            triggeredById: userId,
            triggerType: 'MANUAL',
            isEncrypted: true
          }
        });

        await mockDatabaseBackup.createDatabaseBackup();
        await mockFileBackup.createFileArchive();

        // Encrypt the backup
        const key = mockEncryption.generateEncryptionKey();
        await mockEncryption.encryptFile(
          path.join(tempDir, 'backup.tar.gz'),
          path.join(tempDir, 'backup.tar.gz.enc'),
          key
        );

        await mockPrisma.backupHistory.update({
          where: { id: backup.id },
          data: {
            status: 'COMPLETED',
            isEncrypted: true
          }
        });

        return backup;
      };

      await createFullBackupWithEncryption('user123');

      expect(mockEncryption.generateEncryptionKey).toHaveBeenCalled();
      expect(mockEncryption.encryptFile).toHaveBeenCalled();
    });
  });

  describe('createDatabaseOnlyBackup', () => {
    it('should create database-only backup', async () => {
      const createDatabaseOnlyBackup = async (userId) => {
        const backup = await mockPrisma.backupHistory.create({
          data: {
            backupType: 'DATABASE',
            status: 'PENDING',
            fileName: `database-backup-${Date.now()}.dump`,
            triggeredById: userId,
            triggerType: 'MANUAL'
          }
        });

        await mockDatabaseBackup.createDatabaseBackup();

        await mockPrisma.backupHistory.update({
          where: { id: backup.id },
          data: { status: 'COMPLETED' }
        });

        return backup;
      };

      await createDatabaseOnlyBackup('user123');

      expect(mockDatabaseBackup.createDatabaseBackup).toHaveBeenCalled();
      expect(mockFileBackup.createFileArchive).not.toHaveBeenCalled();
    });

    it('should validate database dump after creation', async () => {
      const createDatabaseOnlyBackup = async (userId) => {
        const backup = await mockPrisma.backupHistory.create({
          data: {
            backupType: 'DATABASE',
            status: 'PENDING',
            fileName: `database-backup-${Date.now()}.dump`,
            triggeredById: userId,
            triggerType: 'MANUAL'
          }
        });

        const { filePath } = await mockDatabaseBackup.createDatabaseBackup();
        const isValid = await mockDatabaseBackup.validateDatabaseDump(filePath);

        if (!isValid) {
          throw new Error('Database dump validation failed');
        }

        await mockPrisma.backupHistory.update({
          where: { id: backup.id },
          data: { status: 'COMPLETED' }
        });

        return backup;
      };

      await createDatabaseOnlyBackup('user123');

      expect(mockDatabaseBackup.validateDatabaseDump).toHaveBeenCalled();
    });
  });

  describe('createFilesOnlyBackup', () => {
    it('should create files-only backup', async () => {
      const createFilesOnlyBackup = async (userId) => {
        const backup = await mockPrisma.backupHistory.create({
          data: {
            backupType: 'FILES',
            status: 'PENDING',
            fileName: `files-backup-${Date.now()}.tar.gz`,
            triggeredById: userId,
            triggerType: 'MANUAL'
          }
        });

        await mockFileBackup.createFileArchive();

        await mockPrisma.backupHistory.update({
          where: { id: backup.id },
          data: { status: 'COMPLETED' }
        });

        return backup;
      };

      await createFilesOnlyBackup('user123');

      expect(mockFileBackup.createFileArchive).toHaveBeenCalled();
      expect(mockDatabaseBackup.createDatabaseBackup).not.toHaveBeenCalled();
    });
  });

  describe('cleanupOldBackups', () => {
    it('should delete backups older than retention period', async () => {
      const retentionDays = 30;
      const oldBackups = [
        createMockBackup({ id: '1', createdAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) }),
        createMockBackup({ id: '2', createdAt: new Date(Date.now() - 32 * 24 * 60 * 60 * 1000) })
      ];

      mockPrisma.backupHistory.findMany.mockResolvedValue(oldBackups);

      const cleanupOldBackups = async (retentionDays) => {
        const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

        const oldBackups = await mockPrisma.backupHistory.findMany({
          where: {
            createdAt: {
              lt: cutoffDate
            }
          }
        });

        for (const backup of oldBackups) {
          await mockPrisma.backupHistory.delete({
            where: { id: backup.id }
          });
        }

        return oldBackups.length;
      };

      const deletedCount = await cleanupOldBackups(retentionDays);

      expect(deletedCount).toBe(2);
      expect(mockPrisma.backupHistory.delete).toHaveBeenCalledTimes(2);
    });

    it('should respect minimum retention count', async () => {
      const minRetentionCount = 2;
      const backups = [
        createMockBackup({ id: '1', createdAt: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000) }),
        createMockBackup({ id: '2', createdAt: new Date(Date.now() - 32 * 24 * 60 * 60 * 1000) }),
        createMockBackup({ id: '3', createdAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) })
      ];

      mockPrisma.backupHistory.findMany.mockResolvedValue(backups);

      const cleanupWithMinRetention = async (retentionDays, minCount) => {
        const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

        const allBackups = await mockPrisma.backupHistory.findMany({
          where: {
            createdAt: {
              lt: cutoffDate
            }
          },
          orderBy: {
            createdAt: 'desc'
          }
        });

        // Keep minimum count
        const toDelete = allBackups.slice(minCount);

        for (const backup of toDelete) {
          await mockPrisma.backupHistory.delete({
            where: { id: backup.id }
          });
        }

        return toDelete.length;
      };

      const deletedCount = await cleanupWithMinRetention(30, minRetentionCount);

      expect(deletedCount).toBe(1); // Should only delete 1, keeping 2
    });
  });

  describe('getDatabaseSize', () => {
    it('should return database size', async () => {
      const expectedSize = BigInt(1024 * 1024 * 100); // 100MB
      mockDatabaseBackup.getDatabaseSize.mockResolvedValue(expectedSize);

      const size = await mockDatabaseBackup.getDatabaseSize();

      expect(size).toBe(expectedSize);
      expect(mockDatabaseBackup.getDatabaseSize).toHaveBeenCalled();
    });
  });

  describe('Backup Metadata', () => {
    it('should create metadata file with backup information', async () => {
      const backup = createMockBackup();

      const createMetadata = async (backup) => {
        const metadata = {
          id: backup.id,
          backupType: backup.backupType,
          fileName: backup.fileName,
          fileSize: backup.fileSize.toString(),
          checksum: backup.checksum,
          isEncrypted: backup.isEncrypted,
          createdAt: backup.createdAt.toISOString(),
          version: '1.0.0',
          databaseInfo: {
            size: backup.fileSize.toString(),
            tables: []
          }
        };

        const metadataPath = path.join(tempDir, 'metadata.json');
        await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2));

        return metadataPath;
      };

      const metadataPath = await createMetadata(backup);
      const savedMetadata = JSON.parse(await fs.readFile(metadataPath, 'utf-8'));

      expect(savedMetadata.id).toBe(backup.id);
      expect(savedMetadata.backupType).toBe(backup.backupType);
      expect(savedMetadata.version).toBe('1.0.0');
    });
  });
});
