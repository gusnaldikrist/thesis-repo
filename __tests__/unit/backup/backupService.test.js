import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';
import fs from 'fs/promises';
import path from 'path';
import prisma from '../../../src/config/database.js';
import {
  createTempDir,
  cleanupDir,
  createMockBackup,
} from '../../helpers/testHelpers.js';

// Setup unstable_mockModule for dependencies before importing the service
const mockCreateDatabaseBackup = jest.fn();
const mockValidateDatabaseDump = jest.fn();
const mockCalculateFileChecksum = jest.fn().mockResolvedValue('test-checksum-12345');
const mockGetDatabaseSize = jest.fn().mockResolvedValue(BigInt(1024 * 1024));

jest.unstable_mockModule('../../../src/services/backup/databaseBackup.js', () => ({
  createDatabaseBackup: mockCreateDatabaseBackup,
  validateDatabaseDump: mockValidateDatabaseDump,
  calculateFileChecksum: mockCalculateFileChecksum,
  estimateBackupSize: jest.fn().mockResolvedValue(BigInt(1024 * 1024)),
  getDatabaseSize: mockGetDatabaseSize,
}));

const mockCreateFileArchive = jest.fn();
const mockValidateArchive = jest.fn();

jest.unstable_mockModule('../../../src/services/backup/fileBackup.js', () => ({
  createFileArchive: mockCreateFileArchive,
  validateArchive: mockValidateArchive,
  estimateArchiveSize: jest.fn().mockResolvedValue(BigInt(2 * 1024 * 1024)),
}));

const mockEncryptFile = jest.fn();
const mockDecryptFile = jest.fn();

jest.unstable_mockModule('../../../src/services/backup/encryption.js', () => ({
  encryptFile: mockEncryptFile,
  decryptFile: mockDecryptFile,
  generateEncryptionKey: jest.fn().mockReturnValue(Buffer.alloc(32)),
}));

// Real service import
const {
  createFullBackup,
  createDatabaseOnlyBackup,
  createFilesOnlyBackup,
  cleanupOldBackups,
  validateBackup,
  deleteBackup,
} = await import('../../../src/services/backup/backupService.js');

