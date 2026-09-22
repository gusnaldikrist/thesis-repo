import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';
import fs from 'fs/promises';
import { createWriteStream } from 'fs';
import path from 'path';
import archiver from 'archiver';
import prisma from '../../../src/config/database.js';
import {
  createTempDir,
  cleanupDir,
  createMockBackup,
} from '../../helpers/testHelpers.js';

// Setup unstable_mockModule for dependencies before importing the service
const mockRestoreDatabase = jest.fn();
const mockCreateDbRestorePoint = jest.fn();
const mockRollbackToRestorePoint = jest.fn();
const mockDryRunDbRestore = jest.fn();
const mockVerifyDatabaseIntegrity = jest.fn();

jest.unstable_mockModule('../../../src/services/restore/databaseRestore.js', () => ({
  restoreDatabase: mockRestoreDatabase,
  createRestorePoint: mockCreateDbRestorePoint,
  rollbackToRestorePoint: mockRollbackToRestorePoint,
  dryRunRestore: mockDryRunDbRestore,
  verifyDatabaseIntegrity: mockVerifyDatabaseIntegrity,
}));

const mockRestoreFiles = jest.fn();
const mockBackupExistingFiles = jest.fn();
const mockRollbackFileRestore = jest.fn();

jest.unstable_mockModule('../../../src/services/restore/fileRestore.js', () => ({
  restoreFiles: mockRestoreFiles,
  backupExistingFiles: mockBackupExistingFiles,
  rollbackFileRestore: mockRollbackFileRestore,
}));

const mockDecryptFile = jest.fn();

jest.unstable_mockModule('../../../src/services/backup/encryption.js', () => ({
  decryptFile: mockDecryptFile,
}));

// Real service import
const {
  restoreFromBackup,
  getBackupInfo,
  listAvailableBackups,
} = await import('../../../src/services/restore/restoreService.js');

// Helper to create a valid tar.gz archive with metadata.json
async function createMockArchive(destPath, metadata, options = {}) {
  await fs.mkdir(path.dirname(destPath), { recursive: true });
  return new Promise((resolve, reject) => {
    const output = createWriteStream(destPath);
    const archive = archiver('tar', { gzip: true });
    output.on('close', resolve);
    archive.on('error', reject);
    archive.pipe(output);

    archive.append(JSON.stringify(metadata), { name: 'metadata.json' });
    if (options.withDatabase !== false) {
      archive.append('mock database dump', { name: 'database.dump' });
    }
    if (options.withFiles !== false) {
      archive.append('mock files archive', { name: 'files.tar.gz' });
    }
    archive.finalize();
  });
}

