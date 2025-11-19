import path from 'path';
import fs from 'fs/promises';
import archiver from 'archiver';
import { createWriteStream } from 'fs';
import { PrismaClient } from '@prisma/client';
import {
  createDatabaseBackup,
  validateDatabaseDump,
  estimateBackupSize as estimateDbSize,
} from './databaseBackup.js';
import {
  createFileArchive,
  validateArchive,
  estimateArchiveSize,
} from './fileBackup.js';
import {
  encryptFile,
} from './encryption.js';
import {
  BACKUP_DATABASE_DIR,
  BACKUP_FILES_DIR,
  BACKUP_METADATA_DIR,
  BACKUP_BASE_DIR,
  BACKUP_TEMP_DIR,
  BACKUP_TYPES,
  BACKUP_STATUS,
  BACKUP_ENCRYPTION_ENABLED,
  generateBackupFilename,
  formatBytes,
  BACKUP_METADATA_VERSION,
  getRetentionCutoffDate,
  BACKUP_MIN_RETENTION_COUNT,
} from '../../config/backup.js';
import logger from '../../utils/logger.js';

const prisma = new PrismaClient();

/**
 * Create a full backup (database + files)
 * @param {Object} triggeredBy - User who triggered the backup
 * @param {Object} options - Backup options
 * @param {string} options.notes - Optional notes about this backup
 * @param {Function} options.onProgress - Progress callback
 * @returns {Promise<Object>} BackupHistory record
 */
export async function createFullBackup(triggeredBy = null, options = {}) {
  const { notes, onProgress } = options;

  logger.info('Starting full backup', { triggeredBy: triggeredBy?.id });

  // Create BackupHistory record
  const backupHistory = await prisma.backupHistory.create({
    data: {
      backupType: BACKUP_TYPES.FULL,
      status: BACKUP_STATUS.PENDING,
      fileName: generateBackupFilename(BACKUP_TYPES.FULL),
      triggeredById: triggeredBy?.id || null,
      triggerType: 'MANUAL',
      notes: notes || null,
    },
  });

  try {
    // Update status to IN_PROGRESS
    await prisma.backupHistory.update({
      where: { id: backupHistory.id },
      data: { status: BACKUP_STATUS.IN_PROGRESS },
    });

    // Generate paths
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dbDumpPath = path.join(BACKUP_DATABASE_DIR, `db-${timestamp}.dump`);
    const fileArchivePath = path.join(BACKUP_FILES_DIR, `files-${timestamp}.tar.gz`);
    const metadataPath = path.join(BACKUP_METADATA_DIR, `metadata-${timestamp}.json`);
    const finalBackupPath = path.join(BACKUP_BASE_DIR, backupHistory.fileName);

    // Step 1: Create database backup
    logger.info('Step 1/6: Creating database backup');
    if (onProgress) onProgress('Creating database backup', 1, 6);

    const dbBackupResult = await createDatabaseBackup(dbDumpPath);

    // Step 2: Validate database backup
    logger.info('Step 2/6: Validating database backup');
    if (onProgress) onProgress('Validating database backup', 2, 6);

    const dbValidation = await validateDatabaseDump(dbDumpPath);
    if (!dbValidation.valid) {
      throw new Error('Database backup validation failed');
    }

    // Step 3: Create file archive
    logger.info('Step 3/6: Creating file archive');
    if (onProgress) onProgress('Creating file archive', 3, 6);

    const fileBackupResult = await createFileArchive(undefined, fileArchivePath, {
      onProgress: (bytes, total, progress) => {
        if (onProgress) {
          onProgress(`Archiving files: ${progress.toFixed(1)}%`, 3, 6);
        }
      },
    });

    // Step 4: Validate file archive
    logger.info('Step 4/6: Validating file archive');
    if (onProgress) onProgress('Validating file archive', 4, 6);

    const fileValidation = await validateArchive(fileArchivePath);
    if (!fileValidation.valid) {
      throw new Error('File archive validation failed');
    }

    // Step 5: Create metadata
    logger.info('Step 5/6: Creating backup metadata');
    if (onProgress) onProgress('Creating metadata', 5, 6);

    const metadata = {
      version: BACKUP_METADATA_VERSION,
      timestamp: new Date().toISOString(),
      backupType: BACKUP_TYPES.FULL,
      database: {
        size: dbBackupResult.size,
        path: path.basename(dbDumpPath),
        checksum: dbBackupResult.checksum,
        format: 'PostgreSQL custom format',
      },
      files: {
        size: fileBackupResult.compressedSize,
        originalSize: fileBackupResult.originalSize,
        path: path.basename(fileArchivePath),
        checksum: fileBackupResult.checksum,
        filesCount: fileBackupResult.filesCount,
      },
      totalSize: dbBackupResult.size + fileBackupResult.compressedSize,
      encrypted: BACKUP_ENCRYPTION_ENABLED,
    };

    // Ensure metadata directory exists
    await fs.mkdir(path.dirname(metadataPath), { recursive: true });
    await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2));

    // Step 6: Combine into single archive
    logger.info('Step 6/6: Creating final backup archive');
    if (onProgress) onProgress('Creating final archive', 6, 6);

    await createFinalArchive(finalBackupPath, {
      dbDumpPath,
      fileArchivePath,
      metadataPath,
    });

    // Get final file size
    const finalStats = await fs.stat(finalBackupPath);
    let finalSize = finalStats.size;
    let isEncrypted = false;

    // Encrypt if enabled
    if (BACKUP_ENCRYPTION_ENABLED) {
      logger.info('Encrypting backup');
      if (onProgress) onProgress('Encrypting backup', 6, 6);

      const encryptedPath = `${finalBackupPath}.enc`;
      await encryptFile(finalBackupPath, encryptedPath);

      // Replace with encrypted version
      await fs.unlink(finalBackupPath);
      await fs.rename(encryptedPath, finalBackupPath);

      const encryptedStats = await fs.stat(finalBackupPath);
      finalSize = encryptedStats.size;
      isEncrypted = true;
    }

    // Calculate final checksum
    const { calculateFileChecksum } = await import('./databaseBackup.js');
    const finalChecksum = await calculateFileChecksum(finalBackupPath);

    // Cleanup temporary files
    await cleanupTempFiles([dbDumpPath, fileArchivePath, metadataPath]);

    // Update BackupHistory with success
    const completedBackup = await prisma.backupHistory.update({
      where: { id: backupHistory.id },
      data: {
        status: BACKUP_STATUS.COMPLETED,
        filePath: finalBackupPath,
        fileSize: BigInt(finalSize),
        checksum: finalChecksum,
        isEncrypted,
        databaseDumpPath: path.basename(dbDumpPath),
        fileArchivePath: path.basename(fileArchivePath),
        metadataPath: path.basename(metadataPath),
        completedAt: new Date(),
      },
    });

    logger.info('Full backup completed successfully', {
      backupId: completedBackup.id,
      size: finalSize,
      path: finalBackupPath,
    });

    return completedBackup;
  } catch (error) {
    logger.error('Full backup failed', {
      backupId: backupHistory.id,
      error: error.message,
      stack: error.stack,
    });

    // Update BackupHistory with failure
    await prisma.backupHistory.update({
      where: { id: backupHistory.id },
      data: {
        status: BACKUP_STATUS.FAILED,
        errorMessage: error.message,
        completedAt: new Date(),
      },
    });

    throw error;
  }
}

