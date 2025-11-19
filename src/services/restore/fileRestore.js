import fs from 'fs/promises';
import { createReadStream, createWriteStream } from 'fs';
import path from 'path';
import { createGunzip } from 'zlib';
import tar from 'tar';
import { UPLOAD_DIR, BACKUP_TEMP_DIR } from '../../config/backup.js';
import logger from '../../utils/logger.js';

const { Extract } = tar;

/**
 * Restore files from archive
 * @param {string} archivePath - Path to archive file
 * @param {string} destinationDir - Directory to restore to (default: UPLOAD_DIR)
 * @param {Object} options - Restore options
 * @param {boolean} options.overwrite - Overwrite existing files
 * @param {Array<string>} options.selective - Only restore specific paths
 * @param {boolean} options.dryRun - Simulate restore without extraction
 * @param {boolean} options.createBackup - Backup existing files before restore
 * @param {Function} options.onProgress - Progress callback
 * @param {Function} options.onConflict - Conflict resolution callback
 * @returns {Promise<Object>} Restore result
 */
export async function restoreFiles(
  archivePath,
  destinationDir = UPLOAD_DIR,
  options = {}
) {
  const {
    overwrite = false,
    selective,
    dryRun = false,
    createBackup = true,
    onProgress,
    onConflict,
  } = options;

  logger.info('Starting file restore', {
    archivePath,
    destinationDir,
    options: { overwrite, selective: !!selective, dryRun },
  });

  try {
    // Validate archive
    if (onProgress) onProgress('Validating archive', 1, 5);
    await validateArchive(archivePath);

    // List archive contents
    if (onProgress) onProgress('Analyzing archive contents', 2, 5);
    const archiveContents = await listArchiveContents(archivePath);

    // Determine files to restore
    const filesToRestore = selective || archiveContents;

    // Check for conflicts
    if (onProgress) onProgress('Checking for conflicts', 3, 5);
    const conflicts = await detectConflicts(filesToRestore, destinationDir);

    // If dry-run, return analysis
    if (dryRun) {
      return {
        dryRun: true,
        totalFiles: filesToRestore.length,
        conflicts: conflicts.length,
        conflictList: conflicts,
        estimatedSize: await estimateExtractedSize(archivePath),
      };
    }

    // Resolve conflicts
    const resolution = await resolveConflicts(
      conflicts,
      destinationDir,
      { overwrite, createBackup, onConflict }
    );

    // Extract files
    if (onProgress) onProgress('Extracting files', 4, 5);
    const extractResult = await extractArchive(
      archivePath,
      destinationDir,
      {
        selective: filesToRestore,
        onProgress: (current, total, percent) => {
          if (onProgress) {
            onProgress(`Extracting: ${percent.toFixed(1)}%`, 4, 5);
          }
        },
      }
    );

    // Verify extraction
    if (onProgress) onProgress('Verifying restored files', 5, 5);
    const verification = await verifyExtraction(
      filesToRestore,
      destinationDir
    );

    logger.info('File restore completed successfully', {
      archivePath,
      filesRestored: extractResult.extractedCount,
      conflicts: conflicts.length,
      backupsCreated: resolution.backupsCreated,
    });

    return {
      success: true,
      filesRestored: extractResult.extractedCount,
      conflicts: conflicts.length,
      conflictsResolved: resolution.conflictsResolved,
      backupsCreated: resolution.backupsCreated,
      backupLocation: resolution.backupLocation,
      verification,
    };
  } catch (error) {
    logger.error('File restore failed', {
      error: error.message,
      stack: error.stack,
      archivePath,
      destinationDir,
    });
    throw error;
  }
}

/**
 * Validate archive file
 * @param {string} archivePath - Path to archive
 * @returns {Promise<void>}
 */
async function validateArchive(archivePath) {
  try {
    // Check file exists
    const stats = await fs.stat(archivePath);

    if (stats.size === 0) {
      throw new Error('Archive file is empty');
    }

    // Check if file is readable
    await fs.access(archivePath, fs.constants.R_OK);

    logger.debug('Archive validation successful', {
      archivePath,
      size: stats.size,
    });
  } catch (error) {
    throw new Error(`Archive validation failed: ${error.message}`);
  }
}

/**
 * List contents of tar.gz archive
 * @param {string} archivePath - Path to archive
 * @returns {Promise<Array<string>>} List of file paths
 */