describe('Backup Service (Real Implementation with Stubs)', () => {
  let tempDir;

  beforeEach(async () => {
    jest.clearAllMocks();
    tempDir = await createTempDir('backup-service-test-');

    mockCreateDatabaseBackup.mockImplementation(async (filePath) => {
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, 'mock database dump content');
      return { success: true, size: 1024, checksum: 'mock-db-checksum' };
    });
    mockValidateDatabaseDump.mockResolvedValue({ valid: true });
    mockGetDatabaseSize.mockResolvedValue(BigInt(1024 * 1024));

    mockCreateFileArchive.mockImplementation(async (dir, filePath) => {
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, 'mock file archive content');
      return {
        success: true,
        compressedSize: 2048,
        originalSize: 4096,
        checksum: 'mock-file-checksum',
        filesCount: 5,
      };
    });
    mockValidateArchive.mockResolvedValue({ valid: true });

    mockEncryptFile.mockImplementation(async (src, dest) => {
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await fs.writeFile(dest, 'mock encrypted content');
    });

    mockCalculateFileChecksum.mockResolvedValue('mock-final-checksum');

    if (prisma?.backupHistory?.create) {
      jest.spyOn(prisma.backupHistory, 'create').mockImplementation(async ({ data }) => ({
        id: 'backup-uuid-1',
        ...data,
        createdAt: new Date(),
        completedAt: null,
      }));
    }
    if (prisma?.backupHistory?.update) {
      jest.spyOn(prisma.backupHistory, 'update').mockImplementation(async ({ where, data }) => ({
        id: where.id || 'backup-uuid-1',
        ...data,
      }));
    }
    if (prisma?.backupHistory?.delete) {
      jest.spyOn(prisma.backupHistory, 'delete').mockResolvedValue({ id: 'backup-uuid-1' });
    }
  });

  afterEach(async () => {
    await cleanupDir(tempDir);
  });

  describe('createFullBackup', () => {
    it('should create a full backup successfully using real service workflow', async () => {
      const user = { id: 'user-123' };
      const options = { notes: 'Automated test full backup' };

      const result = await createFullBackup(user, options);

      expect(prisma.backupHistory.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            backupType: 'FULL',
            status: 'PENDING',
            triggeredById: 'user-123',
            notes: 'Automated test full backup',
          }),
        })
      );

      expect(mockCreateDatabaseBackup).toHaveBeenCalled();
      expect(mockValidateDatabaseDump).toHaveBeenCalled();
      expect(mockCreateFileArchive).toHaveBeenCalled();
      expect(mockValidateArchive).toHaveBeenCalled();
      expect(prisma.backupHistory.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'COMPLETED',
          }),
        })
      );
      expect(result.status).toBe('COMPLETED');
    });

    it('should invoke onProgress callback with progress message and step count', async () => {
      const onProgress = jest.fn();
      await createFullBackup({ id: 'user-123' }, { onProgress });

      expect(onProgress).toHaveBeenCalledWith('Creating database backup', 1, 6);
      expect(onProgress).toHaveBeenCalledWith(expect.any(String), expect.any(Number), 6);
    });

    it('should handle backup creation failure and mark status as FAILED', async () => {
      mockCreateDatabaseBackup.mockRejectedValueOnce(new Error('Database dump execution failed'));

      await expect(createFullBackup({ id: 'user-123' })).rejects.toThrow('Database dump execution failed');

      expect(prisma.backupHistory.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'FAILED',
            errorMessage: 'Database dump execution failed',
          }),
        })
      );
    });

    it('should fail if database validation returns invalid', async () => {
      mockValidateDatabaseDump.mockResolvedValueOnce({ valid: false });

      await expect(createFullBackup({ id: 'user-123' })).rejects.toThrow('Database backup validation failed');

      expect(prisma.backupHistory.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'FAILED',
            errorMessage: 'Database backup validation failed',
          }),
        })
      );
    });
  });

  describe('createDatabaseOnlyBackup', () => {
    it('should create database-only backup without touching files', async () => {
      const result = await createDatabaseOnlyBackup({ id: 'user-123' });

      expect(mockCreateDatabaseBackup).toHaveBeenCalled();
      expect(mockValidateDatabaseDump).toHaveBeenCalled();
      expect(mockCreateFileArchive).not.toHaveBeenCalled();
      expect(prisma.backupHistory.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'COMPLETED',
          }),
        })
      );
      expect(result.status).toBe('COMPLETED');
    });

    it('should handle database backup failure and mark status as FAILED', async () => {
      mockValidateDatabaseDump.mockResolvedValueOnce({ valid: false });

      await expect(createDatabaseOnlyBackup({ id: 'user-123' })).rejects.toThrow('Database backup validation failed');

      expect(prisma.backupHistory.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'FAILED',
          }),
        })
      );
    });
  });

  describe('createFilesOnlyBackup', () => {
    it('should create files-only backup without touching database', async () => {
      const result = await createFilesOnlyBackup({ id: 'user-123' });

      expect(mockCreateFileArchive).toHaveBeenCalled();
      expect(mockValidateArchive).toHaveBeenCalled();
      expect(mockCreateDatabaseBackup).not.toHaveBeenCalled();
      expect(prisma.backupHistory.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'COMPLETED',
          }),
        })
      );
      expect(result.status).toBe('COMPLETED');
    });

    it('should handle file archive validation failure', async () => {
      mockValidateArchive.mockResolvedValueOnce({ valid: false });

      await expect(createFilesOnlyBackup({ id: 'user-123' })).rejects.toThrow('File archive validation failed');

      expect(prisma.backupHistory.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'FAILED',
          }),
        })
      );
    });
  });

  describe('validateBackup', () => {
    it('should return valid when file exists and checksum matches', async () => {
      const testFile = path.join(tempDir, 'test-backup.tar.gz');
      await fs.writeFile(testFile, 'dummy content');
      const stats = await fs.stat(testFile);

      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue({
        id: 'backup-123',
        filePath: testFile,
        fileSize: BigInt(stats.size),
        checksum: 'mock-final-checksum',
      });

      const result = await validateBackup('backup-123');

      expect(result.valid).toBe(true);
      expect(result.fileExists).toBe(true);
      expect(result.checksumMatch).toBe(true);
      expect(result.sizeMatch).toBe(true);
    });

    it('should throw error if backup not found in database', async () => {
      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue(null);

      await expect(validateBackup('nonexistent-id')).rejects.toThrow('Backup not found');
    });

    it('should throw error if backup filePath is not set', async () => {
      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue({
        id: 'backup-no-path',
        filePath: null,
      });

      await expect(validateBackup('backup-no-path')).rejects.toThrow('Backup file path not set');
    });

    it('should return invalid when checksum does not match expected', async () => {
      const testFile = path.join(tempDir, 'corrupt-backup.tar.gz');
      await fs.writeFile(testFile, 'dummy content');
      const stats = await fs.stat(testFile);

      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue({
        id: 'backup-corrupt',
        filePath: testFile,
        fileSize: BigInt(stats.size),
        checksum: 'expected-hash-different',
      });

      mockCalculateFileChecksum.mockResolvedValueOnce('actual-calculated-hash');

      const result = await validateBackup('backup-corrupt');

      expect(result.valid).toBe(false);
      expect(result.checksumMatch).toBe(false);
      expect(result.fileExists).toBe(true);
    });

    it('should return invalid if file does not exist on disk', async () => {
      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue({
        id: 'backup-123',
        filePath: path.join(tempDir, 'does-not-exist.tar.gz'),
        fileSize: BigInt(100),
        checksum: 'mock-final-checksum',
      });

      const result = await validateBackup('backup-123');

      expect(result.valid).toBe(false);
      expect(result.fileExists).toBe(false);
    });
  });

  describe('deleteBackup', () => {
    it('should throw error if backup not found in database', async () => {
      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue(null);

      await expect(deleteBackup('nonexistent-id')).rejects.toThrow('Backup not found');
    });

    it('should delete file from disk and update status to DELETED', async () => {
      const testFile = path.join(tempDir, 'to-delete.tar.gz');
      await fs.writeFile(testFile, 'dummy content');

      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue({
        id: 'backup-delete-1',
        filePath: testFile,
      });

      await deleteBackup('backup-delete-1');

      expect(prisma.backupHistory.update).toHaveBeenCalledWith({
        where: { id: 'backup-delete-1' },
        data: { status: 'DELETED' },
      });

      // Verify file is unlinked
      await expect(fs.access(testFile)).rejects.toThrow();
    });

    it('should not throw if file already missing on disk (ENOENT)', async () => {
      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue({
        id: 'backup-delete-2',
        filePath: path.join(tempDir, 'already-gone.tar.gz'),
      });

      await expect(deleteBackup('backup-delete-2')).resolves.not.toThrow();

      expect(prisma.backupHistory.update).toHaveBeenCalledWith({
        where: { id: 'backup-delete-2' },
        data: { status: 'DELETED' },
      });
    });
  });

  describe('cleanupOldBackups', () => {
    it('should respect minimum retention count and delete expired candidates', async () => {
      const testFile1 = path.join(tempDir, 'old1.tar.gz');
      const testFile2 = path.join(tempDir, 'old2.tar.gz');
      const testFile3 = path.join(tempDir, 'old3.tar.gz');
      await fs.writeFile(testFile1, '1');
      await fs.writeFile(testFile2, '2');
      await fs.writeFile(testFile3, '3');

      const oldDate = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000); // 40 days ago
      const backups = [
        { id: '1', createdAt: new Date(), fileSize: BigInt(10), filePath: testFile1 },
        { id: '2', createdAt: new Date(), fileSize: BigInt(20), filePath: testFile2 },
        { id: '3', createdAt: oldDate, fileSize: BigInt(30), filePath: testFile3 },
      ];

      jest.spyOn(prisma.backupHistory, 'findMany').mockResolvedValue(backups);
      jest.spyOn(prisma.backupHistory, 'findUnique').mockImplementation(async ({ where }) => {
        return backups.find((b) => b.id === where.id) || null;
      });

      const result = await cleanupOldBackups();

      expect(result.deletedCount).toBe(1);
      expect(result.remainingBackups).toBe(2);
      expect(prisma.backupHistory.update).toHaveBeenCalledWith({
        where: { id: '3' },
        data: { status: 'DELETED' },
      });
    });
  });
});
