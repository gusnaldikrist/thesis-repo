import {
  createFullBackup,
  createDatabaseOnlyBackup,
  createFilesOnlyBackup,
  validateBackup,
  deleteBackup,
  cleanupOldBackups,
} from '../services/backup/backupService.js';
import {
  estimateBackupSize as estimateDbSize,
  getDatabaseSize,
} from '../services/backup/databaseBackup.js';
import {
  estimateArchiveSize,
  calculateDirectorySize,
} from '../services/backup/fileBackup.js';
import prisma from '../config/database.js';
import {
  BACKUP_TYPES,
  BACKUP_STATUS,
  formatBytes,
  UPLOAD_DIR,
  BACKUP_BASE_DIR,
  BACKUP_MAX_SIZE_BYTES,
} from '../config/backup.js';
import logger from '../utils/logger.js';
import fs from 'fs/promises';
import { createReadStream } from 'fs';
import path from 'path';
import multer from 'multer';

const renderWithAdminLayout = (res, view, payload = {}) => {
  const translate = typeof res.locals?.t === 'function' ? res.locals.t : (k, fb) => fb || k;
  return res.renderWithLayout(
    view,
    {
      title: payload.title || translate('admin.backup.title', 'Backup & Restore'),
      pageTitle: payload.pageTitle || translate('admin.backup.management', 'Backup Management'),
      breadcrumbs: payload.breadcrumbs !== undefined ? payload.breadcrumbs : [],
      ...payload,
    },
    'layouts/admin',
  );
};

const backupFileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, BACKUP_BASE_DIR);
  },
  filename: (req, file, cb) => {
    const original = typeof file.originalname === 'string' ? file.originalname : 'backup.tar.gz';
    const base = path.basename(original).replace(/[^a-zA-Z0-9_.-]+/g, '-');
    const timestamp = Date.now();
    cb(null, `${timestamp}-${base}`);
  },
});

const allowedBackupExtensions = /\.(tar\.gz|tgz|dump|sql|enc)$/i;

export const backupFileFilter = (req, file, cb) => {
  if (!file) {
    return cb(null, false);
  }

  const name = typeof file.originalname === 'string' ? file.originalname.toLowerCase() : '';
  const mimetype = (file.mimetype || '').toLowerCase();

  if (!allowedBackupExtensions.test(name) && !mimetype.includes('gzip') && !mimetype.includes('tar')) {
    const error = new Error('Only backup archive files (.tar.gz, .tgz, .dump, .sql, .enc) are allowed.');
    error.code = 'UNSUPPORTED_TYPE';
    error.status = 400;
    return cb(error);
  }

  return cb(null, true);
};

export const uploadBackupFile = multer({
  storage: backupFileStorage,
  fileFilter: backupFileFilter,
  limits: {
    fileSize: BACKUP_MAX_SIZE_BYTES,
  },
}).single('backupFile');

/**
 * GET /admin/backups
 * List all backups with pagination and filters
 */
