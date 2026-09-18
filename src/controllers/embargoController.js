import { z } from 'zod';
import { getEmbargoedFiles, releaseEmbargoForFile } from '../services/embargoService.js';
import { getEmbargoScheduleInfo, triggerEmbargoRelease } from '../jobs/embargoJob.js';
import { getThesisFileDefinition } from '../constants/thesisFiles.js';
import logger from '../utils/logger.js';

// Input validation schema for ThesisFile.id (string, e.g. cuid)
const fileIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(191);

// Audit logging helper
const logEmbargoAction = async (action, userId, metadata = {}) => {
  logger.info(`[EMBARGO] ${action}`, {
    userId: userId || null,
    resourceType: 'EMBARGO',
    timestamp: new Date().toISOString(),
    ...metadata
  });
};

const setFlash = (req, type, message) => {
  if (!req?.session || !type || !message) {
    return;
  }

  const existing = req.session.flash || {};
  req.session.flash = { ...existing, [type]: message };
};

const setImmediateFlash = (res, type, message) => {
  if (!res || !type || !message) {
    return;
  }

  const existing = res.locals?.flash || {};
  res.locals.flash = { ...existing, [type]: message };
};

const getTranslator = (req) => {
  if (typeof req?.t === 'function') {
    return req.t.bind(req);
  }
  return (key, fallback, vars = {}) => {
    let result = fallback || key;
    if (vars && typeof vars === 'object') {
      Object.entries(vars).forEach(([k, v]) => {
        result = result.replace(new RegExp(`\\{\\{\\s*${k}\\s*\\}}`, 'g'), String(v ?? ''));
      });
    }
    return result;
  };
};

const getLocale = (req) => {
  const lang = typeof req?.getLocale === 'function' ? req.getLocale() : (req?.query?.lang || 'id');
  return lang === 'en' ? 'en-GB' : 'id-ID';
};

const formatDate = (value, options = {}, locale = 'en-GB') => {
  if (!value) {
    return null;
  }

  try {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
      return null;
    }

    const formatter = new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      ...options
    });

    return formatter.format(date);
  } catch (error) {
    return null;
  }
};

const formatDateTime = (value, locale = 'en-GB') =>
  formatDate(value, {
    hour: '2-digit',
    minute: '2-digit'
  }, locale);

const calculateDaysRemaining = (embargoUntil) => {
  if (!embargoUntil) {
    return null;
  }

  const now = new Date();
  const target = embargoUntil instanceof Date ? embargoUntil : new Date(embargoUntil);

  if (Number.isNaN(target.getTime())) {
    return null;
  }

  const milliseconds = target.getTime() - now.getTime();
  return Math.max(0, Math.ceil(milliseconds / (1000 * 60 * 60 * 24)));
};

const mapEmbargoRecord = (record, locale = 'en-GB', t = (k, f) => f || k) => {
  const definition = getThesisFileDefinition(record.fileType) || {};
  const embargoUntil = record.embargoUntil ? new Date(record.embargoUntil) : null;
  const daysRemaining = calculateDaysRemaining(embargoUntil);

  return {
    id: record.id,
    thesisId: record.thesis?.id || null,
    thesisTitle: record.thesis?.title || t('admin.embargo.table.untitledThesis', 'Untitled Thesis'),
    thesisTitleEn: record.thesis?.titleEn || null,
    authorName: record.thesis?.authorName || null,
    studentId: record.thesis?.studentId || null,
    graduationYear: record.thesis?.graduationYear || null,
    department: record.thesis?.department?.name || null,
    faculty: record.thesis?.department?.faculty?.name || null,
    fileType: record.fileType,
    fileLabel: record.label || definition.label || record.fileType,
    embargoUntil,
    embargoUntilLabel: embargoUntil ? formatDate(embargoUntil, {}, locale) : t('admin.embargo.table.notSpecified', 'Not specified'),
    daysRemaining,
    embargoReason: record.embargoReason || null,
    isExpired: embargoUntil ? embargoUntil.getTime() <= Date.now() : false
  };
};

const renderWithLayout = (res, view, payload = {}, req) => {
  const t = getTranslator(req);
  return res.renderWithLayout(
    view,
    {
      title: t('admin.embargo.title', 'Embargo Management'),
      pageTitle: t('admin.embargo.title', 'Embargo Management'),
      breadcrumbs: [],
      ...payload
    },
    'layouts/admin'
  );
};

