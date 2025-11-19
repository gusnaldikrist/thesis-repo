import path from 'path';
import fs from 'fs/promises';
import { createReadStream } from 'fs';
import { createGunzip } from 'zlib';
import tar from 'tar';
import { PrismaClient } from '@prisma/client';
import {
  restoreDatabase,
  createRestorePoint as createDbRestorePoint,
  rollbackToRestorePoint,
  dryRunRestore as dryRunDbRestore,
  verifyDatabaseIntegrity,
} from './databaseRestore.js';
import {
  restoreFiles,
  backupExistingFiles,
  rollbackFileRestore,
} from './fileRestore.js';
import { decryptFile } from '../backup/encryption.js';
import {
  BACKUP_TEMP_DIR,
  UPLOAD_DIR,
  BACKUP_TYPES,
} from '../../config/backup.js';
import logger from '../../utils/logger.js';

const { Extract } = tar;

const prisma = new PrismaClient();

/**
 * Restore from backup
 * @param {string} backupId - Backup ID from BackupHistory
 * @param {Object} options - Restore options
 * @param {boolean} options.dryRun - Simulate restore without actual changes
 * @param {boolean} options.createRestorePoint - Create snapshot before restore
 * @param {boolean} options.restoreDatabase - Restore database (default: true)
 * @param {boolean} options.restoreFiles - Restore files (default: true)
 * @param {Function} options.onProgress - Progress callback
 * @returns {Promise<Object>} Restore result
 */
export async function restoreFromBackup(backupId, options = {}) {
  const {
    dryRun = false,
    createRestorePoint = true,
    restoreDatabase: shouldRestoreDb = true,
    restoreFiles: shouldRestoreFiles = true,
    onProgress,
  } = options;

  logger.info('Starting restore from backup', {
    backupId,
    dryRun,
    createRestorePoint,
  });

  let restorePointPath = null;
  let filesBackupPath = null;

  try {
    // Get backup info
    if (onProgress) onProgress('Loading backup information', 1, 10);
    const backup = await getBackupInfo(backupId);

    if (!backup) {
      throw new Error(`Backup not found: ${backupId}`);
    }

    // Validate backup exists and is valid
    if (onProgress) onProgress('Validating backup', 2, 10);
    await validateBackupFile(backup);

    // Prepare backup file (decrypt if needed)
    if (onProgress) onProgress('Preparing backup file', 3, 10);
    const preparedPath = await prepareBackupFile(backup);

    // Extract backup metadata
    if (onProgress) onProgress('Extracting backup metadata', 4, 10);
    const metadata = await extractMetadata(preparedPath);

    // If dry-run, return preview
    if (dryRun) {
      return await previewRestore(preparedPath, metadata, {
        restoreDatabase: shouldRestoreDb,
        restoreFiles: shouldRestoreFiles,
      });
    }

    // Create restore point if requested
    if (createRestorePoint) {
      if (onProgress) onProgress('Creating restore point', 5, 10);

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      restorePointPath = path.join(BACKUP_TEMP_DIR, `restore-point-${timestamp}.dump`);
      filesBackupPath = path.join(BACKUP_TEMP_DIR, `files-backup-${timestamp}`);

      await createDbRestorePoint(restorePointPath);
      await backupExistingFiles(UPLOAD_DIR, filesBackupPath);
    }

    // Extract backup components
    if (onProgress) onProgress('Extracting backup components', 6, 10);
    const components = await extractBackupComponents(preparedPath);

    let dbRestoreResult = null;
    let filesRestoreResult = null;

    // Restore database
    if (shouldRestoreDb && metadata.database) {
      if (onProgress) onProgress('Restoring database', 7, 10);

      dbRestoreResult = await restoreDatabase(components.databasePath, {
        clean: true,
        onProgress: (message, step, total) => {
          if (onProgress) {
            onProgress(`Database: ${message}`, 7, 10);
          }
        },
      });

      // Verify database integrity
      if (onProgress) onProgress('Verifying database integrity', 8, 10);
      const integrity = await verifyDatabaseIntegrity();

      if (!integrity.valid) {
        throw new Error(`Database integrity check failed: ${integrity.violations.join(', ')}`);
      }
    }

    // Restore files
    if (shouldRestoreFiles && metadata.files) {
      if (onProgress) onProgress('Restoring files', 9, 10);

      filesRestoreResult = await restoreFiles(components.filesPath, UPLOAD_DIR, {
        overwrite: true,
        createBackup: false, // Already created restore point
        onProgress: (message, step, total) => {
          if (onProgress) {
            onProgress(`Files: ${message}`, 9, 10);
          }
        },
      });
    }

    // Invalidate all caches
    if (onProgress) onProgress('Invalidating caches', 10, 10);
    await invalidateAllCaches();

    // Cleanup temporary files
    await cleanupTempFiles([preparedPath, ...Object.values(components)]);

    logger.info('Restore completed successfully', {
      backupId,
      dbRestored: !!dbRestoreResult,
      filesRestored: !!filesRestoreResult,
    });

    return {
      success: true,
      backupId,
      metadata,
      database: dbRestoreResult,
      files: filesRestoreResult,
      restorePoint: createRestorePoint ? {
        database: restorePointPath,
        files: filesBackupPath,
      } : null,
    };
  } catch (error) {
    logger.error('Restore failed', {
      backupId,
      error: error.message,
      stack: error.stack,
    });

    // Attempt rollback if restore point exists
    if (createRestorePoint && restorePointPath) {
      logger.warn('Attempting automatic rollback');

      try {
        await rollbackRestore(restorePointPath, filesBackupPath);
        logger.info('Rollback completed successfully');
      } catch (rollbackError) {
        logger.error('Rollback failed', {
          error: rollbackError.message,
        });
      }
    }

    throw error;
  }
}