export async function listBackups(req, res, next) {
  try {
    const {
      page = 1,
      limit = 20,
      type,
      status,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Build where clause
    const where = {};
    if (type) where.backupType = type;
    if (status) where.status = status;

    // Get backups with pagination
    const [backups, total] = await Promise.all([
      prisma.backupHistory.findMany({
        where,
        skip,
        take: parseInt(limit),
        orderBy: {
          [sortBy]: sortOrder,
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
      }),
      prisma.backupHistory.count({ where }),
    ]);

    // Normalize status and convert BigInt to Number for rendering
    const formattedBackups = backups.map((backup) => {
      const hasFilePath = !!backup.filePath;
      const normalizedStatus =
        backup.status === BACKUP_STATUS.IN_PROGRESS && hasFilePath
          ? BACKUP_STATUS.COMPLETED
          : backup.status;

      return {
        ...backup,
        status: normalizedStatus,
        fileSize: backup.fileSize ? Number(backup.fileSize) : null,
        fileSizeFormatted: backup.fileSize ? formatBytes(Number(backup.fileSize)) : 'N/A',
      };
    });

    const totalPages = Math.ceil(total / parseInt(limit));

    renderWithAdminLayout(res, 'admin/backups/index', {
      backups: formattedBackups,
      breadcrumbs: [],
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages,
        hasNext: parseInt(page) < totalPages,
        hasPrev: parseInt(page) > 1,
      },
      filters: { type, status, sortBy, sortOrder },
      backupTypes: BACKUP_TYPES,
      backupStatuses: BACKUP_STATUS,
    });
  } catch (error) {
    logger.error('Failed to list backups', { error: error.message });
    next(error);
  }
}

/**
 * GET /admin/backups/create
 * Show backup creation form
 */
export async function showCreateForm(req, res, next) {
  try {
    // Get current database size
    const dbSize = await getDatabaseSize().catch(() => 0);

    // Get files directory size
    const filesSize = await calculateDirectorySize(UPLOAD_DIR).catch(() => 0);

    // Estimate backup sizes
    const estimatedDbBackupSize = await estimateDbSize().catch(() => 0);
    const estimatedFilesBackupSize = await estimateArchiveSize().catch(() => 0);

    // Get available disk space
    const { default: checkDiskSpace } = await import('check-disk-space').catch(() => ({ default: null }));
    let availableSpace = 'Unknown';

    if (checkDiskSpace) {
      const diskSpace = await checkDiskSpace('/').catch(() => null);
      if (diskSpace) {
        availableSpace = formatBytes(diskSpace.free);
      }
    }

    renderWithAdminLayout(res, 'admin/backups/create', {
      backupTypes: BACKUP_TYPES,
      estimates: {
        databaseSize: formatBytes(dbSize),
        filesSize: formatBytes(filesSize),
        estimatedDbBackupSize: formatBytes(estimatedDbBackupSize),
        estimatedFilesBackupSize: formatBytes(estimatedFilesBackupSize),
        estimatedFullBackupSize: formatBytes(estimatedDbBackupSize + estimatedFilesBackupSize),
        availableSpace,
      },
    });
  } catch (error) {
    logger.error('Failed to show create backup form', { error: error.message });
    next(error);
  }
}

/**
 * GET /admin/backups/restore-from-file
 * Show form to restore from an uploaded backup file
 */
export async function showUploadRestoreForm(req, res, next) {
  try {
    renderWithAdminLayout(res, 'admin/backups/restore-from-file', {
      title: 'Restore from Backup File',
      pageTitle: 'Restore from Backup File',
    });
  } catch (error) {
    logger.error('Failed to show restore-from-file form', { error: error.message });
    next(error);
  }
}

/**
 * POST /admin/backups/create
 * Create a new backup
 */
export async function createBackup(req, res, next) {
  try {
    const { backupType, notes } = req.body;

    // Validate backup type
    if (!Object.values(BACKUP_TYPES).includes(backupType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid backup type',
      });
    }

    // Get current user
    const user = req.user;

    // Create backup based on type
    let backup;
    const options = {
      notes,
      onProgress: (message, step, total) => {
        logger.info(`Backup progress [${step}/${total}]: ${message}`);
        // TODO: Send real-time updates via SSE or WebSocket
      },
    };

    switch (backupType) {
      case BACKUP_TYPES.FULL:
        backup = await createFullBackup(user, options);
        break;
      case BACKUP_TYPES.DATABASE_ONLY:
        backup = await createDatabaseOnlyBackup(user, options);
        break;
      case BACKUP_TYPES.FILES_ONLY:
        backup = await createFilesOnlyBackup(user, options);
        break;
      default:
        return res.status(400).json({
          success: false,
          message: 'Invalid backup type',
        });
    }

    logger.info('Backup created successfully', {
      backupId: backup.id,
      type: backupType,
      userId: user.id,
    });

    res.json({
      success: true,
      message: 'Backup created successfully',
      backupId: backup.id,
      backup: {
        ...backup,
        fileSize: backup.fileSize ? Number(backup.fileSize) : null,
      },
    });
  } catch (error) {
    logger.error('Failed to create backup', {
      error: error.message,
      stack: error.stack,
    });

    res.status(500).json({
      success: false,
      message: `Backup failed: ${error.message}`,
    });
  }
}