async function listArchiveContents(archivePath) {
  return new Promise((resolve, reject) => {
    const files = [];
    const extract = new Extract({
      strip: 0,
      onentry: (entry) => {
        if (entry.type === 'File') {
          files.push(entry.path);
        }
        entry.resume(); // Skip extraction
      },
    });

    const gunzip = createGunzip();
    const fileStream = createReadStream(archivePath);

    fileStream
      .pipe(gunzip)
      .pipe(extract)
      .on('finish', () => {
        resolve(files);
      })
      .on('error', (error) => {
        reject(error);
      });

    fileStream.on('error', (error) => {
      reject(error);
    });

    gunzip.on('error', (error) => {
      reject(error);
    });
  });
}

/**
 * Detect conflicts between archive and existing files
 * @param {Array<string>} filePaths - Files to restore
 * @param {string} destinationDir - Destination directory
 * @returns {Promise<Array<Object>>} List of conflicts
 */
async function detectConflicts(filePaths, destinationDir) {
  const conflicts = [];

  for (const filePath of filePaths) {
    const fullPath = path.join(destinationDir, filePath);

    try {
      const stats = await fs.stat(fullPath);

      if (stats.isFile()) {
        conflicts.push({
          path: filePath,
          fullPath,
          existingSize: stats.size,
          existingModified: stats.mtime,
        });
      }
    } catch (error) {
      // File doesn't exist, no conflict
      if (error.code !== 'ENOENT') {
        logger.warn('Error checking file conflict', {
          filePath,
          error: error.message,
        });
      }
    }
  }

  return conflicts;
}

/**
 * Resolve conflicts
 * @param {Array<Object>} conflicts - List of conflicts
 * @param {string} destinationDir - Destination directory
 * @param {Object} options - Resolution options
 * @returns {Promise<Object>} Resolution result
 */
async function resolveConflicts(conflicts, destinationDir, options) {
  const { overwrite, createBackup, onConflict } = options;

  let conflictsResolved = 0;
  let backupsCreated = 0;
  let backupLocation = null;

  if (conflicts.length === 0) {
    return { conflictsResolved, backupsCreated, backupLocation };
  }

  // Create backup directory if needed
  if (createBackup) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    backupLocation = path.join(BACKUP_TEMP_DIR, `pre-restore-${timestamp}`);
    await fs.mkdir(backupLocation, { recursive: true });
  }

  for (const conflict of conflicts) {
    let action = 'skip';

    // Determine action
    if (onConflict) {
      action = await onConflict(conflict);
    } else if (overwrite) {
      action = 'overwrite';
    }

    if (action === 'overwrite') {
      // Backup existing file if requested
      if (createBackup) {
        const backupPath = path.join(backupLocation, conflict.path);
        const backupDir = path.dirname(backupPath);

        await fs.mkdir(backupDir, { recursive: true });
        await fs.copyFile(conflict.fullPath, backupPath);

        backupsCreated++;
      }

      conflictsResolved++;
    } else if (action === 'skip') {
      // Will skip during extraction
      logger.debug('Skipping conflicting file', { path: conflict.path });
    } else if (action === 'rename') {
      // Rename existing file
      const renamedPath = `${conflict.fullPath}.old`;
      await fs.rename(conflict.fullPath, renamedPath);
      conflictsResolved++;
    }
  }

  logger.info('Conflicts resolved', {
    total: conflicts.length,
    resolved: conflictsResolved,
    backupsCreated,
  });

  return {
    conflictsResolved,
    backupsCreated,
    backupLocation,
  };
}

/**
 * Extract tar.gz archive
 * @param {string} archivePath - Path to archive
 * @param {string} destinationDir - Destination directory
 * @param {Object} options - Extraction options
 * @returns {Promise<Object>} Extraction result
 */
async function extractArchive(archivePath, destinationDir, options = {}) {
  const { selective, onProgress } = options;

  return new Promise((resolve, reject) => {
    // Ensure destination exists
    fs.mkdir(destinationDir, { recursive: true })
      .then(() => {
        let extractedCount = 0;
        let totalFiles = selective ? selective.length : 0;

        const extract = new Extract({
          cwd: destinationDir,
          strip: 0,
          filter: (entryPath) => {
            // If selective, only extract matching paths
            if (selective && !selective.includes(entryPath)) {
              return false;
            }
            return true;
          },
          onentry: (entry) => {
            if (entry.type === 'File') {
              extractedCount++;

              if (onProgress && totalFiles > 0) {
                const progress = (extractedCount / totalFiles) * 100;
                onProgress(extractedCount, totalFiles, progress);
              }
            }
          },
        });

        const gunzip = createGunzip();
        const fileStream = createReadStream(archivePath);

        fileStream
          .pipe(gunzip)
          .pipe(extract)
          .on('finish', () => {
            resolve({
              success: true,
              extractedCount,
              destinationDir,
            });
          })
          .on('error', (error) => {
            reject(error);
          });

        fileStream.on('error', (error) => {
          reject(error);
        });

        gunzip.on('error', (error) => {
          reject(error);
        });
      })
      .catch(reject);
  });
}