/**
 * Get backup information
 * @param {string} backupId - Backup ID
 * @returns {Promise<Object>} Backup record
 */
export async function getBackupInfo(backupId) {
  const backup = await prisma.backupHistory.findUnique({
    where: { id: backupId },
    include: {
      triggeredBy: {
        select: {
          id: true,
          name: true,
          username: true,
        },
      },
    },
  });

  if (!backup) {
    return null;
  }

  // Convert BigInt to Number for JSON serialization
  return {
    ...backup,
    fileSize: backup.fileSize ? Number(backup.fileSize) : null,
  };
}

/**
 * Validate backup file
 * @param {Object} backup - Backup record
 * @returns {Promise<void>}
 */
async function validateBackupFile(backup) {
  if (!backup.filePath) {
    throw new Error('Backup file path not set');
  }

  try {
    const stats = await fs.stat(backup.filePath);

    if (stats.size === 0) {
      throw new Error('Backup file is empty');
    }

    // Verify checksum if available
    if (backup.checksum) {
      const { calculateFileChecksum } = await import('../backup/databaseBackup.js');
      const currentChecksum = await calculateFileChecksum(backup.filePath);

      if (currentChecksum !== backup.checksum) {
        throw new Error('Backup file checksum mismatch - file may be corrupted');
      }
    }

    logger.info('Backup file validation successful', {
      filePath: backup.filePath,
      size: stats.size,
    });
  } catch (error) {
    throw new Error(`Backup file validation failed: ${error.message}`);
  }
}

/**
 * Prepare backup file (decrypt if needed)
 * @param {Object} backup - Backup record
 * @returns {Promise<string>} Path to prepared backup file
 */
async function prepareBackupFile(backup) {
  const { filePath, isEncrypted } = backup;

  if (!isEncrypted) {
    return filePath;
  }

  // Decrypt backup
  logger.info('Decrypting backup file');

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const decryptedPath = path.join(BACKUP_TEMP_DIR, `decrypted-${timestamp}.tar.gz`);

  await fs.mkdir(BACKUP_TEMP_DIR, { recursive: true });
  await decryptFile(filePath, decryptedPath);

  logger.info('Backup decryption completed', { decryptedPath });

  return decryptedPath;
}

