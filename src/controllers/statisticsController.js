import prisma from '../config/database.js';
import {
  getGlobalStats,
  isPrismaUnavailable,
  createEmptyGlobalStats
} from '../services/statsService.js';
import { RESEARCH_METHOD_LABELS } from '../constants/researchMethods.js';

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

  let faculties = [];
  let departments = [];
  let methods = [];

  try {
    const [statsResult, facultyResult, departmentResult, methodResult] = await Promise.all([
      getGlobalStats({ forceRefresh }),
      prisma.faculty.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          departments: {
            where: { isActive: true },
            orderBy: { name: 'asc' },
            select: {
              id: true,
              name: true
            }
          }
        }
      }),
      prisma.department.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          faculty: {
            select: {
              id: true,
              name: true
            }
          }
        }
      }),
      prisma.researchMethod.findMany({
        where: { isActive: true },
        orderBy: [
          { isDefault: 'desc' },
          { sortOrder: 'asc' },
          { code: 'asc' }
        ],
        select: {
          code: true,
          name: true
        }
      })
    ]);

    stats = statsResult;
    faculties = facultyResult;
    departments = departmentResult;
    methods = methodResult;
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
      faculties,
      departments,
      researchMethods: methods.map((method) => ({
        value: method.code,
        label: method.name || method.code
      })),
      filters: {
        startYear: req.query?.startYear || '',
        endYear: req.query?.endYear || '',
        facultyId: req.query?.facultyId || '',
        departmentId: req.query?.departmentId || '',
        method: req.query?.method || ''
      }
    }
  );
};

