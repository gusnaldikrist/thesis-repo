import {
  restoreFromBackup,
  getBackupInfo,
  listAvailableBackups,
} from '../services/restore/restoreService.js';
import { rollbackToRestorePoint } from '../services/restore/databaseRestore.js';
import { rollbackFileRestore } from '../services/restore/fileRestore.js';
import { PrismaClient } from '@prisma/client';
import { formatBytes } from '../config/backup.js';
import logger from '../utils/logger.js';
import path from 'path';

const prisma = new PrismaClient();

const ADMIN_BREADCRUMBS = [
  { label: 'Dashboard', href: '/admin/dashboard' },
  { label: 'Backup & Restore', href: '/admin/backups' },
  { label: 'Restore History', href: '/admin/restores' },
];

const renderWithAdminLayout = (res, view, payload = {}) => {
  const renderer =
    typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  return renderer(
    view,
    {
      title: 'Restore History',
      pageTitle: 'Restore Operations',
      breadcrumbs: payload.breadcrumbs || ADMIN_BREADCRUMBS,
      ...payload,
    },
    'layouts/admin',
  );
};

// In-memory store for restore operations (could be moved to Redis)
const activeRestores = new Map();

/**
 * GET /admin/backups/:id/restore
 * Show restore confirmation page
 */
export async function showRestoreConfirmation(req, res, next) {
  try {
    const { id } = req.params;

    const backup = await getBackupInfo(id);

    if (!backup) {
      return res.status(404).render('error', {
        message: 'Backup not found',
        status: 404,
      });
    }

    if (backup.status !== 'COMPLETED') {
      return res.status(400).render('error', {
        message: 'Cannot restore from incomplete or failed backup',
        status: 400,
      });
    }

    // Format backup for display
    const formattedBackup = {
      ...backup,
      fileSizeFormatted: backup.fileSize ? formatBytes(backup.fileSize) : 'N/A',
    };

    res.render('admin/backups/restore', {
      backup: formattedBackup,
    });
  } catch (error) {
    logger.error('Failed to show restore confirmation', {
      error: error.message,
      backupId: req.params.id,
    });
    next(error);
  }
}

/**
 * POST /admin/backups/:id/restore/preview
 * Preview restore changes (dry-run)
 */
export async function previewRestore(req, res, next) {
  try {
    const { id } = req.params;
    const { restoreDatabase = true, restoreFiles = true } = req.body;

    logger.info('Starting restore preview', {
      backupId: id,
      restoreDatabase,
      restoreFiles,
    });

    const preview = await restoreFromBackup(id, {
      dryRun: true,
      restoreDatabase: restoreDatabase === 'true' || restoreDatabase === true,
      restoreFiles: restoreFiles === 'true' || restoreFiles === true,
      onProgress: (message, step, total) => {
        logger.info(`Preview progress [${step}/${total}]: ${message}`);
      },
    });

    res.json({
      success: true,
      preview,
    });
  } catch (error) {
    logger.error('Failed to preview restore', {
      error: error.message,
      backupId: req.params.id,
    });

    res.status(500).json({
      success: false,
      message: `Preview failed: ${error.message}`,
    });
  }
}

/**
 * POST /admin/backups/:id/restore
 * Execute restore operation
 */
