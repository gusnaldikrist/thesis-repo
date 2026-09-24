import {
  restoreFromBackup,
  getBackupInfo,
  listAvailableBackups,
} from '../services/restore/restoreService.js';
import { rollbackToRestorePoint } from '../services/restore/databaseRestore.js';
import { rollbackFileRestore } from '../services/restore/fileRestore.js';
import prisma from '../config/database.js';
import { RestoreStatus } from '@prisma/client';
import { formatBytes } from '../config/backup.js';
import logger from '../utils/logger.js';
import path from 'path';
import crypto from 'crypto';

const renderWithAdminLayout = (res, view, payload = {}) => {
  return res.renderWithLayout(
    view,
    {
      title: 'Restore History',
      pageTitle: 'Restore Operations',
      breadcrumbs: payload.breadcrumbs !== undefined ? payload.breadcrumbs : [],
      formatBytes,
      ...payload,
    },
    'layouts/admin',
  );
};

// In-memory store for active restore operations
// Completed restores are persisted to the database (RestoreHistory)
const activeRestores = new Map();

/**
 * Access guard for GET /admin/restores/:id/status.
 *
 * A full restore replaces the users table mid-operation, so the session user id
 * may no longer resolve (passport.deserializeUser -> null -> redirect to /login).
 * To keep status polling alive, executeRestore issues an in-memory statusToken
 * that is validated here without touching the database. Never redirects.
 */
export function restoreStatusAccess(req, res, next) {
  // Session path: still-authenticated super admin
  if (req.isAuthenticated && req.isAuthenticated() && req.user?.role === 'SUPER_ADMIN') {
    return next();
  }

  // Token path: in-memory token issued when the restore was triggered
  const restore = activeRestores.get(req.params.id);
  const token = typeof req.query.statusToken === 'string' ? req.query.statusToken : '';
  if (
    restore?.statusToken &&
    token.length === restore.statusToken.length &&
    crypto.timingSafeEqual(Buffer.from(token), Buffer.from(restore.statusToken))
  ) {
    return next();
  }

  return res.status(401).json({ success: false, message: 'Unauthorized' });
}