/**
 * Extract metadata from backup
 * @param {string} backupPath - Path to backup file
 * @returns {Promise<Object>} Metadata
 */
async function extractMetadata(backupPath) {
  return new Promise((resolve, reject) => {
    let metadataContent = '';
    let found = false;

    const extract = new Extract({
      strip: 0,
      onentry: (entry) => {
        if (entry.path.includes('metadata') && entry.path.endsWith('.json')) {
          found = true;
          entry.on('data', (chunk) => {
            metadataContent += chunk.toString();
          });
          entry.on('end', () => {
            try {
              const metadata = JSON.parse(metadataContent);
              resolve(metadata);
            } catch (error) {
              reject(new Error(`Failed to parse metadata: ${error.message}`));
            }
          });
        } else {
          entry.resume();
        }
      },
    });

    const gunzip = createGunzip();
    const fileStream = createReadStream(backupPath);

    fileStream
      .pipe(gunzip)
      .pipe(extract)
      .on('finish', () => {
        if (!found) {
          reject(new Error('Metadata not found in backup'));
        }
      })
      .on('error', reject);

    fileStream.on('error', reject);
    gunzip.on('error', reject);
  });
}

/**
 * Extract backup components (database dump, file archive)
 * @param {string} backupPath - Path to backup file
 * @returns {Promise<Object>} Paths to extracted components
 */
async function extractBackupComponents(backupPath) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const extractDir = path.join(BACKUP_TEMP_DIR, `extract-${timestamp}`);

  await fs.mkdir(extractDir, { recursive: true });

  return new Promise((resolve, reject) => {
    const components = {
      databasePath: null,
      filesPath: null,
      metadataPath: null,
    };

    const extract = new Extract({
      cwd: extractDir,
      strip: 0,
      onentry: (entry) => {
        const fileName = path.basename(entry.path);

        if (fileName.endsWith('.dump')) {
          components.databasePath = path.join(extractDir, entry.path);
        } else if (fileName.endsWith('.tar.gz') && !entry.path.includes('metadata')) {
          components.filesPath = path.join(extractDir, entry.path);
        } else if (fileName.endsWith('.json')) {
          components.metadataPath = path.join(extractDir, entry.path);
        }
      },
    });

    const gunzip = createGunzip();
    const fileStream = createReadStream(backupPath);

    fileStream
      .pipe(gunzip)
      .pipe(extract)
      .on('finish', () => {
        logger.info('Backup components extracted', components);
        resolve(components);
      })
      .on('error', reject);

    fileStream.on('error', reject);
    gunzip.on('error', reject);
  });
}

/**
 * Preview restore (dry-run)
 * @param {string} backupPath - Path to backup file
 * @param {Object} metadata - Backup metadata
 * @param {Object} options - Preview options
 * @returns {Promise<Object>} Preview result
 */
async function previewRestore(backupPath, metadata, options) {
  logger.info('Generating restore preview');

  const components = await extractBackupComponents(backupPath);

  let databasePreview = null;
  let filesPreview = null;

  if (options.restoreDatabase && components.databasePath) {
    databasePreview = await dryRunDbRestore(components.databasePath);
  }

  if (options.restoreFiles && components.filesPath) {
    filesPreview = await restoreFiles(components.filesPath, UPLOAD_DIR, {
      dryRun: true,
    });
  }

  // Cleanup extracted components
  await cleanupTempFiles(Object.values(components));

  return {
    dryRun: true,
    metadata,
    database: databasePreview,
    files: filesPreview,
    warnings: generateRestoreWarnings(metadata),
  };
}