export async function executeRestore(req, res, next) {
  try {
    const { id } = req.params;
    const {
      createRestorePoint = true,
      restoreDatabase = true,
      restoreFiles = true,
      confirmation,
    } = req.body;

    // Validate confirmation
    if (confirmation !== 'RESTORE') {
      return res.status(400).json({
        success: false,
        message: 'Invalid confirmation. Please type "RESTORE" to confirm.',
      });
    }

    // Check if another restore is in progress
    if (activeRestores.size > 0) {
      return res.status(409).json({
        success: false,
        message: 'Another restore operation is currently in progress. Please wait.',
      });
    }

    logger.info('Starting restore operation', {
      backupId: id,
      createRestorePoint,
      restoreDatabase,
      restoreFiles,
      userId: req.user?.id,
    });

    // Create restore tracking entry
    const restoreId = `restore-${Date.now()}`;
    activeRestores.set(restoreId, {
      backupId: id,
      startedAt: new Date(),
      status: 'IN_PROGRESS',
      userId: req.user?.id,
    });

    // Execute restore asynchronously
    const restorePromise = restoreFromBackup(id, {
      dryRun: false,
      createRestorePoint: createRestorePoint === 'true' || createRestorePoint === true,
      restoreDatabase: restoreDatabase === 'true' || restoreDatabase === true,
      restoreFiles: restoreFiles === 'true' || restoreFiles === true,
      onProgress: (message, step, total) => {
        logger.info(`Restore progress [${step}/${total}]: ${message}`);
        // Update active restore status
        const restore = activeRestores.get(restoreId);
        if (restore) {
          restore.lastMessage = message;
          restore.progress = { step, total };
        }
        // TODO: Send real-time updates via SSE or WebSocket
      },
    });

    // Handle completion
    restorePromise
      .then((result) => {
        const restore = activeRestores.get(restoreId);
        if (restore) {
          restore.status = 'COMPLETED';
          restore.completedAt = new Date();
          restore.result = result;
        }

        logger.info('Restore completed successfully', {
          backupId: id,
          restoreId,
          userId: req.user?.id,
        });

        // Remove from active restores after 5 minutes
        setTimeout(() => {
          activeRestores.delete(restoreId);
        }, 5 * 60 * 1000);
      })
      .catch((error) => {
        const restore = activeRestores.get(restoreId);
        if (restore) {
          restore.status = 'FAILED';
          restore.completedAt = new Date();
          restore.error = error.message;
        }

        logger.error('Restore failed', {
          backupId: id,
          restoreId,
          error: error.message,
          userId: req.user?.id,
        });

        // Remove from active restores after 5 minutes
        setTimeout(() => {
          activeRestores.delete(restoreId);
        }, 5 * 60 * 1000);
      });

    // Return immediately with restore ID
    res.json({
      success: true,
      message: 'Restore operation started',
      restoreId,
    });
  } catch (error) {
    logger.error('Failed to start restore', {
      error: error.message,
      backupId: req.params.id,
    });

    res.status(500).json({
      success: false,
      message: `Failed to start restore: ${error.message}`,
    });
  }
}

/**
 * GET /admin/restores/:id/status
 * Get restore operation status
 */
export async function getRestoreStatus(req, res, next) {
  try {
    const { id } = req.params;

    const restore = activeRestores.get(id);

    if (!restore) {
      return res.status(404).json({
        success: false,
        message: 'Restore operation not found or already completed',
      });
    }

    res.json({
      success: true,
      restore: {
        id,
        status: restore.status,
        startedAt: restore.startedAt,
        completedAt: restore.completedAt,
        lastMessage: restore.lastMessage,
        progress: restore.progress,
        error: restore.error,
        result: restore.result,
      },
    });
  } catch (error) {
    logger.error('Failed to get restore status', {
      error: error.message,
      restoreId: req.params.id,
    });

    res.status(500).json({
      success: false,
      message: 'Failed to get restore status',
    });
  }
}

/**
 * GET /admin/restores
 * List restore history (from active restores map)
 */
export async function listRestores(req, res, next) {
  try {
    const statusFilter = typeof req.query?.status === 'string' ? req.query.status : '';

    const allRestores = Array.from(activeRestores.entries()).map(([id, data]) => ({
      id,
      ...data,
    }));

    // Sort by startedAt descending
    allRestores.sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));

    const restores = statusFilter
      ? allRestores.filter((r) => r.status === statusFilter)
      : allRestores;

    const stats = {
      total: allRestores.length,
      successful: allRestores.filter((r) => r.status === 'COMPLETED').length,
      failed: allRestores.filter((r) => r.status === 'FAILED').length,
      inProgress: allRestores.filter((r) => r.status === 'IN_PROGRESS').length,
    };

    const limit = 50;
    const currentPage = 1;
    const totalPages = 1;
    const total = restores.length;

    renderWithAdminLayout(res, 'admin/restores/index', {
      restores,
      stats,
      filters: {
        status: statusFilter,
      },
      total,
      totalPages,
      currentPage,
      limit,
    });
  } catch (error) {
    logger.error('Failed to list restores', {
      error: error.message,
    });
    next(error);
  }
}