/**
 * Create database-only backup
 * @param {Object} triggeredBy - User who triggered the backup
 * @param {Object} options - Backup options
 * @returns {Promise<Object>} BackupHistory record
 */
export async function createDatabaseOnlyBackup(triggeredBy = null, options = {}) {
  const { notes, onProgress } = options;

  logger.info('Starting database-only backup', { triggeredBy: triggeredBy?.id });

  const backupHistory = await prisma.backupHistory.create({
    data: {
      backupType: BACKUP_TYPES.DATABASE_ONLY,
      status: BACKUP_STATUS.PENDING,
      fileName: generateBackupFilename(BACKUP_TYPES.DATABASE_ONLY, 'dump'),
      triggeredById: triggeredBy?.id || null,
      triggerType: 'MANUAL',
      notes: notes || null,
    },
  });

  try {
    await prisma.backupHistory.update({
      where: { id: backupHistory.id },
      data: { status: BACKUP_STATUS.IN_PROGRESS },
    });

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dbDumpPath = path.join(BACKUP_BASE_DIR, backupHistory.fileName);

    // Create database backup
    if (onProgress) onProgress('Creating database backup', 1, 2);
    const dbBackupResult = await createDatabaseBackup(dbDumpPath);

    // Validate
    if (onProgress) onProgress('Validating backup', 2, 2);
    const validation = await validateDatabaseDump(dbDumpPath);

    if (!validation.valid) {
      throw new Error('Database backup validation failed');
    }

    let finalPath = dbDumpPath;
    let finalSize = dbBackupResult.size;
    let isEncrypted = false;

    // Encrypt if enabled
    if (BACKUP_ENCRYPTION_ENABLED) {
      const encryptedPath = `${dbDumpPath}.enc`;
      await encryptFile(dbDumpPath, encryptedPath);
      await fs.unlink(dbDumpPath);
      await fs.rename(encryptedPath, dbDumpPath);
      finalPath = dbDumpPath;
      const stats = await fs.stat(finalPath);
      finalSize = stats.size;
      isEncrypted = true;
    }

    const { calculateFileChecksum } = await import('./databaseBackup.js');
    const checksum = await calculateFileChecksum(finalPath);

    const completedBackup = await prisma.backupHistory.update({
      where: { id: backupHistory.id },
      data: {
        status: BACKUP_STATUS.COMPLETED,
        filePath: finalPath,
        fileSize: BigInt(finalSize),
        checksum,
        isEncrypted,
        databaseDumpPath: path.basename(finalPath),
        completedAt: new Date(),
      },
    });

    logger.info('Database backup completed successfully', {
      backupId: completedBackup.id,
      size: finalSize,
    });

    return completedBackup;
  } catch (error) {
    logger.error('Database backup failed', {
      backupId: backupHistory.id,
      error: error.message,
    });

    await prisma.backupHistory.update({
      where: { id: backupHistory.id },
      data: {
        status: BACKUP_STATUS.FAILED,
        errorMessage: error.message,
        completedAt: new Date(),
      },
    });

    throw error;
  }
}