export const report = async (req, res, next) => {
  const searchTerm = typeof req.query?.search === 'string' ? req.query.search.trim() : '';
  const t = getTranslator(req);
  const locale = getLocale(req);

  try {
    const allRecords = await getEmbargoedFiles();
    const allEmbargoedFiles = allRecords.map((record) => mapEmbargoRecord(record, locale, t));
    const expiredCount = allEmbargoedFiles.filter((file) => file.isExpired).length;
    const scheduleInfo = getEmbargoScheduleInfo();

    let filteredFiles = allEmbargoedFiles;
    if (searchTerm) {
      const queryLower = searchTerm.toLowerCase();
      filteredFiles = allEmbargoedFiles.filter((file) => {
        const titleMatch = file.thesisTitle?.toLowerCase().includes(queryLower);
        const titleEnMatch = file.thesisTitleEn?.toLowerCase().includes(queryLower);
        const authorMatch = file.authorName?.toLowerCase().includes(queryLower);
        const studentIdMatch = file.studentId?.toLowerCase().includes(queryLower);
        const labelMatch = file.fileLabel?.toLowerCase().includes(queryLower);
        const deptMatch = file.department?.toLowerCase().includes(queryLower);
        return titleMatch || titleEnMatch || authorMatch || studentIdMatch || labelMatch || deptMatch;
      });
    }

    // Pagination
    const page = parseInt(req.query.page, 10) || 1;
    const perPage = 10;
    const total = filteredFiles.length;
    const totalPages = Math.ceil(total / perPage);
    const skip = (page - 1) * perPage;

    const embargoedFiles = filteredFiles.slice(skip, skip + perPage);

    return renderWithLayout(res, 'admin/embargo-report', {
      embargoedFiles,
      searchTerm,
      summary: {
        total: allEmbargoedFiles.length,
        expired: expiredCount,
        active: allEmbargoedFiles.length - expiredCount,
        nextRunAt: scheduleInfo?.nextRunAt ? formatDateTime(scheduleInfo.nextRunAt, locale) : null,
        lastRunAt: scheduleInfo?.lastRunAt ? formatDateTime(scheduleInfo.lastRunAt, locale) : null,
        scheduleExpression: scheduleInfo?.expression || '1 0 * * *'
      },
      pagination: {
        currentPage: page,
        perPage,
        total,
        totalPages,
        hasPrev: page > 1,
        hasNext: page < totalPages
      }
    }, req);
  } catch (error) {
    setImmediateFlash(res, 'error', t('admin.embargo.flash.loadError', 'Unable to load embargo information at this time.'));
    return next(error);
  }
};

export const releaseExpired = async (req, res, next) => {
  const t = getTranslator(req);
  try {
    const result = await triggerEmbargoRelease();
    const releasedCount = result?.releasedCount ?? 0;

    // Audit log
    await logEmbargoAction('EMBARGO_BULK_RELEASE', req.user?.id, {
      releasedCount,
      adminEmail: req.user?.email,
      adminRole: req.user?.role
    });

    if (releasedCount > 0) {
      setFlash(
        req,
        'success',
        t('admin.embargo.flash.bulkReleased', `Released ${releasedCount} embargoed file${releasedCount === 1 ? '' : 's'}.`, {
          count: releasedCount,
          plural: releasedCount === 1 ? '' : 's'
        })
      );
    } else {
      setFlash(req, 'info', t('admin.embargo.flash.noEligible', 'No embargoed files were eligible for release.'));
    }

    return res.redirect('/admin/embargo/report');
  } catch (error) {
    // Generic error message for security
    setFlash(req, 'error', t('admin.embargo.flash.error', 'An error occurred during the operation.'));
    console.error('[EMBARGO] Bulk release failed:', error);
    return next(error);
  }
};

export const releaseSingle = async (req, res, next) => {
  const t = getTranslator(req);
  const { fileId } = req.params;

  // CRITICAL FIX #2: Input validation
  const validation = fileIdSchema.safeParse(fileId);
  if (!validation.success) {
    setFlash(req, 'error', t('admin.embargo.flash.invalidId', 'Invalid file identifier.'));
    return res.redirect('/admin/embargo/report');
  }

  const validatedId = validation.data;

  try {
    const result = await releaseEmbargoForFile(validatedId);

    if (result?.released) {
      // Audit log
      await logEmbargoAction('EMBARGO_MANUAL_RELEASE', req.user?.id, {
        fileId: validatedId,
        adminEmail: req.user?.email,
        adminRole: req.user?.role
      });

      setFlash(req, 'success', t('admin.embargo.flash.singleReleased', 'Embargo released for the selected file.'));
    } else {
      // Generic message to avoid information disclosure
      setFlash(req, 'error', t('admin.embargo.flash.cannotComplete', 'The operation could not be completed.'));
    }

    return res.redirect('/admin/embargo/report');
  } catch (error) {
    // Generic error message for security
    setFlash(req, 'error', t('admin.embargo.flash.error', 'An error occurred during the operation.'));
    console.error('[EMBARGO] Single release failed:', error);
    return next(error);
  }
};

export default {
  report,
  releaseExpired,
  releaseSingle
};