describe('Restore Service (Real Implementation with Stubs)', () => {
  let tempDir;

  beforeEach(async () => {
    jest.clearAllMocks();
    tempDir = await createTempDir('restore-service-test-');

    mockRestoreDatabase.mockResolvedValue({ success: true });
    mockCreateDbRestorePoint.mockImplementation(async (dest) => {
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await fs.writeFile(dest, 'mock-restore-point');
      return { success: true };
    });
    mockRollbackToRestorePoint.mockResolvedValue({ success: true });
    mockDryRunDbRestore.mockResolvedValue({ success: true, preview: true });
    mockVerifyDatabaseIntegrity.mockResolvedValue({ valid: true, violations: [] });

    mockRestoreFiles.mockResolvedValue({ success: true, filesRestored: 5 });
    mockBackupExistingFiles.mockImplementation(async (src, dest) => {
      await fs.mkdir(dest, { recursive: true });
      return { success: true };
    });
    mockRollbackFileRestore.mockResolvedValue({ success: true });

    mockDecryptFile.mockImplementation(async (src, dest) => {
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await fs.copyFile(src, dest);
    });

    if (prisma?.backupHistory?.upsert) {
      jest.spyOn(prisma.backupHistory, 'upsert').mockResolvedValue({ id: 'backup-123' });
    }
    if (prisma?.backupHistory?.findMany) {
      jest.spyOn(prisma.backupHistory, 'findMany').mockResolvedValue([]);
    }
    if (prisma?.user?.findUnique) {
      jest.spyOn(prisma.user, 'findUnique').mockResolvedValue({ id: 'user-123' });
    }
  });

  afterEach(async () => {
    await cleanupDir(tempDir);
  });

  describe('restoreFromBackup', () => {
    it('should restore full backup (database and files) successfully', async () => {
      const archivePath = path.join(tempDir, 'valid-backup.tar.gz');
      const metadata = {
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        backupType: 'FULL',
        database: { size: 100, path: 'database.dump' },
        files: { size: 100, path: 'files.tar.gz' },
      };
      await createMockArchive(archivePath, metadata);

      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue({
        id: 'backup-123',
        backupType: 'FULL',
        status: 'COMPLETED',
        fileName: 'valid-backup.tar.gz',
        filePath: archivePath,
        fileSize: BigInt(100),
        isEncrypted: false,
        triggeredById: 'user-123',
      });

      const result = await restoreFromBackup('backup-123', {
        createRestorePoint: true,
        restoreDatabase: true,
        restoreFiles: true,
      });

      expect(result.success).toBe(true);
      expect(mockCreateDbRestorePoint).toHaveBeenCalled();
      expect(mockBackupExistingFiles).toHaveBeenCalled();
      expect(mockRestoreDatabase).toHaveBeenCalled();
      expect(mockVerifyDatabaseIntegrity).toHaveBeenCalled();
      expect(mockRestoreFiles).toHaveBeenCalled();
      expect(prisma.backupHistory.upsert).toHaveBeenCalled();
    });

    it('should invoke onProgress callback with stage descriptions and steps', async () => {
      const archivePath = path.join(tempDir, 'progress-backup.tar.gz');
      const metadata = {
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        backupType: 'FULL',
        database: { size: 100, path: 'database.dump' },
        files: { size: 100, path: 'files.tar.gz' },
      };
      await createMockArchive(archivePath, metadata);

      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue({
        id: 'backup-progress',
        filePath: archivePath,
        fileSize: BigInt(100),
        isEncrypted: false,
      });

      const onProgress = jest.fn();
      await restoreFromBackup('backup-progress', { onProgress });

      expect(onProgress).toHaveBeenCalledWith('Loading backup information', 1, 10);
      expect(onProgress).toHaveBeenCalledWith('Validating backup', 2, 10);
      expect(onProgress).toHaveBeenCalledWith('Extracting backup metadata', 4, 10);
    });

    it('should throw error when backup does not exist in database', async () => {
      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue(null);

      await expect(restoreFromBackup('nonexistent-id')).rejects.toThrow('Backup not found: nonexistent-id');
    });

    it('should throw error if backup record has no filePath', async () => {
      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue({
        id: 'backup-no-path',
        filePath: null,
      });

      await expect(restoreFromBackup('backup-no-path')).rejects.toThrow('Backup file path not set');
    });

    it('should throw error if backup file is 0 bytes (empty)', async () => {
      const emptyFile = path.join(tempDir, 'empty.tar.gz');
      await fs.writeFile(emptyFile, '');

      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue({
        id: 'backup-empty',
        filePath: emptyFile,
        fileSize: BigInt(0),
      });

      await expect(restoreFromBackup('backup-empty')).rejects.toThrow('Backup file is empty');
    });

    it('should handle dryRun preview without modifying database or files', async () => {
      const archivePath = path.join(tempDir, 'preview-backup.tar.gz');
      const metadata = {
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        backupType: 'FULL',
        database: { size: 100, path: 'database.dump' },
        files: { size: 100, path: 'files.tar.gz' },
      };
      await createMockArchive(archivePath, metadata);

      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue({
        id: 'backup-preview',
        filePath: archivePath,
        fileSize: BigInt(100),
        isEncrypted: false,
      });

      const result = await restoreFromBackup('backup-preview', {
        dryRun: true,
      });

      expect(mockDryRunDbRestore).toHaveBeenCalled();
      expect(mockRestoreDatabase).not.toHaveBeenCalled();
      expect(mockRestoreFiles).toHaveBeenCalledWith(expect.any(String), expect.any(String), { dryRun: true });
    });

    it('should decrypt backup when isEncrypted is true', async () => {
      const encryptedPath = path.join(tempDir, 'enc-backup.tar.gz.enc');
      const metadata = {
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        backupType: 'FULL',
        database: { size: 100, path: 'database.dump' },
        files: { size: 100, path: 'files.tar.gz' },
      };
      await createMockArchive(encryptedPath, metadata);

      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue({
        id: 'backup-enc',
        filePath: encryptedPath,
        fileSize: BigInt(100),
        isEncrypted: true,
      });

      const result = await restoreFromBackup('backup-enc');

      expect(mockDecryptFile).toHaveBeenCalled();
      expect(result.success).toBe(true);
    });

    it('should trigger rollback and throw if database integrity check fails', async () => {
      const archivePath = path.join(tempDir, 'fail-backup.tar.gz');
      const metadata = {
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        backupType: 'FULL',
        database: { size: 100, path: 'database.dump' },
        files: { size: 100, path: 'files.tar.gz' },
      };
      await createMockArchive(archivePath, metadata);

      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue({
        id: 'backup-fail',
        filePath: archivePath,
        fileSize: BigInt(100),
        isEncrypted: false,
      });

      mockVerifyDatabaseIntegrity.mockResolvedValueOnce({
        valid: false,
        violations: ['Missing required foreign keys'],
      });

      await expect(restoreFromBackup('backup-fail')).rejects.toThrow('Database integrity check failed');
      expect(mockRollbackToRestorePoint).toHaveBeenCalled();
    });

    it('should only restore database when restoreFiles is false', async () => {
      const archivePath = path.join(tempDir, 'dbonly-backup.tar.gz');
      const metadata = {
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        backupType: 'FULL',
        database: { size: 100, path: 'database.dump' },
        files: { size: 100, path: 'files.tar.gz' },
      };
      await createMockArchive(archivePath, metadata);

      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue({
        id: 'backup-dbonly',
        filePath: archivePath,
        fileSize: BigInt(100),
        isEncrypted: false,
      });

      const result = await restoreFromBackup('backup-dbonly', {
        restoreDatabase: true,
        restoreFiles: false,
      });

      expect(result.success).toBe(true);
      expect(mockRestoreDatabase).toHaveBeenCalled();
      expect(mockRestoreFiles).not.toHaveBeenCalled();
    });

    it('should only restore files when restoreDatabase is false', async () => {
      const archivePath = path.join(tempDir, 'filesonly-backup.tar.gz');
      const metadata = {
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        backupType: 'FULL',
        database: { size: 100, path: 'database.dump' },
        files: { size: 100, path: 'files.tar.gz' },
      };
      await createMockArchive(archivePath, metadata);

      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue({
        id: 'backup-filesonly',
        filePath: archivePath,
        fileSize: BigInt(100),
        isEncrypted: false,
      });

      const result = await restoreFromBackup('backup-filesonly', {
        restoreDatabase: false,
        restoreFiles: true,
      });

      expect(result.success).toBe(true);
      expect(mockRestoreDatabase).not.toHaveBeenCalled();
      expect(mockRestoreFiles).toHaveBeenCalled();
    });
  });

  describe('Automatic Rollback on Restore Failure', () => {
    it('should trigger rollback of both database and files if database restore throws', async () => {
      const archivePath = path.join(tempDir, 'db-error-backup.tar.gz');
      const metadata = {
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        backupType: 'FULL',
        database: { size: 100, path: 'database.dump' },
        files: { size: 100, path: 'files.tar.gz' },
      };
      await createMockArchive(archivePath, metadata);

      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue({
        id: 'backup-dberror',
        filePath: archivePath,
        fileSize: BigInt(100),
        isEncrypted: false,
      });

      mockRestoreDatabase.mockRejectedValueOnce(new Error('Postgres restore query fatal error'));

      await expect(
        restoreFromBackup('backup-dberror', { createRestorePoint: true, restoreDatabase: true, restoreFiles: true })
      ).rejects.toThrow('Postgres restore query fatal error');

      expect(mockRollbackToRestorePoint).toHaveBeenCalled();
      expect(mockRollbackFileRestore).toHaveBeenCalled();
    });

    it('should handle and log errors if rollback itself encounters failure', async () => {
      const archivePath = path.join(tempDir, 'rollback-error-backup.tar.gz');
      const metadata = {
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        backupType: 'FULL',
        database: { size: 100, path: 'database.dump' },
        files: { size: 100, path: 'files.tar.gz' },
      };
      await createMockArchive(archivePath, metadata);

      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue({
        id: 'backup-rberror',
        filePath: archivePath,
        fileSize: BigInt(100),
        isEncrypted: false,
      });

      mockRestoreDatabase.mockRejectedValueOnce(new Error('DB failure'));
      mockRollbackToRestorePoint.mockRejectedValueOnce(new Error('Rollback DB failure'));

      // Should still throw the original error from restore
      await expect(
        restoreFromBackup('backup-rberror', { createRestorePoint: true, restoreDatabase: true })
      ).rejects.toThrow('DB failure');

      expect(mockRollbackToRestorePoint).toHaveBeenCalled();
    });
  });

  describe('getBackupInfo', () => {
    it('should return backup details with numeric fileSize', async () => {
      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue({
        id: 'backup-info-1',
        fileName: 'backup.tar.gz',
        fileSize: BigInt(2048),
        status: 'COMPLETED',
      });

      const info = await getBackupInfo('backup-info-1');

      expect(info.id).toBe('backup-info-1');
      expect(info.fileSize).toBe(2048);
    });

    it('should return null when backup not found', async () => {
      jest.spyOn(prisma.backupHistory, 'findUnique').mockResolvedValue(null);

      const info = await getBackupInfo('non-existent');

      expect(info).toBeNull();
    });
  });

  describe('listAvailableBackups', () => {
    it('should return list of completed backups with numeric fileSize', async () => {
      jest.spyOn(prisma.backupHistory, 'findMany').mockResolvedValue([
        {
          id: 'b1',
          status: 'COMPLETED',
          fileSize: BigInt(1024),
          triggeredBy: { id: 'u1', name: 'Admin', username: 'admin' },
        },
      ]);

      const list = await listAvailableBackups();

      expect(list).toHaveLength(1);
      expect(list[0].fileSize).toBe(1024);
      expect(list[0].triggeredBy.name).toBe('Admin');
    });
  });
});