/**
 * Create files-only backup
 * @param {Object} triggeredBy - User who triggered the backup
 * @param {Object} options - Backup options
 * @returns {Promise<Object>} BackupHistory record
 */
export async function createFilesOnlyBackup(triggeredBy = null, options = {}) {
  const { notes, onProgress } = options;

  logger.info('Starting files-only backup', { triggeredBy: triggeredBy?.id });

  const backupHistory = await prisma.backupHistory.create({
    data: {
      backupType: BACKUP_TYPES.FILES_ONLY,
      status: BACKUP_STATUS.PENDING,
      fileName: generateBackupFilename(BACKUP_TYPES.FILES_ONLY),
      triggeredById: triggeredBy?.id || null,
      triggerType: 'MANUAL',
      notes: notes || null,
    },
  });

  try {
    await prisma.backupHistory.update({
      where: { id: backupHistory.id },
      data: { status: BACKUP_STATUS.IN_PROGRESS },
    });

    const fileArchivePath = path.join(BACKUP_BASE_DIR, backupHistory.fileName);

    // Create file archive
    if (onProgress) onProgress('Creating file archive', 1, 2);
    const fileBackupResult = await createFileArchive(undefined, fileArchivePath, {
      onProgress: (bytes, total, progress) => {
        if (onProgress) {
          onProgress(`Archiving files: ${progress.toFixed(1)}%`, 1, 2);
        }
      },
    });

    // Validate
    if (onProgress) onProgress('Validating archive', 2, 2);
    const validation = await validateArchive(fileArchivePath);

    if (!validation.valid) {
      throw new Error('File archive validation failed');
    }

    let finalPath = fileArchivePath;
    let finalSize = fileBackupResult.compressedSize;
    let isEncrypted = false;

    // Encrypt if enabled
    if (BACKUP_ENCRYPTION_ENABLED) {
      const encryptedPath = `${fileArchivePath}.enc`;
      await encryptFile(fileArchivePath, encryptedPath);
      await fs.unlink(fileArchivePath);
      await fs.rename(encryptedPath, fileArchivePath);
      finalPath = fileArchivePath;
      const stats = await fs.stat(finalPath);
      finalSize = stats.size;
      isEncrypted = true;
    }

    const { calculateFileChecksum } = await import('./databaseBackup.js');
    const checksum = await calculateFileChecksum(finalPath);

    const completedBackup = await prisma.backupHistory.update({
      where: { id: backupHistory.id },
      data: {
        status: BACKUP_STATUS.COMPLETED,
        filePath: finalPath,
        fileSize: BigInt(finalSize),
        checksum,
        isEncrypted,
        fileArchivePath: path.basename(finalPath),
        completedAt: new Date(),
      },
    });

    logger.info('Files backup completed successfully', {
      backupId: completedBackup.id,
      size: finalSize,
    });

    return completedBackup;
  } catch (error) {
    logger.error('Files backup failed', {
      backupId: backupHistory.id,
      error: error.message,
    });

    await prisma.backupHistory.update({
      where: { id: backupHistory.id },
      data: {
        status: BACKUP_STATUS.FAILED,
        errorMessage: error.message,
        completedAt: new Date(),
      },
    });

    throw error;
  }
}

/**
 * Create final combined archive
 * @param {string} outputPath - Output path
 * @param {Object} files - Files to include
 * @returns {Promise<void>}
 */
async function createFinalArchive(outputPath, files) {
  return new Promise((resolve, reject) => {
    const output = createWriteStream(outputPath);
    const archive = archiver('tar', {
      gzip: true,
      gzipOptions: { level: 6 },
    });

    output.on('close', () => {
      resolve();
    });

    output.on('error', (error) => {
      reject(error);
    });

    archive.on('error', (error) => {
      reject(error);
    });

    archive.pipe(output);

    // Add files to archive
    archive.file(files.dbDumpPath, { name: path.basename(files.dbDumpPath) });
    archive.file(files.fileArchivePath, { name: path.basename(files.fileArchivePath) });
    archive.file(files.metadataPath, { name: path.basename(files.metadataPath) });

    archive.finalize();
  });
}