/**
 * POST /admin/backups/restore-from-file
 * Handle uploaded backup file and create a BackupHistory record,
 * then redirect to the existing restore confirmation flow.
 */
export async function handleUploadRestoreFromFile(req, res, next) {
  const isAjax = Boolean(
    req.xhr ||
    req.headers?.['x-requested-with']?.toLowerCase() === 'xmlhttprequest' ||
    req.headers?.accept?.toLowerCase().includes('application/json')
  );

  let backup = null;

  try {
    if (!req.file) {
      if (isAjax) {
        return res.status(400).json({
          success: false,
          message: 'Please select a backup file to upload.',
        });
      }
      res.status(400);
      return renderWithAdminLayout(res, 'admin/backups/restore-from-file', {
        title: 'Restore from Backup File',
        pageTitle: 'Restore from Backup File',
        error: 'Please select a backup file to upload.',
      });
    }

    const filePath = req.file.path;
    const fileName = path.basename(filePath);
    const stats = await fs.stat(filePath);

    if (stats.size === 0) {
      try {
        await fs.unlink(filePath);
      } catch {
        // ignore if already removed
      }
      const emptyMsg = 'The uploaded backup file is empty.';
      if (isAjax) {
        return res.status(400).json({
          success: false,
          message: emptyMsg,
        });
      }
      res.status(400);
      return renderWithAdminLayout(res, 'admin/backups/restore-from-file', {
        title: 'Restore from Backup File',
        pageTitle: 'Restore from Backup File',
        error: emptyMsg,
      });
    }

    // Infer a basic backup type from filename; fall back to FULL
    let backupType = BACKUP_TYPES.FULL;
    const lowerName = fileName.toLowerCase();
    const originalLower = (req.file.originalname || '').toLowerCase();
    const nameToCheck = `${lowerName} ${originalLower}`;

    if (
      nameToCheck.includes('database-only') ||
      nameToCheck.includes('.dump') ||
      nameToCheck.includes('.sql') ||
      (nameToCheck.includes('database') && !nameToCheck.includes('full'))
    ) {
      backupType = BACKUP_TYPES.DATABASE_ONLY;
    } else if (
      nameToCheck.includes('files-only') ||
      nameToCheck.includes('files_only') ||
      (nameToCheck.includes('backup-files') && !nameToCheck.includes('full')) ||
      (nameToCheck.includes('files') && !nameToCheck.includes('full') && !nameToCheck.includes('database'))
    ) {
      backupType = BACKUP_TYPES.FILES_ONLY;
    }

    const isEncrypted = lowerName.endsWith('.enc') || originalLower.endsWith('.enc');

    try {
      backup = await prisma.backupHistory.create({
        data: {
          backupType,
          status: BACKUP_STATUS.COMPLETED,
          fileName,
          filePath,
          fileSize: BigInt(stats.size),
          isEncrypted,
          triggeredById: req.user?.id ?? null,
          triggerType: 'MANUAL',
          notes: 'Imported backup file via admin upload',
          startedAt: new Date(),
          completedAt: new Date(),
        },
      });
    } catch (dbError) {
      if (req.file?.path) {
        try {
          await fs.unlink(req.file.path);
          logger.warn('Cleaned up orphan uploaded backup file after DB failure', { path: req.file.path });
        } catch (unlinkErr) {
          logger.error('Failed to clean up orphan uploaded backup file', { path: req.file.path, error: unlinkErr.message });
        }
      }
      throw dbError;
    }

    logger.info('Imported backup file for restore', {
      backupId: backup.id,
      fileName,
      userId: req.user?.id,
    });

    const redirectUrl = `/admin/backups/${backup.id}/restore`;

    if (isAjax) {
      return res.json({
        success: true,
        backupId: backup.id,
        redirectUrl,
      });
    }

    return res.redirect(redirectUrl);
  } catch (error) {
    logger.error('Failed to handle restore-from-file upload', {
      error: error.message,
      stack: error.stack,
      userId: req.user?.id,
    });

    if (req.file?.path && !backup) {
      try {
        await fs.unlink(req.file.path);
      } catch (unlinkErr) {
        // ignore if already removed
      }
    }

    const status = error.status || error.statusCode || 500;
    if (isAjax) {
      return res.status(status).json({
        success: false,
        message: error.message || 'Failed to process uploaded backup file.',
      });
    }

    res.status(status);
    return renderWithAdminLayout(res, 'admin/backups/restore-from-file', {
      title: 'Restore from Backup File',
      pageTitle: 'Restore from Backup File',
      error: error.message || 'Failed to process uploaded backup file.',
    });
  }
}