// Exported for diagnostics/tests
export { activeRestores };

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

    renderWithAdminLayout(res, 'admin/backups/restore', {
      title: 'Restore from Backup',
      pageTitle: 'Restore from Backup',
      breadcrumbs: [],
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

    logger.info('Starting restore operation', {
      backupId: id,
      createRestorePoint,
      restoreDatabase,
      restoreFiles,
      userId: req.user?.id,
    });

    const startedAt = new Date();
    const restoreId = `restore-${Date.now()}`;
    // In-memory status token keeps status polling alive even after the users table is replaced mid-restore
    const statusToken = crypto.randomBytes(24).toString("base64url");

    // Track active restore in memory for fast status updates
    activeRestores.set(restoreId, {
      backupId: id,
      startedAt,
      status: 'IN_PROGRESS',
      userId: req.user?.id,
      statusToken,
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
      .then(async (result) => {
        const completedAt = new Date();

        // Update in-memory state
        const restore = activeRestores.get(restoreId);
        if (restore) {
          restore.status = 'COMPLETED';
          restore.completedAt = completedAt;
          restore.result = result;
        }

        // Validate user existence in restored database to prevent FK constraint error
        let validUserId = null;
        if (req.user?.id) {
          try {
            const userExists = await prisma.user.findUnique({
              where: { id: req.user.id },
              select: { id: true },
            });
            if (userExists) validUserId = req.user.id;
          } catch {
            validUserId = null;
          }
        }

        // Persist completion to database (create or update)
        prisma.restoreHistory
          .upsert({
            where: { id: restoreId },
            create: {
              id: restoreId,
              backupId: id,
              status: RestoreStatus.COMPLETED,
              restoreOptions: JSON.stringify({
                restoreDatabase,
                restoreFiles,
              }),
              createRestorePoint: createRestorePoint === 'true' || createRestorePoint === true,
              triggeredById: validUserId,
              startedAt,
              completedAt,
              errorMessage: null,
              dbRestored: restoreDatabase === 'true' || restoreDatabase === true,
              filesRestored: restoreFiles === 'true' || restoreFiles === true,
              dbRestorePointPath: result?.restorePoint?.databasePath || null,
              filesBackupPath: result?.restorePoint?.filesBackupPath || null,
            },
            update: {
              status: RestoreStatus.COMPLETED,
              completedAt,
              errorMessage: null,
              dbRestored: restoreDatabase === 'true' || restoreDatabase === true,
              filesRestored: restoreFiles === 'true' || restoreFiles === true,
              dbRestorePointPath: result?.restorePoint?.databasePath || null,
              filesBackupPath: result?.restorePoint?.filesBackupPath || null,
            },
          })
          .catch((error) => {
            logger.error('Failed to update restore history after completion', {
              error: error.message,
              restoreId,
            });
          });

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
      .catch(async (error) => {
        const completedAt = new Date();

        const restore = activeRestores.get(restoreId);
        if (restore) {
          restore.status = 'FAILED';
          restore.completedAt = completedAt;
          restore.error = error.message;
        }

        // Validate user existence in current/rolled-back database to prevent FK constraint error
        let validUserId = null;
        if (req.user?.id) {
          try {
            const userExists = await prisma.user.findUnique({
              where: { id: req.user.id },
              select: { id: true },
            });
            if (userExists) validUserId = req.user.id;
          } catch {
            validUserId = null;
          }
        }

        prisma.restoreHistory
          .upsert({
            where: { id: restoreId },
            create: {
              id: restoreId,
              backupId: id,
              status: RestoreStatus.FAILED,
              restoreOptions: JSON.stringify({
                restoreDatabase,
                restoreFiles,
              }),
              createRestorePoint: createRestorePoint === 'true' || createRestorePoint === true,
              triggeredById: validUserId,
              startedAt,
              completedAt,
              errorMessage: error.message,
              dbRestored: restoreDatabase === 'true' || restoreDatabase === true,
              filesRestored: restoreFiles === 'true' || restoreFiles === true,
            },
            update: {
              status: RestoreStatus.FAILED,
              completedAt,
              errorMessage: error.message,
            },
          })
          .catch((dbError) => {
            logger.error('Failed to update restore history after failure', {
              error: dbError.message,
              restoreId,
            });
          });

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
      statusToken,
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
 * List restore history (from database + active map)
 */
export async function listRestores(req, res, next) {
  try {
    const statusFilter = typeof req.query?.status === 'string' ? req.query.status : '';

    // Fetch history from database
    const allRestoresFromDb = await prisma.restoreHistory.findMany({
      where: statusFilter ? { status: statusFilter } : {},
      orderBy: { startedAt: 'desc' },
      include: {
        backup: true,
        triggeredBy: {
          select: {
            id: true,
            name: true,
            username: true,
          },
        },
      },
    });

    // Merge with any still-active operations in memory that might not yet be persisted
    const activeEntries = Array.from(activeRestores.entries()).map(([id, data]) => ({
      id,
      ...data,
      isActiveOnly: true,
    }));

    const allRestores = [
      ...allRestoresFromDb.map((r) => ({
        id: r.id,
        backupId: r.backupId,
        status: r.status,
        startedAt: r.startedAt,
        completedAt: r.completedAt,
        errorMessage: r.errorMessage,
        dbRestored: r.dbRestored,
        filesRestored: r.filesRestored,
        createRestorePoint: r.createRestorePoint,
        dbRestorePointPath: r.dbRestorePointPath,
        filesBackupPath: r.filesBackupPath,
        rolledBack: r.rolledBack,
        rolledBackAt: r.rolledBackAt,
        triggeredBy: r.triggeredBy,
        backup: r.backup,
      })),
      ...activeEntries.filter((a) => !allRestoresFromDb.some((r) => r.id === a.id)),
    ];

    // Stats based on DB
    const stats = {
      total: allRestores.length,
      successful: allRestores.filter((r) => r.status === 'COMPLETED').length,
      failed: allRestores.filter((r) => r.status === 'FAILED').length,
      inProgress: allRestores.filter((r) => r.status === 'IN_PROGRESS').length,
    };

    const limit = 50;
    const currentPage = 1;
    const totalPages = 1;
    const total = allRestores.length;

    renderWithAdminLayout(res, 'admin/restores/index', {
      restores: allRestores,
      breadcrumbs: [],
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

    // Try database first
    const restoreRecord = await prisma.restoreHistory.findUnique({
      where: { id },
      include: {
        backup: true,
        triggeredBy: {
          select: {
            id: true,
            name: true,
            username: true,
          },
        },
      },
    });

    // If not found in DB, fall back to in-memory map (very old or transient)
    const activeEntry = activeRestores.get(id);

    if (!restoreRecord && !activeEntry) {
      return res.status(404).render('error', {
        message: 'Restore operation not found',
        status: 404,
      });
    }

    const mergedRestore = restoreRecord
      ? {
          id: restoreRecord.id,
          backupId: restoreRecord.backupId,
          status: restoreRecord.status,
          startedAt: restoreRecord.startedAt,
          completedAt: restoreRecord.completedAt,
          errorMessage: restoreRecord.errorMessage,
          dbRestored: restoreRecord.dbRestored,
          filesRestored: restoreRecord.filesRestored,
          createRestorePoint: restoreRecord.createRestorePoint,
          dbRestorePointPath: restoreRecord.dbRestorePointPath,
          filesBackupPath: restoreRecord.filesBackupPath,
          rolledBack: restoreRecord.rolledBack,
          rolledBackAt: restoreRecord.rolledBackAt,
          triggeredBy: restoreRecord.triggeredBy,
          backup: restoreRecord.backup
            ? {
                ...restoreRecord.backup,
                fileSizeLabel: restoreRecord.backup.fileSize
                  ? formatBytes(Number(restoreRecord.backup.fileSize))
                  : 'N/A',
              }
            : null,
          ...activeEntry,
        }
      : {
          id,
          ...activeEntry,
        };

    renderWithAdminLayout(res, 'admin/restores/show', {
      restore: mergedRestore,
      backup: mergedRestore.backup || null,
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

    const now = new Date();

    // Update restore history status
    await prisma.restoreHistory.update({
      where: { id },
      data: {
        status: errors.length > 0 ? RestoreStatus.FAILED : RestoreStatus.ROLLED_BACK,
        rolledBack: errors.length === 0,
        rolledBackAt: now,
        rolledBackById: req.user?.id ?? null,
        errorMessage: errors.length > 0 ? errors.join('; ') : null,
      },
    });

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