/**
 * Cleanup temporary files
 * @param {Array<string>} filePaths - Paths to delete
 */
async function cleanupTempFiles(filePaths) {
  for (const filePath of filePaths) {
    try {
      await fs.unlink(filePath);
      logger.debug('Cleaned up temp file', { filePath });
    } catch (error) {
      logger.warn('Failed to cleanup temp file', {
        filePath,
        error: error.message,
      });
    }
  }
}

/**
 * Validate backup file
 * @param {string} backupId - Backup ID
 * @returns {Promise<Object>} Validation result
 */
export async function validateBackup(backupId) {
  const backup = await prisma.backupHistory.findUnique({
    where: { id: backupId },
  });

  if (!backup) {
    throw new Error('Backup not found');
  }

  if (!backup.filePath) {
    throw new Error('Backup file path not set');
  }

  try {
    // Check file exists
    const stats = await fs.stat(backup.filePath);

    // Verify checksum
    const { calculateFileChecksum } = await import('./databaseBackup.js');
    const currentChecksum = await calculateFileChecksum(backup.filePath);

    const checksumMatch = currentChecksum === backup.checksum;

    return {
      valid: checksumMatch && stats.size === Number(backup.fileSize),
      fileExists: true,
      sizeMatch: stats.size === Number(backup.fileSize),
      checksumMatch,
      currentSize: stats.size,
      expectedSize: Number(backup.fileSize),
      currentChecksum,
      expectedChecksum: backup.checksum,
    };
  } catch (error) {
    return {
      valid: false,
      fileExists: false,
      error: error.message,
    };
  }
}

/**
 * Delete backup
 * @param {string} backupId - Backup ID
 * @returns {Promise<void>}
 */
export async function deleteBackup(backupId) {
  const backup = await prisma.backupHistory.findUnique({
    where: { id: backupId },
  });

  if (!backup) {
    throw new Error('Backup not found');
  }

  try {
    // Delete file if exists
    if (backup.filePath) {
      try {
        // Check if file exists before attempting to delete
        await fs.access(backup.filePath);
        await fs.unlink(backup.filePath);
        logger.info('Deleted backup file', { filePath: backup.filePath });
      } catch (fileError) {
        // If file doesn't exist (ENOENT), log warning but don't fail
        if (fileError.code === 'ENOENT') {
          logger.warn('Backup file not found, skipping file deletion', {
            filePath: backup.filePath,
            backupId,
          });
        } else {
          // Re-throw other errors
          throw fileError;
        }
      }
    }

    // Update status to DELETED
    await prisma.backupHistory.update({
      where: { id: backupId },
      data: {
        status: BACKUP_STATUS.DELETED,
      },
    });

    logger.info('Backup deleted', { backupId });
  } catch (error) {
    logger.error('Failed to delete backup', {
      backupId,
      error: error.message,
    });
    throw error;
  }
}

/**
 * Cleanup old backups based on retention policy
 * @returns {Promise<Object>} Cleanup result
 */
export async function cleanupOldBackups() {
  logger.info('Starting backup cleanup');

  const cutoffDate = getRetentionCutoffDate();

  // Get all backups sorted by creation date
  const allBackups = await prisma.backupHistory.findMany({
    where: {
      status: BACKUP_STATUS.COMPLETED,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  // Keep minimum retention count
  const backupsToKeep = allBackups.slice(0, BACKUP_MIN_RETENTION_COUNT);
  const candidatesForDeletion = allBackups.slice(BACKUP_MIN_RETENTION_COUNT);

  // Filter candidates older than cutoff date
  const backupsToDelete = candidatesForDeletion.filter(
    (backup) => new Date(backup.createdAt) < cutoffDate
  );

  let deletedCount = 0;
  let freedSpace = 0;

  for (const backup of backupsToDelete) {
    try {
      const size = Number(backup.fileSize || 0);
      await deleteBackup(backup.id);
      deletedCount++;
      freedSpace += size;
    } catch (error) {
      logger.error('Failed to delete backup during cleanup', {
        backupId: backup.id,
        error: error.message,
      });
    }
  }

  logger.info('Backup cleanup completed', {
    deletedCount,
    freedSpace: formatBytes(freedSpace),
    remainingBackups: allBackups.length - deletedCount,
  });

  return {
    deletedCount,
    freedSpace,
    remainingBackups: allBackups.length - deletedCount,
  };
}

export default {
  createFullBackup,
  createDatabaseOnlyBackup,
  createFilesOnlyBackup,
  validateBackup,
  deleteBackup,
  cleanupOldBackups,
};
