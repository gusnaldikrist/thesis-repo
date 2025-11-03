import { getEmbargoedFiles, releaseEmbargoForFile } from '../services/embargoService.js';
import { getEmbargoScheduleInfo, triggerEmbargoRelease } from '../jobs/embargoJob.js';
import { getThesisFileDefinition } from '../constants/thesisFiles.js';

const BREADCRUMBS = [
  { label: 'Dashboard', href: '/admin/dashboard' },
  { label: 'Embargo Management', href: '/admin/embargo/report' }
];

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
  const renderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  return renderer(
    view,
    {
      title: 'Embargo Management',
      pageTitle: 'Embargo Management',
      breadcrumbs: BREADCRUMBS,
      ...payload
    },
    'layouts/admin'
  );
};

export const report = async (req, res, next) => {
  try {
    const records = await getEmbargoedFiles();
    const embargoedFiles = records.map(mapEmbargoRecord);
    const expiredCount = embargoedFiles.filter((file) => file.isExpired).length;
    const scheduleInfo = getEmbargoScheduleInfo();

    return renderWithLayout(res, 'admin/embargo-report', {
      embargoedFiles,
      summary: {
        total: embargoedFiles.length,
        expired: expiredCount,
        active: embargoedFiles.length - expiredCount,
        nextRunAt: scheduleInfo?.nextRunAt ? formatDateTime(scheduleInfo.nextRunAt) : null,
        lastRunAt: scheduleInfo?.lastRunAt ? formatDateTime(scheduleInfo.lastRunAt) : null,
        scheduleExpression: scheduleInfo?.expression || '1 0 * * *'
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

    if (releasedCount > 0) {
      setFlash(req, 'success', `Released ${releasedCount} embargoed file${releasedCount === 1 ? '' : 's'}.`);
    } else {
      setFlash(req, 'info', 'No embargoed files were eligible for release.');
    }

    return res.redirect('/admin/embargo/report');
  } catch (error) {
    setFlash(req, 'error', 'Failed to release embargoed files. Please try again later.');
    return next(error);
  }
};

export const releaseSingle = async (req, res, next) => {
  const { fileId } = req.params;

  try {
    const result = await releaseEmbargoForFile(fileId);

    if (result?.released) {
      setFlash(req, 'success', 'Embargo released for the selected file.');
    } else {
      setFlash(req, 'warning', 'The selected file is not currently embargoed or could not be released.');
    }

    return res.redirect('/admin/embargo/report');
  } catch (error) {
    setFlash(req, 'error', 'Failed to release the selected file.');
    return next(error);
  }
};

export default {
  report,
  releaseExpired,
  releaseSingle
};