/**
 * GET /admin/backups/:id
 * Show backup details
 */
export async function showBackupDetails(req, res, next) {
  try {
    const { id } = req.params;

    const backup = await prisma.backupHistory.findUnique({
      where: { id },
      include: {
        triggeredBy: {
          select: {
            id: true,
            name: true,
            username: true,
            email: true,
          },
        },
      },
    });

    if (!backup) {
      return res.status(404).render('error', {
        message: 'Backup not found',
        status: 404,
      });
    }

    // Format backup for display
  const formattedBackup = {
    ...backup,
    status:
      backup.status === BACKUP_STATUS.IN_PROGRESS && backup.filePath
        ? BACKUP_STATUS.COMPLETED
        : backup.status,
    fileSize: backup.fileSize ? Number(backup.fileSize) : null,
      fileSizeFormatted: backup.fileSize ? formatBytes(Number(backup.fileSize)) : 'N/A',
      duration: backup.completedAt && backup.startedAt
        ? Math.round((new Date(backup.completedAt) - new Date(backup.startedAt)) / 1000)
        : null,
    };

    // Check if file exists
    let fileExists = false;
    if (backup.filePath) {
      try {
        await fs.access(backup.filePath);
        fileExists = true;
      } catch (error) {
        // File doesn't exist
      }
    }

    renderWithAdminLayout(res, 'admin/backups/show', {
      backup: formattedBackup,
      fileExists,
    });
  } catch (error) {
    logger.error('Failed to show backup details', {
      error: error.message,
      backupId: req.params.id,
    });
    next(error);
  }
}

/**
 * GET /admin/backups/:id/download
 * Download backup file
 */
export async function downloadBackup(req, res, next) {
  try {
    const { id } = req.params;

    const backup = await prisma.backupHistory.findUnique({
      where: { id },
    });

    if (!backup) {
      return res.status(404).json({
        success: false,
        message: 'Backup not found',
      });
    }

    if (!backup.filePath) {
      return res.status(404).json({
        success: false,
        message: 'Backup file path not set',
      });
    }

    // Check if file exists
    try {
      await fs.access(backup.filePath);
    } catch (error) {
      return res.status(404).json({
        success: false,
        message: 'Backup file not found on disk',
      });
    }

    // Get file stats
    const stats = await fs.stat(backup.filePath);

    // Set headers
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${backup.fileName}"`);
    res.setHeader('Content-Length', stats.size);

    // Stream file
    const fileStream = createReadStream(backup.filePath);

    fileStream.on('error', (error) => {
      logger.error('Error streaming backup file', {
        error: error.message,
        backupId: id,
      });
      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          message: 'Failed to download backup file',
        });
      }
    });

    fileStream.pipe(res);

    // Log download
    logger.info('Backup downloaded', {
      backupId: id,
      userId: req.user?.id,
      fileName: backup.fileName,
    });
  } catch (error) {
    logger.error('Failed to download backup', {
      error: error.message,
      backupId: req.params.id,
    });
    next(error);
  }
}