/**
 * GET /admin/restores/:id
 * Show restore operation details
 */
export async function showRestoreDetails(req, res, next) {
  try {
    const { id } = req.params;

    const restore = activeRestores.get(id);

    if (!restore) {
      return res.status(404).render('error', {
        message: 'Restore operation not found',
        status: 404,
      });
    }

    // Get backup info
    let backup = null;
    if (restore.backupId) {
      backup = await getBackupInfo(restore.backupId);
    }

    renderWithAdminLayout(res, 'admin/restores/show', {
      restore: {
        id,
        ...restore,
      },
      backup,
    });
  } catch (error) {
    logger.error('Failed to show restore details', {
      error: error.message,
      restoreId: req.params.id,
    });
    next(error);
  }
}

/**
 * POST /admin/restores/:id/rollback
 * Rollback a restore operation
 */
export async function rollbackRestore(req, res, next) {
  try {
    const { id } = req.params;
    const { dbRestorePointPath, filesBackupPath } = req.body;

    if (!dbRestorePointPath && !filesBackupPath) {
      return res.status(400).json({
        success: false,
        message: 'No restore point paths provided',
      });
    }

    logger.info('Starting restore rollback', {
      restoreId: id,
      dbRestorePointPath,
      filesBackupPath,
      userId: req.user?.id,
    });

    const errors = [];

    // Rollback database
    if (dbRestorePointPath) {
      try {
        await rollbackToRestorePoint(dbRestorePointPath);
        logger.info('Database rollback successful');
      } catch (error) {
        errors.push(`Database rollback failed: ${error.message}`);
        logger.error('Database rollback failed', { error: error.message });
      }
    }

    // Rollback files
    if (filesBackupPath) {
      try {
        const { UPLOAD_DIR } = await import('../config/backup.js');
        await rollbackFileRestore(filesBackupPath, UPLOAD_DIR);
        logger.info('Files rollback successful');
      } catch (error) {
        errors.push(`Files rollback failed: ${error.message}`);
        logger.error('Files rollback failed', { error: error.message });
      }
    }

    if (errors.length > 0) {
      return res.status(500).json({
        success: false,
        message: 'Rollback completed with errors',
        errors,
      });
    }

    res.json({
      success: true,
      message: 'Rollback completed successfully',
    });
  } catch (error) {
    logger.error('Failed to rollback restore', {
      error: error.message,
      restoreId: req.params.id,
    });

    res.status(500).json({
      success: false,
      message: `Rollback failed: ${error.message}`,
    });
  }
}

/**
 * GET /admin/backups/available
 * List available backups for restore
 */
export async function listAvailableBackupsForRestore(req, res, next) {
  try {
    const backups = await listAvailableBackups({
      status: 'COMPLETED',
    });

    // Format backups
    const formattedBackups = backups.map((backup) => ({
      ...backup,
      fileSizeFormatted: backup.fileSize ? formatBytes(backup.fileSize) : 'N/A',
    }));

    res.json({
      success: true,
      backups: formattedBackups,
    });
  } catch (error) {
    logger.error('Failed to list available backups', {
      error: error.message,
    });

    res.status(500).json({
      success: false,
      message: 'Failed to list available backups',
    });
  }
}

export default {
  showRestoreConfirmation,
  previewRestore,
  executeRestore,
  getRestoreStatus,
  listRestores,
  showRestoreDetails,
  rollbackRestore,
  listAvailableBackupsForRestore,
};