/**
 * Verify extraction
 * @param {Array<string>} expectedFiles - Files that should have been extracted
 * @param {string} destinationDir - Destination directory
 * @returns {Promise<Object>} Verification result
 */
async function verifyExtraction(expectedFiles, destinationDir) {
  let verified = 0;
  let missing = 0;
  const missingFiles = [];

  for (const filePath of expectedFiles) {
    const fullPath = path.join(destinationDir, filePath);

    try {
      await fs.access(fullPath, fs.constants.R_OK);
      verified++;
    } catch (error) {
      missing++;
      missingFiles.push(filePath);
    }
  }

  const success = missing === 0;

  logger.info('Extraction verification', {
    expected: expectedFiles.length,
    verified,
    missing,
  });

  return {
    success,
    verified,
    missing,
    missingFiles,
  };
}

/**
 * Estimate extracted size
 * @param {string} archivePath - Path to archive
 * @returns {Promise<number>} Estimated size in bytes
 */
async function estimateExtractedSize(archivePath) {
  return new Promise((resolve, reject) => {
    let totalSize = 0;

    const extract = new Extract({
      strip: 0,
      onentry: (entry) => {
        if (entry.type === 'File') {
          totalSize += entry.size;
        }
        entry.resume();
      },
    });

    const gunzip = createGunzip();
    const fileStream = createReadStream(archivePath);

    fileStream
      .pipe(gunzip)
      .pipe(extract)
      .on('finish', () => {
        resolve(totalSize);
      })
      .on('error', (error) => {
        reject(error);
      });

    fileStream.on('error', reject);
    gunzip.on('error', reject);
  });
}

/**
 * Backup existing files before restore
 * @param {string} sourceDir - Source directory
 * @param {string} backupDir - Backup directory
 * @returns {Promise<Object>} Backup result
 */
export async function backupExistingFiles(sourceDir, backupDir) {
  logger.info('Backing up existing files', { sourceDir, backupDir });

  try {
    // Create backup directory
    await fs.mkdir(backupDir, { recursive: true });

    // Copy directory recursively
    await copyDirectory(sourceDir, backupDir);

    // Get backup size
    const size = await getDirectorySize(backupDir);

    logger.info('Backup completed', { backupDir, size });

    return {
      success: true,
      backupDir,
      size,
    };
  } catch (error) {
    logger.error('Backup failed', {
      error: error.message,
      sourceDir,
      backupDir,
    });
    throw error;
  }
}

/**
 * Copy directory recursively
 * @param {string} source - Source directory
 * @param {string} destination - Destination directory
 * @returns {Promise<void>}
 */
async function copyDirectory(source, destination) {
  await fs.mkdir(destination, { recursive: true });

  const entries = await fs.readdir(source, { withFileTypes: true });

  for (const entry of entries) {
    const sourcePath = path.join(source, entry.name);
    const destPath = path.join(destination, entry.name);

    if (entry.isDirectory()) {
      await copyDirectory(sourcePath, destPath);
    } else if (entry.isFile()) {
      await fs.copyFile(sourcePath, destPath);
    }
  }
}

/**
 * Get directory size
 * @param {string} dirPath - Directory path
 * @returns {Promise<number>} Size in bytes
 */
async function getDirectorySize(dirPath) {
  let totalSize = 0;

  async function traverse(currentPath) {
    const entries = await fs.readdir(currentPath, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(currentPath, entry.name);

      if (entry.isDirectory()) {
        await traverse(fullPath);
      } else if (entry.isFile()) {
        const stats = await fs.stat(fullPath);
        totalSize += stats.size;
      }
    }
  }

  await traverse(dirPath);
  return totalSize;
}

/**
 * Rollback file restore (restore from backup)
 * @param {string} backupDir - Backup directory
 * @param {string} destinationDir - Destination directory
 * @returns {Promise<void>}
 */
export async function rollbackFileRestore(backupDir, destinationDir) {
  logger.info('Rolling back file restore', { backupDir, destinationDir });

  try {
    // Remove current files
    await fs.rm(destinationDir, { recursive: true, force: true });

    // Restore from backup
    await copyDirectory(backupDir, destinationDir);

    logger.info('Rollback completed successfully');
  } catch (error) {
    logger.error('Rollback failed', {
      error: error.message,
      backupDir,
      destinationDir,
    });
    throw error;
  }
}

export default {
  restoreFiles,
  backupExistingFiles,
  rollbackFileRestore,
};
