import path from 'path';
import fs from 'fs/promises';
import * as tar from 'tar';
import prisma from '../../config/database.js';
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
  let backupInfoBeforeRestore = null; // Store backup info before DB restore

  try {
    // Get backup info
    if (onProgress) onProgress('Loading backup information', 1, 10);
    const backup = await getBackupInfo(backupId);

    if (!backup) {
      throw new Error(`Backup not found: ${backupId}`);
    }

    // **CRITICAL: Save backup metadata BEFORE restore**
    // After DB restore, this info will be lost (reverted to old state)
    backupInfoBeforeRestore = {
      id: backup.id,
      backupType: backup.backupType,
      fileName: backup.fileName,
      filePath: backup.filePath,
      fileSize: backup.fileSize,
      status: backup.status,
      startedAt: backup.startedAt,
      completedAt: backup.completedAt,
      notes: backup.notes,
      isEncrypted: backup.isEncrypted,
      triggerType: backup.triggerType,
      triggeredById: backup.triggeredById,
    };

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

    // **CRITICAL: Sync backup metadata after restore**
    // After database restore, backup metadata in DB is from old state
    // We need to re-sync from the backup info we saved before restore
    // This should run for ANY restore type (database, files, or both)
    if (!dryRun && backupInfoBeforeRestore) {
      logger.info('Attempting to sync backup metadata', {
        backupId,
        hasBackupInfo: !!backupInfoBeforeRestore,
        dbRestored: !!dbRestoreResult,
        filesRestored: !!filesRestoreResult,
      });

      try {
        await syncBackupMetadataAfterRestore(backupId, metadata, backupInfoBeforeRestore);
        await cleanupStaleBackups();
        logger.info('Backup metadata synced after restore', { backupId });
      } catch (syncError) {
        logger.error('Failed to sync backup metadata after restore', {
          error: syncError.message,
          stack: syncError.stack,
          backupId,
        });
        // Don't fail the restore if sync fails
      }
    } else {
      logger.warn('Skipping backup metadata sync', {
        dryRun,
        hasBackupInfo: !!backupInfoBeforeRestore,
        backupId,
      });
    }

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

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const tempPath = path.join(BACKUP_TEMP_DIR, `restore-${timestamp}.tar.gz`);

  await fs.mkdir(BACKUP_TEMP_DIR, { recursive: true });

  if (!isEncrypted) {
    // For non-encrypted backups, copy to a temporary path so that cleanup
    // never deletes the original backup archive.
    await fs.copyFile(filePath, tempPath);
    logger.info('Copied backup file to temporary restore path', {
      source: filePath,
      tempPath,
    });
    return tempPath;
  }

  // Decrypt backup into temporary path
  logger.info('Decrypting backup file');

  await decryptFile(filePath, tempPath);

  logger.info('Backup decryption completed', { decryptedPath: tempPath });

  return tempPath;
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

    tar.list({
      file: backupPath,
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
        }
      },
      onwarn: (code, message) => {
        logger.warn('Tar extraction warning', { code, message });
      },
    })
    .then(() => {
      if (!found) {
        reject(new Error('Metadata not found in backup'));
      }
    })
    .catch(reject);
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

  const components = {
    databasePath: null,
    filesPath: null,
    metadataPath: null,
  };

  await tar.extract({
    file: backupPath,
    cwd: extractDir,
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

  logger.info('Backup components extracted', components);
  return components;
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
 * Cleanup stale or inconsistent backups after a restore.
 * - Any backup with status IN_PROGRESS but a valid filePath is marked COMPLETED.
 * - Any backup with status IN_PROGRESS and missing filePath older than 24h is marked FAILED.
 */
async function cleanupStaleBackups() {
  logger.info('Running post-restore backup metadata cleanup');

  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const inProgressBackups = await prisma.backupHistory.findMany({
    where: { status: 'IN_PROGRESS' },
  });

  for (const backup of inProgressBackups) {
    try {
      if (backup.filePath) {
        // If file exists on disk, treat backup as completed
        try {
          await fs.stat(backup.filePath);
          await prisma.backupHistory.update({
            where: { id: backup.id },
            data: {
              status: 'COMPLETED',
              completedAt: backup.completedAt || new Date(),
              errorMessage: null,
            },
          });
          logger.info('Normalized IN_PROGRESS backup to COMPLETED (file exists)', {
            backupId: backup.id,
          });
        } catch (statError) {
          // File missing: mark as FAILED
          await prisma.backupHistory.update({
            where: { id: backup.id },
            data: {
              status: 'FAILED',
              completedAt: backup.completedAt || new Date(),
              errorMessage:
                backup.errorMessage ||
                'Backup file missing on disk while status was IN_PROGRESS. Marked as FAILED after restore.',
            },
          });
          logger.warn('Marked IN_PROGRESS backup as FAILED (file missing)', {
            backupId: backup.id,
            filePath: backup.filePath,
          });
        }
      } else if (backup.createdAt < cutoff) {
        // No filePath and very old: mark as FAILED/stale
        await prisma.backupHistory.update({
          where: { id: backup.id },
          data: {
            status: 'FAILED',
            completedAt: backup.completedAt || new Date(),
            errorMessage:
              backup.errorMessage ||
              'Backup remained IN_PROGRESS without file for more than 24 hours. Marked as FAILED after restore.',
          },
        });
        logger.warn('Marked stale IN_PROGRESS backup as FAILED (no file, older than cutoff)', {
          backupId: backup.id,
        });
      }
    } catch (error) {
      logger.error('Failed to normalize IN_PROGRESS backup after restore', {
        backupId: backup.id,
        error: error.message,
      });
    }
  }
}

/**
 * Sync backup metadata to database after restore
 * This fixes the circular dependency issue where backup metadata in DB
 * gets reverted to old state after restore
 * @param {string} backupId - Backup ID
 * @param {Object} metadata - Backup metadata from file
 * @param {Object} backupInfo - Original backup info before restore
 */
async function syncBackupMetadataAfterRestore(backupId, metadata, backupInfo) {
  logger.info('Syncing backup metadata after restore', {
    backupId,
    backupInfoKeys: Object.keys(backupInfo),
    currentStatus: backupInfo.status,
  });

  try {
    const updateData = {
      status: 'COMPLETED',
      filePath: backupInfo.filePath,
      fileSize: backupInfo.fileSize ? BigInt(backupInfo.fileSize) : null,
      completedAt: backupInfo.completedAt || backupInfo.startedAt || new Date(),
      // Keep other metadata from backup file
      isEncrypted: metadata.isEncrypted || !!backupInfo.isEncrypted,
      notes: backupInfo.notes,
    };

    logger.info('Updating backup with data', {
      backupId,
      updateData: {
        ...updateData,
        fileSize: updateData.fileSize ? updateData.fileSize.toString() : null,
      },
    });

    // Validate triggeredById exists in restored database to prevent foreign key violation
    let validTriggeredById = null;
    if (backupInfo.triggeredById) {
      const userExists = await prisma.user.findUnique({
        where: { id: backupInfo.triggeredById },
        select: { id: true },
      });
      if (userExists) {
        validTriggeredById = backupInfo.triggeredById;
      } else {
        logger.warn('TriggeredBy user does not exist in restored database, setting to null', {
          backupId,
          originalTriggeredById: backupInfo.triggeredById,
        });
      }
    }

    // Ensure backup record exists and is up to date
    await prisma.backupHistory.upsert({
      where: { id: backupId },
      create: {
        id: backupId,
        backupType: backupInfo.backupType || BACKUP_TYPES.FULL,
        status: 'COMPLETED',
        fileName: backupInfo.fileName || metadata?.fileName || 'imported-backup.tar.gz',
        filePath: backupInfo.filePath,
        fileSize: backupInfo.fileSize ? BigInt(backupInfo.fileSize) : null,
        checksum: null,
        isEncrypted: metadata.isEncrypted || !!backupInfo.isEncrypted,
        databaseDumpPath: null,
        fileArchivePath: null,
        metadataPath: null,
        triggeredById: validTriggeredById,
        triggerType: backupInfo.triggerType || 'MANUAL',
        startedAt: backupInfo.startedAt || new Date(),
        completedAt: backupInfo.completedAt || backupInfo.startedAt || new Date(),
        errorMessage: null,
        notes: backupInfo.notes || 'Restored backup metadata',
      },
      update: updateData,
    });

    logger.info('Backup metadata synced successfully', { backupId });
  } catch (error) {
    logger.error('Failed to sync backup metadata', {
      error: error.message,
      stack: error.stack,
      backupId,
    });
    throw error;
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
