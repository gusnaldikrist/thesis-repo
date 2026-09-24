import express from 'express';
import { isAuthenticated } from '../middleware/auth.js';
import { requireSuperAdmin } from '../middleware/role.js';
import { verifyToken as csrfVerify } from '../middleware/csrfProtection.js';
import * as backupController from '../controllers/backupController.js';
import * as restoreController from '../controllers/restoreController.js';

const router = express.Router();

/**
 * GET /admin/restores/:id/status
 * Get restore operation status
 * Placed BEFORE authentication middleware so in-memory statusToken polling survives
 * mid-restore user table drops without getting 302 redirected to /login.
 */
router.get('/restores/:id/status', restoreController.restoreStatusAccess, restoreController.getRestoreStatus);

// Apply authentication and authorization middleware to all routes
router.use(isAuthenticated);
router.use(requireSuperAdmin);

// ponytail: enforce CSRF on all mutating backup/restore actions
router.use((req, res, next) => {
  if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method)) {
    return csrfVerify(req, res, next);
  }
  return next();
});

// ==================== BACKUP ROUTES ====================

/**
 * GET /admin/backups
 * List all backups
 */
router.get('/backups', backupController.listBackups);

/**
 * GET /admin/backups/create
 * Show backup creation form
 */
router.get('/backups/create', backupController.showCreateForm);

/**
 * GET /admin/backups/stats
 * Get backup statistics
 */
router.get('/backups/stats', backupController.getBackupStats);

/**
 * POST /admin/backups/create
 * Create a new backup
 */
router.post('/backups/create', backupController.createBackup);

/**
 * POST /admin/backups/cleanup
 * Cleanup old backups
 */
router.post('/backups/cleanup', backupController.cleanupBackups);

/**
 * GET /admin/backups/restore-from-file
 * Show form to restore from uploaded backup file
 */
router.get('/backups/restore-from-file', backupController.showUploadRestoreForm);

/**
 * POST /admin/backups/restore-from-file
 * Upload a backup file and start restore flow
 */
router.post(
  '/backups/restore-from-file',
  backupController.uploadBackupFile,
  backupController.handleUploadRestoreFromFile,
);

/**
 * GET /admin/backups/:id
 * Show backup details
 */
router.get('/backups/:id', backupController.showBackupDetails);

/**
 * GET /admin/backups/:id/download
 * Download backup file
 */
router.get('/backups/:id/download', backupController.downloadBackup);

/**
 * POST /admin/backups/:id/validate
 * Validate backup integrity
 */
router.post('/backups/:id/validate', backupController.validateBackupEndpoint);

/**
 * DELETE /admin/backups/:id
 * Delete backup
 */
router.delete('/backups/:id', backupController.deleteBackupEndpoint);

// ==================== RESTORE ROUTES ====================

/**
 * GET /admin/backups/available
 * List available backups for restore
 */
router.get('/backups/available', restoreController.listAvailableBackupsForRestore);

/**
 * GET /admin/backups/:id/restore
 * Show restore confirmation page
 */
router.get('/backups/:id/restore', restoreController.showRestoreConfirmation);

/**
 * POST /admin/backups/:id/restore/preview
 * Preview restore changes (dry-run)
 */
router.post('/backups/:id/restore/preview', restoreController.previewRestore);

/**
 * POST /admin/backups/:id/restore
 * Execute restore operation
 */
router.post('/backups/:id/restore', restoreController.executeRestore);

/**
 * GET /admin/restores
 * List restore history
 */
router.get('/restores', restoreController.listRestores);

/**
 * GET /admin/restores/:id
 * Show restore operation details
 */
router.get('/restores/:id', restoreController.showRestoreDetails);

/**
 * POST /admin/restores/:id/rollback
 * Rollback a restore operation
 */
router.post('/restores/:id/rollback', restoreController.rollbackRestore);

export default router;
