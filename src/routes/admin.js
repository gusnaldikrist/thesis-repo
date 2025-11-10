import fs from 'fs';

import { Router } from '../utils/http.js';
import { requireAdmin } from '../middleware/role.js';
import adminContext from '../middleware/adminContext.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { dashboard } from '../controllers/adminController.js';
import {
  index as thesisIndex,
  create as thesisCreate,
  store as thesisStore,
  edit as thesisEdit,
  update as thesisUpdate,
  destroy as thesisDestroy,
  files as thesisFiles,
  publish as thesisPublish,
  getKeywordsSuggestions
} from '../controllers/adminThesisController.js';
import {
  index as settingsIndex,
  updateBranding as settingsUpdateBranding,
  uploadBrandingLogo as settingsUploadBrandingLogo,
  updateContact as settingsUpdateContact,
  updateAbout as settingsUpdateAbout
} from '../controllers/settingsController.js';
import {
  index as facultyIndex,
  create as facultyCreate,
  store as facultyStore,
  edit as facultyEdit,
  update as facultyUpdate,
  destroy as facultyDestroy
} from '../controllers/facultyController.js';
import {
  index as departmentIndex,
  create as departmentCreate,
  store as departmentStore,
  edit as departmentEdit,
  update as departmentUpdate,
  destroy as departmentDestroy
} from '../controllers/departmentController.js';
import {
  index as lecturerIndex,
  create as lecturerCreate,
  store as lecturerStore,
  edit as lecturerEdit,
  update as lecturerUpdate,
  destroy as lecturerDestroy
} from '../controllers/lecturerController.js';
import {
  index as serviceIndex,
  create as serviceCreate,
  store as serviceStore,
  edit as serviceEdit,
  update as serviceUpdate,
  destroy as serviceDestroy
} from '../controllers/adminServiceController.js';
import {
  index as userIndex,
  create as userCreate,
  store as userStore,
  resetPassword as userResetPassword,
  toggleStatus as userToggleStatus
} from '../controllers/userController.js';
import {
  index as reviewIndex,
  show as reviewShow,
  downloadFile as reviewDownload,
  updateFileAccess as reviewUpdateFileAccess,
  bulkUpdateFileAccess as reviewBulkUpdateFileAccess,
  approve as reviewApprove,
  requestChanges as reviewRequestChanges,
  reject as reviewReject
} from '../controllers/reviewController.js';
import { index as statisticsIndex, exportReport as statisticsExport } from '../controllers/statisticsController.js';
import {
  report as embargoReport,
  releaseExpired as embargoReleaseExpired,
  releaseSingle as embargoReleaseSingle
} from '../controllers/embargoController.js';

const router = Router();

// MEDIUM PRIORITY FIX #6: Rate limiting for embargo bulk operations
const embargoReleaseLimit = createRateLimiter({
  windowMs: 5 * 60 * 1000, // 5 minutes
  limit: 3, // Max 3 requests per 5 minutes
  max: 3,
  message: 'Too many embargo release requests. Please wait before trying again.',
  standardHeaders: true,
  legacyHeaders: false
});

router.use('/admin', requireAdmin, adminContext);

router.get('/admin/dashboard', dashboard);
router.get('/admin/api/keywords', getKeywordsSuggestions);
router.get('/admin/theses/create', thesisCreate);
router.get('/admin/theses/:id/edit', thesisEdit);
router.post('/admin/theses', thesisStore);
router.put('/admin/theses/:id', thesisUpdate);
router.delete('/admin/theses/:id', thesisDestroy);
router.get('/admin/theses/:id/files', thesisFiles);
router.post('/admin/theses/:id/publish', thesisPublish);
router.get('/admin/theses', thesisIndex);
router.get('/admin/settings', settingsIndex);
router.post('/admin/settings/branding', (req, res, next) => {
  settingsUploadBrandingLogo(req, res, (error) => {
    if (error) {
      if (req?.session) {
        req.session.flash = {
          error: error.message || 'Failed to upload logo. Only PNG, JPG, or SVG files up to 5 MB are allowed.'
        };
      }

      if (req.file?.path) {
        fs.promises.unlink(req.file.path).catch(() => {});
      }

      return res.redirect('/admin/settings');
    }

    return settingsUpdateBranding(req, res, next);
  });
});
router.post('/admin/settings/contact', settingsUpdateContact);
router.post('/admin/settings/about', settingsUpdateAbout);
router.get('/admin/faculties', facultyIndex);
router.get('/admin/faculties/create', facultyCreate);
router.post('/admin/faculties', facultyStore);
router.get('/admin/faculties/:id/edit', facultyEdit);
router.put('/admin/faculties/:id', facultyUpdate);
router.delete('/admin/faculties/:id', facultyDestroy);
router.get('/admin/departments', departmentIndex);
router.get('/admin/departments/create', departmentCreate);
router.post('/admin/departments', departmentStore);
router.get('/admin/departments/:id/edit', departmentEdit);
router.put('/admin/departments/:id', departmentUpdate);
router.delete('/admin/departments/:id', departmentDestroy);
router.get('/admin/lecturers', lecturerIndex);
router.get('/admin/lecturers/create', lecturerCreate);
router.post('/admin/lecturers', lecturerStore);
router.get('/admin/lecturers/:id/edit', lecturerEdit);
router.put('/admin/lecturers/:id', lecturerUpdate);
router.delete('/admin/lecturers/:id', lecturerDestroy);
router.get('/admin/users', userIndex);
router.get('/admin/users/create', userCreate);
router.post('/admin/users', userStore);
router.post('/admin/users/:id/reset-password', userResetPassword);
router.post('/admin/users/:id/toggle-status', userToggleStatus);
router.get('/admin/review', reviewIndex);
router.get('/admin/review/:id', reviewShow);
router.post('/admin/review/:id/approve', reviewApprove);
router.post('/admin/review/:id/request-changes', reviewRequestChanges);
router.post('/admin/review/:id/reject', reviewReject);
router.post('/admin/review/:id/files/:fileId/embargo', reviewUpdateFileAccess);
router.post('/admin/review/:id/files/embargo', reviewBulkUpdateFileAccess);
router.get('/admin/review/:thesisId/download/:fileId', reviewDownload);
router.get('/admin/statistics', statisticsIndex);
router.get('/admin/statistics/export', statisticsExport);
router.get('/admin/embargo/report', embargoReport);
router.post('/admin/embargo/release-expired', embargoReleaseLimit, embargoReleaseExpired);
router.post('/admin/embargo/files/:fileId/release', embargoReleaseSingle);
router.get('/admin/services', serviceIndex);
router.get('/admin/services/create', serviceCreate);
router.post('/admin/services', serviceStore);
router.get('/admin/services/:id/edit', serviceEdit);
router.put('/admin/services/:id', serviceUpdate);
router.delete('/admin/services/:id', serviceDestroy);

export default router;