/**
 * POST /admin/backups/:id/validate
 * Validate backup integrity
 */
export async function validateBackupEndpoint(req, res, next) {
  try {
    const { id } = req.params;

    const result = await validateBackup(id);

    res.json({
      success: true,
      validation: result,
    });
  } catch (error) {
    logger.error('Failed to validate backup', {
      error: error.message,
      backupId: req.params.id,
    });

    res.status(500).json({
      success: false,
      message: `Validation failed: ${error.message}`,
    });
  }
}

/**
 * DELETE /admin/backups/:id
 * Delete backup
 */
export async function deleteBackupEndpoint(req, res, next) {
  try {
    const { id } = req.params;

    await deleteBackup(id);

    logger.info('Backup deleted', {
      backupId: id,
      userId: req.user?.id,
    });

    res.json({
      success: true,
      message: 'Backup deleted successfully',
    });
  } catch (error) {
    logger.error('Failed to delete backup', {
      error: error.message,
      backupId: req.params.id,
    });

    res.status(500).json({
      success: false,
      message: `Failed to delete backup: ${error.message}`,
    });
  }
}

/**
 * POST /admin/backups/cleanup
 * Cleanup old backups based on retention policy
 */
export async function cleanupBackups(req, res, next) {
  try {
    const result = await cleanupOldBackups();

    logger.info('Backup cleanup executed', {
      deletedCount: result.deletedCount,
      freedSpace: result.freedSpace,
      userId: req.user?.id,
    });

    res.json({
      success: true,
      message: 'Cleanup completed successfully',
      result: {
        deletedCount: result.deletedCount,
        freedSpace: formatBytes(result.freedSpace),
        remainingBackups: result.remainingBackups,
      },
    });
  } catch (error) {
    logger.error('Failed to cleanup backups', {
      error: error.message,
    });

    res.status(500).json({
      success: false,
      message: `Cleanup failed: ${error.message}`,
    });
  }
}

/**
 * GET /admin/backups/stats
 * Get backup statistics
 */
export async function getBackupStats(req, res, next) {
  try {
    const [
      totalBackups,
      completedBackups,
      failedBackups,
      totalSize,
      lastBackup,
    ] = await Promise.all([
      prisma.backupHistory.count(),
      prisma.backupHistory.count({
        where: { status: BACKUP_STATUS.COMPLETED },
      }),
      prisma.backupHistory.count({
        where: { status: BACKUP_STATUS.FAILED },
      }),
      prisma.backupHistory.aggregate({
        where: { status: BACKUP_STATUS.COMPLETED },
        _sum: { fileSize: true },
      }),
      prisma.backupHistory.findFirst({
        where: { status: BACKUP_STATUS.COMPLETED },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    res.json({
      success: true,
      stats: {
        totalBackups,
        completedBackups,
        failedBackups,
        totalSize: totalSize._sum.fileSize ? Number(totalSize._sum.fileSize) : 0,
        totalSizeFormatted: totalSize._sum.fileSize
          ? formatBytes(Number(totalSize._sum.fileSize))
          : '0 Bytes',
        lastBackup: lastBackup ? {
          id: lastBackup.id,
          createdAt: lastBackup.createdAt,
          type: lastBackup.backupType,
        } : null,
      },
    });
  } catch (error) {
    logger.error('Failed to get backup stats', {
      error: error.message,
    });

    res.status(500).json({
      success: false,
      message: 'Failed to get backup statistics',
    });
  }
}

export default {
  listBackups,
  showCreateForm,
  createBackup,
  showBackupDetails,
  downloadBackup,
  validateBackupEndpoint,
  deleteBackupEndpoint,
  cleanupBackups,
  getBackupStats,
};