export const exportReport = async (req, res, next) => {
  const format = String(req.query?.format || 'csv').toLowerCase();
  if (!['csv', 'json'].includes(format)) {
    return respondWithJsonError(res, 400, 'Unsupported export format. Use csv or json.');
  }

  const parseYear = (value) => {
    if (value == null || value === '') {
      return null;
    }
    const numeric = Number.parseInt(String(value), 10);
    return Number.isFinite(numeric) ? numeric : null;
  };

  const startYear = parseYear(req.query?.startYear);
  const endYear = parseYear(req.query?.endYear);
  if (startYear && endYear && startYear > endYear) {
    return respondWithJsonError(res, 400, 'Start year must be before or equal to end year.');
  }

  const facultyId = typeof req.query?.facultyId === 'string' && req.query.facultyId.trim() ? req.query.facultyId.trim() : null;
  const departmentId =
    typeof req.query?.departmentId === 'string' && req.query.departmentId.trim() ? req.query.departmentId.trim() : null;
  const method =
    typeof req.query?.method === 'string' && req.query.method.trim()
      ? req.query.method.trim().toUpperCase()
      : null;

  const where = {
    status: 'APPROVED',
    ...(startYear || endYear
      ? {
          graduationYear: {
            ...(startYear ? { gte: startYear } : {}),
            ...(endYear ? { lte: endYear } : {})
          }
        }
      : {}),
    ...(method ? { researchMethodCode: method } : {}),
    ...(departmentId ? { departmentId } : {}),
    ...(facultyId
      ? {
          department: {
            is: {
              facultyId
            }
          }
        }
      : {})
  };

  try {
    const theses = await prisma.thesis.findMany({
      where,
      orderBy: [
        { graduationYear: 'desc' },
        { title: 'asc' }
      ],
      select: {
        id: true,
        title: true,
        titleEn: true,
        status: true,
        authorName: true,
        studentId: true,
      graduationYear: true,
      defenseDate: true,
      researchMethodCode: true,
      viewCount: true,
      downloadCount: true,
      createdAt: true,
      submittedAt: true,
      publishedAt: true,
      updatedAt: true,
      abstractId: true,
      abstractEn: true,
      keywords: true,
      department: {
          select: {
            id: true,
            name: true,
            code: true,
            faculty: {
              select: {
                id: true,
                name: true,
                code: true
              }
            }
          }
        },
        advisor1: { select: { name: true } },
        advisor2: { select: { name: true } },
        examiner1: { select: { name: true } },
        examiner2: { select: { name: true } },
        examiner3: { select: { name: true } },
        submitter: {
          select: {
            id: true,
            name: true,
            username: true,
            email: true
          }
        }
      }
    });

    const methodLabel = (value) => RESEARCH_METHOD_LABELS[value] || value || 'Unspecified';

    const summarize = (items, getter) => {
      const counts = new Map();
      items.forEach((item) => {
        const key = getter(item) ?? 'Unspecified';
        counts.set(key, (counts.get(key) || 0) + 1);
      });
      return Array.from(counts.entries())
        .map(([group, count]) => ({ group, count }))
        .sort((a, b) => b.count - a.count);
    };

    const byYear = summarize(theses, (item) => item.graduationYear || 'Unspecified');
    const byMethod = summarize(theses, (item) => methodLabel(item.researchMethodCode));
    const byFaculty = summarize(theses, (item) => item.department?.faculty?.name || 'Unassigned');
    const byDepartment = summarize(theses, (item) => item.department?.name || 'Unassigned');

    const mapThesis = (item) => ({
      title: item.title,
      author: item.authorName,
      studentId: item.studentId,
      abstractId: item.abstractId || null,
      keywords: item.keywords || null,
      faculty: item.department?.faculty?.name || null,
      department: item.department?.name || null,
      graduationYear: item.graduationYear,
      researchMethod: item.researchMethodCode,
      researchMethodLabel: methodLabel(item.researchMethodCode),
      advisor1: item.advisor1?.name || null,
      advisor2: item.advisor2?.name || null,
      viewCount: item.viewCount || 0,
      downloadCount: item.downloadCount || 0
    });

    if (format === 'json') {
      return res.json({
        success: true,
        filters: {
          startYear,
          endYear,
          facultyId,
          departmentId,
          method
        },
        total: theses.length,
        theses: theses.map(mapThesis),
        summary: {
          byYear,
          byMethod,
          byFaculty,
          byDepartment
        }
      });
    }

    const headers = [
      'title',
      'author',
      'student_id',
      'abstract_id',
      'keywords',
      'faculty',
      'department',
      'graduation_year',
      'research_method',
      'research_method_label',
      'advisor_1',
      'advisor_2',
      'view_count',
      'download_count'
    ];

    const rows = [headers.join(',')];
    theses.forEach((item) => {
      const row = mapThesis(item);
      rows.push(
        [
          escapeCsv(row.title),
          escapeCsv(row.author),
          escapeCsv(row.studentId),
          escapeCsv(row.abstractId || ''),
          escapeCsv(row.keywords || ''),
          escapeCsv(row.faculty || ''),
          escapeCsv(row.department || ''),
          escapeCsv(row.graduationYear ?? ''),
          escapeCsv(row.researchMethod || ''),
          escapeCsv(row.researchMethodLabel || ''),
          escapeCsv(row.advisor1 || ''),
          escapeCsv(row.advisor2 || ''),
          escapeCsv(row.viewCount ?? 0),
          escapeCsv(row.downloadCount ?? 0)
        ].join(',')
      );
    });

    rows.push('', 'summary_category,summary_group,count');
    const appendSummary = (category, data) => {
      data.forEach((entry) => {
        rows.push([escapeCsv(category), escapeCsv(entry.group), escapeCsv(entry.count)].join(','));
      });
    };

    appendSummary('Graduation Year', byYear);
    appendSummary('Research Method', byMethod);
    appendSummary('Faculty', byFaculty);
    appendSummary('Department', byDepartment);

    const csvContent = `\ufeff${rows.join('\n')}`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="thesis_statistics_${Date.now()}.csv"`);
    return res.send(csvContent);
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return respondWithJsonError(res, 503, 'Statistics service is unavailable.');
    }

    return next(error);
  }
};

export default {
  index,
  exportReport
};