/**
 * Generate restore warnings
 * @param {Object} metadata - Backup metadata
 * @returns {Array<string>} Warnings
 */
function generateRestoreWarnings(metadata) {
  const warnings = [];

  // Check backup age
  const backupDate = new Date(metadata.timestamp);
  const ageInDays = (Date.now() - backupDate.getTime()) / (1000 * 60 * 60 * 24);

  if (ageInDays > 30) {
    warnings.push(`Backup is ${Math.floor(ageInDays)} days old`);
  }

  // Check if encrypted
  if (metadata.encrypted) {
    warnings.push('Backup is encrypted - ensure correct decryption key is configured');
  }

  // Check backup type
  if (metadata.backupType === BACKUP_TYPES.DATABASE_ONLY) {
    warnings.push('This is a database-only backup - files will not be restored');
  } else if (metadata.backupType === BACKUP_TYPES.FILES_ONLY) {
    warnings.push('This is a files-only backup - database will not be restored');
  }

  return warnings;
}

/**
 * Rollback restore
 * @param {string} dbRestorePointPath - Database restore point path
 * @param {string} filesBackupPath - Files backup path
 * @returns {Promise<void>}
 */
async function rollbackRestore(dbRestorePointPath, filesBackupPath) {
  logger.info('Starting rollback');

  const errors = [];

  // Rollback database
  if (dbRestorePointPath) {
    try {
      await rollbackToRestorePoint(dbRestorePointPath);
      logger.info('Database rollback successful');
    } catch (error) {
      errors.push(`Database rollback failed: ${error.message}`);
    }
  }

  // Rollback files
  if (filesBackupPath) {
    try {
      await rollbackFileRestore(filesBackupPath, UPLOAD_DIR);
      logger.info('Files rollback successful');
    } catch (error) {
      errors.push(`Files rollback failed: ${error.message}`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`Rollback completed with errors: ${errors.join('; ')}`);
  }
}

/**
 * Invalidate all caches after restore
 * @returns {Promise<void>}
 */
async function invalidateAllCaches() {
  try {
    // Try to use cache service if available
    const cacheService = await import('../../services/cacheService.js').catch(() => null);

    if (cacheService && cacheService.invalidatePattern) {
      await cacheService.invalidatePattern('*');
      logger.info('All caches invalidated');
    } else {
      logger.warn('Cache service not available or invalidatePattern not implemented');
    }
  } catch (error) {
    logger.error('Failed to invalidate caches', { error: error.message });
    // Non-critical, don't throw
  }
}

/**
 * Cleanup temporary files
 * @param {Array<string>} filePaths - Paths to cleanup
 * @returns {Promise<void>}
 */
async function cleanupTempFiles(filePaths) {
  for (const filePath of filePaths) {
    if (!filePath) continue;

    try {
      const stats = await fs.stat(filePath);

      if (stats.isDirectory()) {
        await fs.rm(filePath, { recursive: true, force: true });
      } else {
        await fs.unlink(filePath);
      }

      logger.debug('Cleaned up temp file/directory', { filePath });
    } catch (error) {
      logger.warn('Failed to cleanup temp file/directory', {
        filePath,
        error: error.message,
      });
    }
  }
}

/**
 * List available backups
 * @param {Object} filters - Filter options
 * @returns {Promise<Array>} List of backups
 */
export async function listAvailableBackups(filters = {}) {
  const where = {
    status: 'COMPLETED',
    ...filters,
  };

  const backups = await prisma.backupHistory.findMany({
    where,
    orderBy: {
      createdAt: 'desc',
    },
    include: {
      triggeredBy: {
        select: {
          id: true,
          name: true,
          username: true,
        },
      },
    },
  });

  // Convert BigInt to Number
  return backups.map(backup => ({
    ...backup,
    fileSize: backup.fileSize ? Number(backup.fileSize) : null,
  }));
}

export default {
  restoreFromBackup,
  getBackupInfo,
  listAvailableBackups,
};
