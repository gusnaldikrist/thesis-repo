import fs from 'fs';

import { Router } from 'express';
import { requireAdmin, requireSuperAdmin } from '../middleware/role.js';
import { createRateLimiter, generalRateLimiter } from '../middleware/rateLimit.js';
import { verifyToken as csrfVerify, generateToken as csrfGenerate } from '../middleware/csrfProtection.js';
import { dashboard } from '../controllers/adminController.js';
import {
  isSetupRequired,
  showSetupPage,
  processSetup
} from '../controllers/setupController.js';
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
  index as faqIndex,
  create as faqCreate,
  store as faqStore,
  edit as faqEdit,
  update as faqUpdate,
  destroy as faqDestroy
} from '../controllers/adminFaqController.js';
import {
  index as userIndex,
  create as userCreate,
  store as userStore,
  resetPassword as userResetPassword,
  toggleStatus as userToggleStatus
} from '../controllers/userController.js';
import { index as statisticsIndex, exportReport as statisticsExport } from '../controllers/statisticsController.js';
import {
  report as embargoReport,
  releaseExpired as embargoReleaseExpired,
  releaseSingle as embargoReleaseSingle
} from '../controllers/embargoController.js';
import {
  index as methodIndex,
  create as methodCreate,
  store as methodStore,
  edit as methodEdit,
  update as methodUpdate,
  toggleStatus as methodToggleStatus
} from '../controllers/researchMethodController.js';
import {
  showChangePasswordForm,
  changePassword
} from '../controllers/passwordController.js';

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

// Rate limiting for sensitive password actions (reset and change)
const passwordActionLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 10, // Max 10 requests per 15 minutes
  max: 10,
  skip: () => process.env.NODE_ENV === 'test',
  message: 'Too many password requests. Please try again later.',
  standardHeaders: true,
  legacyHeaders: false
});

// Setup routes (no auth required) - must be before requireAdmin middleware
// Middleware to check if setup is needed and redirect accordingly
const setupCheckMiddleware = async (req, res, next) => {
  try {
    const setupRequired = await isSetupRequired();

    // If setup is required, only allow setup routes
    if (setupRequired) {
      if (req.path === '/admin/setup') {
        return next();
      }
      return res.redirect('/admin/setup');
    }

    // Setup complete - block access to setup page
    if (req.path === '/admin/setup') {
      return res.redirect('/admin/dashboard');
    }

    return next();
  } catch (error) {
    console.error('Setup check error:', error);
    return next();
  }
};

// Setup routes (before auth middleware)
router.get('/admin/setup', setupCheckMiddleware, csrfGenerate, showSetupPage);
router.post('/admin/setup', setupCheckMiddleware, csrfVerify, processSetup);

// Apply rate limiting, setup check and auth to all other admin routes
router.use('/admin', generalRateLimiter, setupCheckMiddleware, requireAdmin);

// Redirect /admin to /admin/dashboard
router.get('/admin', (req, res) => res.redirect('/admin/dashboard'));
router.get('/admin/dashboard', dashboard);
router.get('/admin/api/keywords', getKeywordsSuggestions);
router.get('/admin/theses/create', thesisCreate);
router.get('/admin/theses/:id/edit', thesisEdit);
router.post('/admin/theses', csrfVerify, thesisStore);
router.put('/admin/theses/:id', csrfVerify, thesisUpdate);
router.delete('/admin/theses/:id', csrfVerify, thesisDestroy);
router.get('/admin/theses/:id/files', thesisFiles);
router.post('/admin/theses/:id/publish', csrfVerify, thesisPublish);
router.get('/admin/theses', thesisIndex);

// Settings routes - SUPER_ADMIN only
router.get('/admin/settings', requireSuperAdmin, settingsIndex);
router.post('/admin/settings/branding', requireSuperAdmin, csrfVerify, (req, res, next) => {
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
router.post('/admin/settings/contact', requireSuperAdmin, csrfVerify, settingsUpdateContact);
router.post('/admin/settings/about', requireSuperAdmin, csrfVerify, settingsUpdateAbout);
router.get('/admin/faculties', facultyIndex);
router.get('/admin/faculties/create', facultyCreate);
router.post('/admin/faculties', csrfVerify, facultyStore);
router.get('/admin/faculties/:id/edit', facultyEdit);
router.put('/admin/faculties/:id', csrfVerify, facultyUpdate);
router.delete('/admin/faculties/:id', csrfVerify, facultyDestroy);
router.get('/admin/departments', departmentIndex);
router.get('/admin/departments/create', departmentCreate);
router.post('/admin/departments', csrfVerify, departmentStore);
router.get('/admin/departments/:id/edit', departmentEdit);
router.put('/admin/departments/:id', csrfVerify, departmentUpdate);
router.delete('/admin/departments/:id', csrfVerify, departmentDestroy);
router.get('/admin/lecturers', lecturerIndex);
router.get('/admin/lecturers/create', lecturerCreate);
router.post('/admin/lecturers', csrfVerify, lecturerStore);
router.get('/admin/lecturers/:id/edit', lecturerEdit);
router.put('/admin/lecturers/:id', csrfVerify, lecturerUpdate);
router.delete('/admin/lecturers/:id', csrfVerify, lecturerDestroy);
router.get('/admin/users', userIndex);
router.get('/admin/users/create', userCreate);
router.post('/admin/users', csrfVerify, userStore);
router.post('/admin/users/:id/reset-password', csrfVerify, passwordActionLimit, userResetPassword);
router.post('/admin/users/:id/toggle-status', csrfVerify, userToggleStatus);
router.get('/admin/statistics', statisticsIndex);
router.get('/admin/statistics/export', statisticsExport);
router.get('/admin/embargo/report', embargoReport);
router.post('/admin/embargo/release-expired', csrfVerify, embargoReleaseLimit, embargoReleaseExpired);
router.post('/admin/embargo/files/:fileId/release', csrfVerify, embargoReleaseSingle);
router.get('/admin/services', serviceIndex);
router.get('/admin/services/create', serviceCreate);
router.post('/admin/services', csrfVerify, serviceStore);
router.get('/admin/services/:id/edit', serviceEdit);
router.put('/admin/services/:id', csrfVerify, serviceUpdate);
router.delete('/admin/services/:id', csrfVerify, serviceDestroy);
router.get('/admin/faqs', faqIndex);
router.get('/admin/faqs/create', faqCreate);
router.post('/admin/faqs', csrfVerify, faqStore);
router.get('/admin/faqs/:id/edit', faqEdit);
router.put('/admin/faqs/:id', csrfVerify, faqUpdate);
router.post('/admin/faqs/:id/delete', csrfVerify, faqDestroy);
router.get('/admin/research-methods', methodIndex);
router.get('/admin/research-methods/create', methodCreate);
router.post('/admin/research-methods', csrfVerify, methodStore);
router.get('/admin/research-methods/:code/edit', methodEdit);
router.put('/admin/research-methods/:code', csrfVerify, methodUpdate);
router.post('/admin/research-methods/:code/toggle-status', csrfVerify, methodToggleStatus);

// Password change routes
router.get('/admin/password/change', showChangePasswordForm);
router.post('/admin/password/change', csrfVerify, passwordActionLimit, changePassword);

export default router;
