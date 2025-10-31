import {
  getGlobalStats,
  fetchEventsForExport,
  isPrismaUnavailable,
  createEmptyGlobalStats
} from '../services/statsService.js';

const ADMIN_BREADCRUMBS = [
  { label: 'Dashboard', href: '/admin/dashboard' },
  { label: 'Statistics', href: '/admin/statistics' }
];

const renderWithAdminLayout = (res, view, payload = {}) => {
  const renderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  return renderer(
    view,
    {
      title: 'Repository Statistics',
      pageTitle: 'Statistics',
      breadcrumbs: ADMIN_BREADCRUMBS,
      ...payload
    },
    'layouts/admin'
  );
};

const respondWithJsonError = (res, statusCode, message) =>
  res.status(statusCode).json({ success: false, message });

const normalizeBoolean = (value) => {
  if (typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'string') {
    return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
  }

  return false;
};

const normalizeEventType = (value) => {
  if (!value) {
    return undefined;
  }

  const upper = String(value).toUpperCase();
  return ['VIEW', 'DOWNLOAD', 'METADATA_EXPORT'].includes(upper) ? upper : undefined;
};

const parseDate = (value) => {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const formatEventRecord = (event) => ({
  timestamp: event.createdAt ? new Date(event.createdAt).toISOString() : null,
  eventType: event.eventType,
  thesisId: event.thesisId,
  thesisTitle: event.thesis?.title || 'Unknown thesis',
  author: event.thesis?.authorName || '—',
  graduationYear: event.thesis?.graduationYear || null,
  faculty: event.thesis?.department?.faculty?.name || '—',
  facultyId: event.thesis?.department?.faculty?.id || null,
  department: event.thesis?.department?.name || '—',
  departmentId: event.thesis?.department?.id || null,
  fileType: event.file?.fileType || null,
  filename: event.file?.filename || null,
  ipHash: event.ipHash || '—',
  referer: event.referer || '',
  userAgent: event.userAgent || ''
});

const escapeCsv = (value) => {
  if (value == null) {
    return '';
  }

  const normalized = String(value).replace(/\r?\n|\r/g, ' ');
  if (/[",]/.test(normalized)) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }

  return normalized;
};

export const index = async (req, res, next) => {
  const forceRefresh = normalizeBoolean(req.query?.refresh);
  let warningMessage = null;
  let stats = createEmptyGlobalStats();

  try {
    stats = await getGlobalStats({ forceRefresh });
  } catch (error) {
    if (!isPrismaUnavailable(error)) {
      return next(error);
    }

    warningMessage = 'Statistics service is unavailable; displaying cached or empty data.';
  }

  return renderWithAdminLayout(
    res,
    'admin/statistics',
    {
      stats,
      warningMessage,
      filters: {
        format: req.query?.format || 'csv',
        start: req.query?.start || '',
        end: req.query?.end || '',
        type: req.query?.type || '',
        facultyId: req.query?.faculty || '',
        departmentId: req.query?.department || ''
      }
    }
  );
};

export const exportReport = async (req, res, next) => {
  const format = String(req.query?.format || 'csv').toLowerCase();
  if (!['csv', 'json'].includes(format)) {
    return respondWithJsonError(res, 400, 'Unsupported export format. Use csv or json.');
  }

  const startDate = parseDate(req.query?.start);
  const endDate = parseDate(req.query?.end);

  if (startDate && endDate && startDate > endDate) {
    return respondWithJsonError(res, 400, 'Start date must be before end date.');
  }

  const filters = {
    eventType: normalizeEventType(req.query?.type),
    startDate,
    endDate,
    facultyId: req.query?.faculty || undefined,
    departmentId: req.query?.department || undefined
  };

  let events;

  try {
    events = await fetchEventsForExport(filters);
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return respondWithJsonError(res, 503, 'Statistics service is unavailable.');
    }

    return next(error);
  }

  const records = events.map(formatEventRecord);

  if (format === 'json') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="statistics_${Date.now()}.json"`);
    return res.json({ success: true, count: records.length, data: records });
  }

  const headers = [
    'timestamp',
    'event_type',
    'thesis_id',
    'thesis_title',
    'author',
    'graduation_year',
    'faculty',
    'faculty_id',
    'department',
    'department_id',
    'file_type',
    'file_name',
    'ip_hash',
    'referer',
    'user_agent'
  ];

  const csvRows = [headers.join(',')];
  records.forEach((record) => {
    csvRows.push(
      [
        escapeCsv(record.timestamp),
        escapeCsv(record.eventType),
        escapeCsv(record.thesisId),
        escapeCsv(record.thesisTitle),
        escapeCsv(record.author),
        escapeCsv(record.graduationYear),
        escapeCsv(record.faculty),
        escapeCsv(record.facultyId),
        escapeCsv(record.department),
        escapeCsv(record.departmentId),
        escapeCsv(record.fileType),
        escapeCsv(record.filename),
        escapeCsv(record.ipHash),
        escapeCsv(record.referer),
        escapeCsv(record.userAgent)
      ].join(',')
    );
  });

  const csvContent = `\ufeff${csvRows.join('\n')}`;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="statistics_${Date.now()}.csv"`);
  res.send(csvContent);
  return null;
};

export default {
  index,
  exportReport
};
