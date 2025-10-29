import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

import prisma from '../config/database.js';
import { getThesisFileDefinition, THESIS_FILE_DEFINITIONS } from '../constants/thesisFiles.js';
import { sanitizeBasename } from '../utils/fileHandler.js';

const isPrismaUnavailable = (error) =>
  typeof error?.message === 'string' && error.message.includes('@prisma/client is not installed');

const ACCESS_LEVELS = new Set(['PUBLIC', 'EMBARGOED', 'RESTRICTED']);
const MAX_EMBARGO_REASON_LENGTH = 1000;

const toIsoDate = (value) => {
  if (!value) {
    return null;
  }

  try {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
      return null;
    }

    return date.toISOString().slice(0, 10);
  } catch (error) {
    return null;
  }
};

const REVIEW_BREADCRUMBS = [
  { label: 'Dashboard', href: '/admin/dashboard' },
  { label: 'Review Queue', href: '/admin/review' }
];

const renderWithLayout = (res, view, payload = {}) => {
  const renderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  return renderer(
    view,
    {
      title: 'Review Queue',
      pageTitle: 'Review Queue',
      breadcrumbs: REVIEW_BREADCRUMBS,
      ...payload
    },
    'layouts/admin'
  );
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

const formatBytes = (bytes) => {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) {
    return '0 B';
  }

  const units = ['B', 'KB', 'MB', 'GB'];
  let size = value;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }

  return `${size.toFixed(size >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
};

const parseKeywords = (value) =>
  String(value || '')
    .split(',')
    .map((keyword) => keyword.trim())
    .filter(Boolean);

const formatContributor = (lecturer, role) =>
  lecturer
    ? {
        id: lecturer.id,
        name: lecturer.name,
        role,
        department: lecturer.department?.name || null
      }
    : null;

const formatThesisFiles = (files = []) =>
  files
    .map((file) => {
      const definition = getThesisFileDefinition(file.fileType) || {};
      const embargoUntilLabel = file.embargoUntil ? formatDate(file.embargoUntil) : null;
      const embargoUntilIso = toIsoDate(file.embargoUntil);
      const embargoActive =
        file.accessLevel === 'EMBARGOED' && file.embargoUntil ? new Date(file.embargoUntil) > new Date() : false;

      const publicAccess = (() => {
        if (file.accessLevel === 'PUBLIC') {
          return {
            status: 'PUBLIC',
            label: 'Open Access',
            message: 'Available for download',
            canDownload: true
          };
        }

        if (file.accessLevel === 'EMBARGOED') {
          if (embargoActive) {
            return {
              status: 'EMBARGOED_ACTIVE',
              label: 'Embargoed',
              message: embargoUntilLabel ? `Embargoed until ${embargoUntilLabel}` : 'Currently embargoed',
              canDownload: false
            };
          }

          return {
            status: 'EMBARGOED_EXPIRED',
            label: 'Embargo expired',
            message: 'Embargo period has ended; download available',
            canDownload: true
          };
        }

        return {
          status: 'RESTRICTED',
          label: 'Restricted',
          message: 'Access restricted to administrators',
          canDownload: false
        };
      })();

      const publicPath = file.filePath?.startsWith('public')
        ? `/${file.filePath.replace(/^public\/?/, '')}`
        : file.filePath?.startsWith('/')
        ? file.filePath
        : file.filePath
        ? `/${file.filePath}`
        : '';

      return {
        id: file.id,
        fileType: file.fileType,
        label: definition.label || file.fileType,
        required: Boolean(definition.required),
        filename: file.filename,
        originalFilename: file.originalFilename,
        size: file.fileSize,
        sizeLabel: formatBytes(file.fileSize),
        mimeType: file.mimeType,
        accessLevel: file.accessLevel,
        embargoUntil: embargoUntilLabel,
        embargoUntilLabel,
        embargoUntilRaw: embargoUntilIso,
        embargoActive,
        embargoReason: file.embargoReason || null,
        downloadCount: file.downloadCount || 0,
        checksum: file.checksum || null,
        sequence: file.sequenceOrder || definition.sequence || 0,
        url: publicPath,
        downloadUrl: `/admin/review/${file.thesisId}/download/${file.id}`,
        publicAccess,
        publicDownloadAvailable: Boolean(publicAccess?.canDownload)
      };
    })
    .sort((a, b) => a.sequence - b.sequence);

const sanitizeEmbargoReason = (value) => {
  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  return trimmed.slice(0, MAX_EMBARGO_REASON_LENGTH);
};

const parseEmbargoPayload = (payload = {}) => {
  const rawAccessLevel = typeof payload.accessLevel === 'string' ? payload.accessLevel.trim().toUpperCase() : '';

  if (!ACCESS_LEVELS.has(rawAccessLevel)) {
    const error = new Error('Invalid access level provided.');
    error.statusCode = 400;
    throw error;
  }

  let embargoUntil = null;
  let embargoReason = null;

  if (rawAccessLevel === 'EMBARGOED') {
    const rawDate = typeof payload.embargoUntil === 'string' ? payload.embargoUntil.trim() : '';

    if (!rawDate) {
      const error = new Error('Embargoed files require an embargo end date.');
      error.statusCode = 400;
      throw error;
    }

    const parsed = new Date(rawDate);

    if (Number.isNaN(parsed.getTime())) {
      const error = new Error('Invalid embargo date.');
      error.statusCode = 400;
      throw error;
    }

    const now = new Date();
    if (parsed <= now) {
      const error = new Error('Embargo date must be in the future.');
      error.statusCode = 400;
      throw error;
    }

    embargoUntil = parsed;
    embargoReason = sanitizeEmbargoReason(payload.embargoReason);
  }

  return {
    accessLevel: rawAccessLevel,
    embargoUntil,
    embargoReason: embargoReason || null
  };
};

const respondWithJsonError = (res, statusCode, message) =>
  res.status(statusCode).json({ success: false, error: message });

const computeValidationSummary = (thesis, advisors, keywords, files) => {
  const normalizedKeywords = Array.isArray(keywords) ? keywords : [];
  const advisorCount = Array.isArray(advisors) ? advisors.length : 0;
  const existingTypes = new Set((files || []).map((file) => file.fileType));

  const missingRequiredDefinitions = (THESIS_FILE_DEFINITIONS || []).filter(
    (definition) => definition.required && !existingTypes.has(definition.type)
  );

  const hasTitle = Boolean(String(thesis?.title || '').trim());
  const hasAuthor = Boolean(String(thesis?.authorName || '').trim());
  const hasStudentId = Boolean(String(thesis?.studentId || '').trim());
  const hasDepartment = Boolean(thesis?.departmentId);
  const hasAbstractId = Boolean(String(thesis?.abstractId || '').trim());
  const hasAbstractEn = Boolean(String(thesis?.abstractEn || '').trim());

  return {
    basicInfo: hasTitle && hasAuthor && hasStudentId && hasDepartment,
    abstracts: hasAbstractId && hasAbstractEn,
    keywords: normalizedKeywords.length > 0,
    advisors: advisorCount > 0,
    requiredFiles: missingRequiredDefinitions.length === 0,
    missingFiles: missingRequiredDefinitions.map((definition) => definition.label || definition.type)
  };
};

const formatThesisForIndex = (thesis) => ({
  id: thesis.id,
  title: thesis.title,
  submittedAt: thesis.submittedAt,
  submittedAtLabel: formatDateTime(thesis.submittedAt) || '—',
  submitterName: thesis.submitter?.name || thesis.authorName || 'Unknown Student',
  departmentName: thesis.department?.name || 'Unassigned Department',
  facultyName: thesis.department?.faculty?.name || null,
  filesCount: thesis._count?.files ?? 0,
  advisorNames: [thesis.advisor1?.name, thesis.advisor2?.name].filter(Boolean)
});

const buildShowBreadcrumbs = (thesis) => [
  ...REVIEW_BREADCRUMBS,
  { label: thesis.title?.length > 60 ? `${thesis.title.slice(0, 57)}…` : thesis.title, href: `/admin/review/${thesis.id}` }
];

const formatThesisForShow = (thesis) => {
  const advisors = [
    formatContributor(thesis.advisor1, 'Main Advisor'),
    formatContributor(thesis.advisor2, 'Co-Advisor')
  ].filter(Boolean);

  const examiners = [
    formatContributor(thesis.examiner1, 'Examiner 1'),
    formatContributor(thesis.examiner2, 'Examiner 2'),
    formatContributor(thesis.examiner3, 'Examiner 3')
  ].filter(Boolean);

  const keywords = parseKeywords(thesis.keywords);
  const files = formatThesisFiles(thesis.files || []);

  return {
    id: thesis.id,
    title: thesis.title,
    titleEn: thesis.titleEn || null,
    authorName: thesis.authorName,
    studentId: thesis.studentId,
    status: thesis.status,
    submittedAt: thesis.submittedAt,
    submittedAtLabel: formatDateTime(thesis.submittedAt) || '—',
    departmentName: thesis.department?.name || 'Unassigned Department',
    facultyName: thesis.department?.faculty?.name || null,
    graduationYear: thesis.graduationYear || null,
    defenseDateLabel: formatDate(thesis.defenseDate) || null,
    abstractId: thesis.abstractId || null,
    abstractEn: thesis.abstractEn || null,
    keywords,
    keywordsEn: parseKeywords(thesis.keywordsEn),
    reviewerNotes: thesis.reviewerNotes || null,
    submitter: thesis.submitter
      ? {
          id: thesis.submitter.id,
          username: thesis.submitter.username,
          name: thesis.submitter.name || thesis.submitter.username,
          email: thesis.submitter.email || null
        }
      : null,
    advisors,
    examiners,
    files,
    validation: computeValidationSummary(thesis, advisors, keywords, files)
  };
};

const MIN_REVIEW_NOTE_LENGTH = 50;

const ACTION_ERRORS = Object.freeze({
  NOT_FOUND: 'REVIEW_NOT_FOUND',
  INVALID_STATUS: 'REVIEW_INVALID_STATUS'
});

const applyImmediateFlash = (res, type, message) => {
  if (!res || !type || !message) {
    return;
  }

  res.locals = res.locals || {};
  const previous = res.locals.flash || {};
  res.locals.flash = { ...previous, [type]: message };
};

export const index = async (req, res, next) => {
  const filterDepartmentId = typeof req.query?.department === 'string' ? req.query.department.trim() : '';

  try {
    const [theses, departments] = await Promise.all([
      prisma.thesis.findMany({
        where: {
          status: 'PENDING',
          ...(filterDepartmentId ? { departmentId: filterDepartmentId } : {})
        },
        orderBy: { submittedAt: 'asc' },
        include: {
          department: { include: { faculty: true } },
          submitter: true,
          advisor1: true,
          advisor2: true,
          _count: { select: { files: true } }
        }
      }),
      prisma.department.findMany({
        where: { isActive: true },
        orderBy: [{ faculty: { name: 'asc' } }, { name: 'asc' }],
        include: { faculty: true }
      })
    ]);

    const pendingTheses = theses.map(formatThesisForIndex);
    const departmentOptions = departments.map((department) => ({
      id: department.id,
      name: department.name,
      facultyName: department.faculty?.name || 'Unassigned Faculty'
    }));

    return renderWithLayout(res, 'admin/review/index', {
      pageTitle: 'Review Queue',
      breadcrumbs: REVIEW_BREADCRUMBS,
      theses: pendingTheses,
      pendingCount: pendingTheses.length,
      departmentOptions,
      filterDepartmentId
    });
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      applyImmediateFlash(res, 'warning', 'Database client is unavailable; pending theses cannot be loaded.');
      return renderWithLayout(res, 'admin/review/index', {
        pageTitle: 'Review Queue',
        breadcrumbs: REVIEW_BREADCRUMBS,
        theses: [],
        pendingCount: 0,
        departmentOptions: [],
        filterDepartmentId
      });
    }

    return next(error);
  }
};

export const show = async (req, res, next) => {
  const thesisId = req.params?.id;

  try {
    const thesis = await prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        department: { include: { faculty: true } },
        submitter: true,
        advisor1: { include: { department: true } },
        advisor2: { include: { department: true } },
        examiner1: { include: { department: true } },
        examiner2: { include: { department: true } },
        examiner3: { include: { department: true } },
        files: {
          orderBy: { sequenceOrder: 'asc' }
        }
      }
    });

    if (!thesis) {
      applyImmediateFlash(res, 'error', 'The requested thesis could not be found.');
      return res.redirect('/admin/review');
    }

    const formatted = formatThesisForShow(thesis);
    const now = new Date();
    const defaultEmbargoDate = new Date(now.getTime());
    defaultEmbargoDate.setFullYear(defaultEmbargoDate.getFullYear() + 1);
    const embargoConfig = {
      thesisId,
      endpoints: {
        update: `/admin/review/${thesisId}/files/:fileId/embargo`,
        bulk: `/admin/review/${thesisId}/files/embargo`
      },
      minDate: toIsoDate(now),
      defaultDate: toIsoDate(defaultEmbargoDate)
    };

    return renderWithLayout(res, 'admin/review/show', {
      pageTitle: thesis.title,
      title: thesis.title,
      breadcrumbs: buildShowBreadcrumbs(thesis),
      thesis: formatted,
      embargoConfig
    });
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      applyImmediateFlash(res, 'warning', 'Database client is unavailable; thesis details cannot be loaded.');
      return res.redirect('/admin/review');
    }

    return next(error);
  }
};

const resolveStoredPath = (storedPath) => {
  if (!storedPath) {
    return null;
  }

  const normalized = storedPath.replace(/^\/+/, '');
  const absolute = path.resolve(process.cwd(), normalized);
  const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');

  if (!absolute.startsWith(uploadsDir)) {
    return null;
  }

  return absolute;
};

const computeIpHash = (req) => {
  const source =
    req.ip ||
    req.headers?.['x-forwarded-for'] ||
    req.connection?.remoteAddress ||
    req.socket?.remoteAddress ||
    req.connection?.socket?.remoteAddress ||
    '';

  if (!source) {
    return null;
  }

  try {
    return crypto.createHash('sha256').update(String(source)).digest('hex');
  } catch (error) {
    return null;
  }
};

const getUserAgent = (req) => {
  if (typeof req.get === 'function') {
    return req.get('user-agent') || null;
  }

  return req.headers?.['user-agent'] || null;
};

export const downloadFile = async (req, res, next) => {
  const { thesisId, fileId } = req.params || {};

  try {
    const file = await prisma.thesisFile.findFirst({
      where: { id: fileId, thesisId },
      include: { thesis: true }
    });

    if (!file) {
      applyImmediateFlash(res, 'error', 'The requested file could not be found.');
      return res.redirect('/admin/review');
    }

    const absolutePath = resolveStoredPath(file.filePath);

    if (!absolutePath) {
      applyImmediateFlash(res, 'error', 'Stored file path is invalid or outside the allowed directory.');
      return res.redirect(`/admin/review/${thesisId}`);
    }

    const exists = await fs.promises
      .access(absolutePath, fs.constants.R_OK)
      .then(() => true)
      .catch(() => false);

    if (!exists) {
      applyImmediateFlash(res, 'error', 'File is missing from storage.');
      return res.redirect(`/admin/review/${thesisId}`);
    }

    const stats = await fs.promises.stat(absolutePath);
    const filename = sanitizeBasename(file.originalFilename || file.filename || `${file.fileType}.pdf`, `${file.fileType}.pdf`);

    try {
      await prisma.$transaction(async (tx) => {
        await tx.statisticsLog.create({
          data: {
            thesisId,
            fileId,
            eventType: 'DOWNLOAD',
            ipHash: computeIpHash(req),
            userAgent: getUserAgent(req),
            referer: typeof req.get === 'function' ? req.get('referer') || null : req.headers?.referer || null
          }
        });

        await tx.thesisFile.update({
          where: { id: fileId },
          data: { downloadCount: { increment: 1 } }
        });

        await tx.thesis.update({
          where: { id: thesisId },
          data: { downloadCount: { increment: 1 } }
        });
      });
    } catch (loggingError) {
      if (!isPrismaUnavailable(loggingError)) {
        // Non-fatal logging error, surface it for visibility but continue with download
        // eslint-disable-next-line no-console
        console.warn('Failed to log download event:', loggingError);
      }
    }

    res.setHeader('Content-Type', file.mimeType || 'application/pdf');
    res.setHeader('Content-Length', stats.size);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    const stream = fs.createReadStream(absolutePath);
    stream.on('error', (error) => {
      stream.destroy();
      next(error);
    });
    return stream.pipe(res);
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      applyImmediateFlash(res, 'warning', 'Database client is unavailable; file downloads are disabled.');
      return res.redirect(`/admin/review/${thesisId}`);
    }

    return next(error);
  }
};

export const updateFileAccess = async (req, res, next) => {
  const thesisId = req.params?.id;
  const fileId = req.params?.fileId;

  if (!thesisId || !fileId) {
    return respondWithJsonError(res, 400, 'Invalid thesis or file identifier.');
  }

  let payload;
  try {
    payload = parseEmbargoPayload(req.body || {});
  } catch (error) {
    const statusCode = error?.statusCode || 400;
    return respondWithJsonError(res, statusCode, error.message || 'Invalid embargo payload.');
  }

  try {
    const updatedFile = await prisma.$transaction(async (tx) => {
      const existing = await tx.thesisFile.findFirst({
        where: { id: fileId, thesisId }
      });

      if (!existing) {
        const error = new Error('The requested file could not be found for this thesis.');
        error.statusCode = 404;
        throw error;
      }

      return tx.thesisFile.update({
        where: { id: fileId },
        data: {
          accessLevel: payload.accessLevel,
          embargoUntil: payload.embargoUntil,
          embargoReason: payload.accessLevel === 'EMBARGOED' ? payload.embargoReason : null
        }
      });
    });

    const [formatted] = formatThesisFiles([updatedFile]);
    return res.json({ success: true, file: formatted });
  } catch (error) {
    if (error?.statusCode === 404) {
      return respondWithJsonError(res, 404, 'The requested file could not be found for this thesis.');
    }

    if (error?.statusCode) {
      return respondWithJsonError(res, error.statusCode, error.message || 'Unable to update embargo settings.');
    }

    if (isPrismaUnavailable(error)) {
      return respondWithJsonError(
        res,
        503,
        'Database client is unavailable; embargo settings cannot be updated right now.'
      );
    }

    return next(error);
  }
};

export const bulkUpdateFileAccess = async (req, res, next) => {
  const thesisId = req.params?.id;

  if (!thesisId) {
    return respondWithJsonError(res, 400, 'Invalid thesis identifier.');
  }

  const body = { ...req.body };
  if (!body.accessLevel) {
    body.accessLevel = 'EMBARGOED';
  }

  let payload;
  try {
    payload = parseEmbargoPayload(body);
  } catch (error) {
    const statusCode = error?.statusCode || 400;
    return respondWithJsonError(res, statusCode, error.message || 'Invalid embargo payload.');
  }

  try {
    const updatedFiles = await prisma.$transaction(async (tx) => {
      const thesis = await tx.thesis.findUnique({
        where: { id: thesisId },
        select: { id: true }
      });

      if (!thesis) {
        const error = new Error('The requested thesis could not be found.');
        error.statusCode = 404;
        throw error;
      }

      await tx.thesisFile.updateMany({
        where: { thesisId },
        data: {
          accessLevel: payload.accessLevel,
          embargoUntil: payload.embargoUntil,
          embargoReason: payload.accessLevel === 'EMBARGOED' ? payload.embargoReason : null
        }
      });

      return tx.thesisFile.findMany({
        where: { thesisId },
        orderBy: { sequenceOrder: 'asc' }
      });
    });

    const formatted = formatThesisFiles(updatedFiles);
    return res.json({ success: true, files: formatted });
  } catch (error) {
    if (error?.statusCode === 404) {
      return respondWithJsonError(res, 404, 'The requested thesis could not be found.');
    }

    if (error?.statusCode) {
      return respondWithJsonError(res, error.statusCode, error.message || 'Unable to update embargo settings.');
    }

    if (isPrismaUnavailable(error)) {
      return respondWithJsonError(
        res,
        503,
        'Database client is unavailable; embargo settings cannot be updated right now.'
      );
    }

    return next(error);
  }
};

const handleReviewAction = async (req, res, next, options) => {
  const thesisId = req.params?.id;

  if (!thesisId) {
    applyImmediateFlash(res, 'error', 'Invalid thesis identifier.');
    return res.redirect('/admin/review');
  }

  const notesRaw = typeof req.body?.notes === 'string' ? req.body.notes.trim() : '';

  if (options.requireNotes && notesRaw.length < MIN_REVIEW_NOTE_LENGTH) {
    applyImmediateFlash(
      res,
      'error',
      `Reviewer notes must be at least ${MIN_REVIEW_NOTE_LENGTH} characters.`
    );
    return res.redirect(`/admin/review/${thesisId}`);
  }

  try {
    await prisma.$transaction(async (tx) => {
      const thesis = await tx.thesis.findUnique({
        where: { id: thesisId },
        select: { status: true }
      });

      if (!thesis) {
        const error = new Error('The requested thesis could not be found.');
        error.code = ACTION_ERRORS.NOT_FOUND;
        throw error;
      }

      if (thesis.status !== 'PENDING') {
        const error = new Error('Only theses awaiting review can be updated.');
        error.code = ACTION_ERRORS.INVALID_STATUS;
        throw error;
      }

      const now = new Date();
      const payload = {
        status: options.newStatus,
        reviewedBy: req.user?.id || null,
        reviewedAt: now
      };

      if (options.newStatus === 'APPROVED') {
        payload.publishedAt = now;
        payload.reviewerNotes = notesRaw ? notesRaw : null;
      } else if (options.requireNotes) {
        payload.reviewerNotes = notesRaw;
      } else if (options.clearNotes) {
        payload.reviewerNotes = null;
      }

      if (typeof options.mutation === 'function') {
        options.mutation(payload, { now });
      }

      await tx.thesis.update({
        where: { id: thesisId },
        data: payload
      });
    });

    applyImmediateFlash(res, 'success', options.successMessage);
    return res.redirect('/admin/review');
  } catch (error) {
    if (error?.code === ACTION_ERRORS.NOT_FOUND) {
      applyImmediateFlash(res, 'error', 'The requested thesis could not be found.');
      return res.redirect('/admin/review');
    }

    if (error?.code === ACTION_ERRORS.INVALID_STATUS) {
      applyImmediateFlash(res, 'error', 'Only pending theses can be updated.');
      return res.redirect(`/admin/review/${thesisId}`);
    }

    if (isPrismaUnavailable(error)) {
      applyImmediateFlash(res, 'warning', 'Database client is unavailable; review actions are disabled.');
      return res.redirect(`/admin/review/${thesisId}`);
    }

    return next(error);
  }
};

export const approve = (req, res, next) =>
  handleReviewAction(req, res, next, {
    newStatus: 'APPROVED',
    requireNotes: false,
    clearNotes: true,
    successMessage: 'Thesis approved and published.'
  });

export const requestChanges = (req, res, next) =>
  handleReviewAction(req, res, next, {
    newStatus: 'DRAFT',
    requireNotes: true,
    successMessage: 'Changes requested, student notified.',
    mutation: (payload) => {
      payload.publishedAt = null;
    }
  });

export const reject = (req, res, next) =>
  handleReviewAction(req, res, next, {
    newStatus: 'REJECTED',
    requireNotes: true,
    successMessage: 'Thesis rejected.',
    mutation: (payload) => {
      payload.publishedAt = null;
    }
  });

export default {
  index,
  show,
  downloadFile,
  updateFileAccess,
  bulkUpdateFileAccess,
  approve,
  requestChanges,
  reject
};
