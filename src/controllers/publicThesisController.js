import prisma from '../config/database.js';
import { getThesisFileDefinition } from '../constants/thesisFiles.js';

const isPrismaUnavailable = (error) =>
  typeof error?.message === 'string' && error.message.includes('@prisma/client is not installed');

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

const toPublicPath = (filePath) => {
  if (!filePath) {
    return '';
  }

  if (filePath.startsWith('public')) {
    return `/${filePath.replace(/^public\/?/, '')}`;
  }

  return filePath.startsWith('/') ? filePath : `/${filePath}`;
};

const buildPublicFile = (file) => {
  const definition = getThesisFileDefinition(file.fileType) || {};
  const embargoUntilDate = file.embargoUntil ? new Date(file.embargoUntil) : null;
  const embargoUntilLabel = embargoUntilDate ? formatDate(embargoUntilDate) : null;
  const embargoActive =
    file.accessLevel === 'EMBARGOED' && embargoUntilDate ? embargoUntilDate > new Date() : false;

  const accessMeta = (() => {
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

  return {
    id: file.id,
    fileType: file.fileType,
    label: definition.label || file.fileType,
    required: Boolean(definition.required),
    filename: file.filename,
    size: file.fileSize || 0,
    sizeLabel: (() => {
      const bytes = Number(file.fileSize);
      if (!Number.isFinite(bytes) || bytes <= 0) {
        return '0 B';
      }

      const units = ['B', 'KB', 'MB', 'GB'];
      let size = bytes;
      let unitIndex = 0;

      while (size >= 1024 && unitIndex < units.length - 1) {
        size /= 1024;
        unitIndex += 1;
      }

      return `${size.toFixed(size >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
    })(),
    accessLevel: file.accessLevel,
    embargoUntil: embargoUntilLabel,
    embargoReason: file.embargoReason || null,
    publicAccess: accessMeta,
    publicDownloadAvailable: Boolean(accessMeta?.canDownload),
    url: toPublicPath(file.filePath)
  };
};

const formatThesis = (thesis) => ({
  id: thesis.id,
  title: thesis.title,
  titleEn: thesis.titleEn || null,
  authorName: thesis.authorName || thesis.submitter?.name || null,
  studentId: thesis.studentId || null,
  departmentName: thesis.department?.name || null,
  facultyName: thesis.department?.faculty?.name || null,
  publishedAtLabel: formatDate(thesis.publishedAt),
  abstractId: thesis.abstractId || null,
  abstractEn: thesis.abstractEn || null,
  keywords: String(thesis.keywords || '')
    .split(',')
    .map((keyword) => keyword.trim())
    .filter(Boolean),
  keywordsEn: String(thesis.keywordsEn || '')
    .split(',')
    .map((keyword) => keyword.trim())
    .filter(Boolean),
  files: Array.isArray(thesis.files) ? thesis.files.map(buildPublicFile) : []
});

export const show = async (req, res, next) => {
  const thesisId = req.params?.id;

  if (!thesisId) {
    return next();
  }

  try {
    const [thesis, totalApproved] = await Promise.all([
      prisma.thesis.findFirst({
        where: {
          id: thesisId,
          status: 'APPROVED'
        },
        include: {
          department: { include: { faculty: true } },
          submitter: true,
          files: {
            orderBy: { sequenceOrder: 'asc' }
          }
        }
      }),
      prisma.thesis.count({
        where: { status: 'APPROVED' }
      })
    ]);

    if (!thesis) {
      return res.status(404).render('error', {
        title: 'Thesis Not Found',
        message: "The requested thesis couldn't be found or isn't published yet.",
        statusCode: 404
      });
    }

    const formatted = formatThesis(thesis);
    const render =
      typeof res.renderWithLayout === 'function' ? res.renderWithLayout.bind(res) : res.render.bind(res);

    if (res.locals.publicStats) {
      res.locals.publicStats.totalTheses = totalApproved;
    } else {
      res.locals.publicStats = { totalTheses: totalApproved };
    }

    return render('public/thesis/show', {
      title: formatted.title,
      thesis: formatted
    });
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return res.status(503).render('error', {
        title: 'Service Unavailable',
        message: 'Database client is unavailable; thesis details cannot be loaded right now.',
        statusCode: 503
      });
    }

    return next(error);
  }
};

export default {
  show
};
