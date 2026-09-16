import { z } from 'zod';
import { getEmbargoedFiles, releaseEmbargoForFile } from '../services/embargoService.js';
import { getEmbargoScheduleInfo, triggerEmbargoRelease } from '../jobs/embargoJob.js';
import { getThesisFileDefinition } from '../constants/thesisFiles.js';
import prisma from '../config/database.js';

// Input validation schema for ThesisFile.id (string, e.g. cuid)
const fileIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(191);

// Audit logging helper
const logEmbargoAction = async (action, userId, metadata = {}) => {
  try {
    if (!prisma?.auditLog?.create) {
      console.log('[AUDIT]', action, { userId, ...metadata });
      return;
    }

    await prisma.auditLog.create({
      data: {
        action,
        userId: userId || null,
        resourceType: 'EMBARGO',
        metadata: {
          timestamp: new Date().toISOString(),
          ...metadata
        }
      }
    });
  } catch (error) {
    // Log to console if audit table doesn't exist
    console.error('[AUDIT ERROR]', action, error.message);
  }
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

const formatDate = (value, options = {}) => {
  if (!value) {
    return null;
  }

  try {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
      return null;
    }

    const formatter = new Intl.DateTimeFormat('en-GB', {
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

const formatDateTime = (value) =>
  formatDate(value, {
    hour: '2-digit',
    minute: '2-digit'
  });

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

const mapEmbargoRecord = (record) => {
  const definition = getThesisFileDefinition(record.fileType) || {};
  const embargoUntil = record.embargoUntil ? new Date(record.embargoUntil) : null;
  const daysRemaining = calculateDaysRemaining(embargoUntil);

  return {
    id: record.id,
    thesisId: record.thesis?.id || null,
    thesisTitle: record.thesis?.title || 'Untitled Thesis',
    thesisTitleEn: record.thesis?.titleEn || null,
    authorName: record.thesis?.authorName || null,
    studentId: record.thesis?.studentId || null,
    graduationYear: record.thesis?.graduationYear || null,
    department: record.thesis?.department?.name || null,
    faculty: record.thesis?.department?.faculty?.name || null,
    fileType: record.fileType,
    fileLabel: record.label || definition.label || record.fileType,
    embargoUntil,
    embargoUntilLabel: embargoUntil ? formatDate(embargoUntil) : 'Not specified',
    daysRemaining,
    embargoReason: record.embargoReason || null,
    isExpired: embargoUntil ? embargoUntil.getTime() <= Date.now() : false
  };
};

const renderWithLayout = (res, view, payload = {}) => {
  return res.renderWithLayout(
    view,
    {
      title: 'Embargo Management',
      pageTitle: 'Embargo Management',
      breadcrumbs: [],
      ...payload
    },
    'layouts/admin'
  );
};

export const report = async (req, res, next) => {
  const searchTerm = typeof req.query?.search === 'string' ? req.query.search.trim() : '';

  try {
    const allRecords = await getEmbargoedFiles();
    const allEmbargoedFiles = allRecords.map(mapEmbargoRecord);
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
        nextRunAt: scheduleInfo?.nextRunAt ? formatDateTime(scheduleInfo.nextRunAt) : null,
        lastRunAt: scheduleInfo?.lastRunAt ? formatDateTime(scheduleInfo.lastRunAt) : null,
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
    });
  } catch (error) {
    setImmediateFlash(res, 'error', 'Unable to load embargo information at this time.');
    return next(error);
  }
};

export const releaseExpired = async (req, res, next) => {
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
      setFlash(req, 'success', `Released ${releasedCount} embargoed file${releasedCount === 1 ? '' : 's'}.`);
    } else {
      setFlash(req, 'info', 'No embargoed files were eligible for release.');
    }

    return res.redirect('/admin/embargo/report');
  } catch (error) {
    // Generic error message for security
    setFlash(req, 'error', 'An error occurred during the operation.');
    console.error('[EMBARGO] Bulk release failed:', error);
    return next(error);
  }
};

export const releaseSingle = async (req, res, next) => {
  const { fileId } = req.params;

  // CRITICAL FIX #2: Input validation
  const validation = fileIdSchema.safeParse(fileId);
  if (!validation.success) {
    setFlash(req, 'error', 'Invalid file identifier.');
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

      setFlash(req, 'success', 'Embargo released for the selected file.');
    } else {
      // Generic message to avoid information disclosure
      setFlash(req, 'error', 'The operation could not be completed.');
    }

    return res.redirect('/admin/embargo/report');
  } catch (error) {
    // Generic error message for security
    setFlash(req, 'error', 'An error occurred during the operation.');
    console.error('[EMBARGO] Single release failed:', error);
    return next(error);
  }
};

export default {
  report,
  releaseExpired,
  releaseSingle
};
