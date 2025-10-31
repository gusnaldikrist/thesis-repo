import prisma from '../config/database.js';
import { THESIS_FILE_DEFINITIONS } from '../constants/thesisFiles.js';

const THESIS_STATUSES = ['DRAFT', 'PENDING', 'APPROVED', 'REJECTED'];
const sanitize = (value) => (typeof value === 'string' ? value.trim() : '');
const nullIfEmpty = (value) => {
  const sanitized = sanitize(value);
  return sanitized.length > 0 ? sanitized : null;
};

const setFlashMessage = (req, type, message) => {
  if (!req.session) {
    return;
  }
  const existing = req.session.flash || {};
  req.session.flash = { ...existing, [type]: message };
};

const formatDateLabel = (value) => {
  if (!value) {
    return '—';
  }

  try {
    return new Date(value).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (error) {
    return '—';
  }
};

const formatStatusLabel = (status) => {
  if (!status) {
    return 'Unknown';
  }

  return status
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
};

const buildStatusOptions = () =>
  THESIS_STATUSES.map((status) => ({
    value: status,
    label: formatStatusLabel(status)
  }));

const fetchFormOptions = async () => {
  const [faculties, students] = await Promise.all([
    prisma.faculty.findMany({
      where: { isActive: true },
      include: {
        departments: {
          where: { isActive: true },
          select: { id: true, name: true, code: true },
          orderBy: { name: 'asc' }
        }
      },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, code: true, departments: true }
    }),
    prisma.user.findMany({
      where: { role: 'STUDENT', isActive: true },
      orderBy: [{ name: 'asc' }, { username: 'asc' }],
      select: {
        id: true,
        name: true,
        username: true,
        email: true
      }
    })
  ]);

  return { faculties, students };
};

export const index = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  const rawStatus = typeof req.query?.status === 'string' ? req.query.status.toUpperCase() : '';
  const searchTerm = typeof req.query?.search === 'string' ? req.query.search.trim() : '';

  const where = {};

  if (rawStatus && THESIS_STATUSES.includes(rawStatus)) {
    where.status = rawStatus;
  }

  if (searchTerm) {
    const query = searchTerm.replace(/\s+/g, ' ').trim();
    where.OR = [
      { title: { contains: query, mode: 'insensitive' } },
      { authorName: { contains: query, mode: 'insensitive' } },
      { studentId: { contains: query, mode: 'insensitive' } },
      { submitter: { is: { name: { contains: query, mode: 'insensitive' } } } },
      { submitter: { is: { username: { contains: query, mode: 'insensitive' } } } },
      { submitter: { is: { email: { contains: query, mode: 'insensitive' } } } }
    ];
  }

  try {
    const [theses, groupedStatuses] = await Promise.all([
      prisma.thesis.findMany({
        where,
        include: {
          department: {
            select: {
              name: true,
              faculty: {
                select: {
                  name: true
                }
              }
            }
          },
          submitter: {
            select: {
              name: true,
              username: true,
              email: true
            }
          }
        },
        orderBy: [
          { submittedAt: 'desc' },
          { updatedAt: 'desc' }
        ],
        take: 100
      }),
      prisma.thesis.groupBy({
        by: ['status'],
        _count: {
          status: true
        }
      })
    ]);

    const statusCounts = THESIS_STATUSES.map((status) => {
      const entry = groupedStatuses.find((group) => group.status === status);
      return {
        status,
        label: formatStatusLabel(status),
        count: entry?._count?.status ?? 0
      };
    });

    const formattedTheses = theses.map((thesis) => ({
      id: thesis.id,
      title: thesis.title,
      status: thesis.status,
      statusLabel: formatStatusLabel(thesis.status),
      authorName: thesis.authorName || 'Unknown Student',
      studentId: thesis.studentId || '—',
      submitterName: thesis.submitter?.name || thesis.submitter?.username || 'Unknown User',
      submitterEmail: thesis.submitter?.email || null,
      departmentName: thesis.department?.name || '—',
      facultyName: thesis.department?.faculty?.name || null,
      submittedAt: thesis.submittedAt,
      submittedAtLabel: formatDateLabel(thesis.submittedAt),
      updatedAtLabel: formatDateLabel(thesis.updatedAt),
      viewCount: thesis.viewCount ?? 0,
      downloadCount: thesis.downloadCount ?? 0
    }));

    const totalTheses = statusCounts.reduce((accumulator, entry) => accumulator + entry.count, 0);

    return layoutRenderer(
      'admin/theses/index',
      {
        title: 'Thesis Management',
        pageTitle: 'Thesis Management',
        breadcrumbs: [
          { label: 'Dashboard', href: '/admin/dashboard' },
          { label: 'Thesis Management', href: '/admin/theses' }
        ],
        statusOptions: statusCounts,
        filterStatus: THESIS_STATUSES.includes(rawStatus) ? rawStatus : '',
        searchTerm,
        theses: formattedTheses,
        totalTheses
      },
      'layouts/admin'
    );
  } catch (error) {
    return next(error);
  }
};

export const create = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  try {
    const { faculties, students } = await fetchFormOptions();

    return layoutRenderer(
      'admin/theses/create',
      {
        title: 'Add Thesis',
        pageTitle: 'Add Thesis',
        breadcrumbs: [
          { label: 'Dashboard', href: '/admin/dashboard' },
          { label: 'Thesis Management', href: '/admin/theses' },
          { label: 'Add Thesis', href: '/admin/theses/create' }
        ],
        statuses: buildStatusOptions(),
        faculties,
        students,
        validationErrors: {},
        formData: {
          title: '',
          titleEn: '',
          authorName: '',
          studentId: '',
          submitterId: '',
          departmentId: '',
          status: 'DRAFT',
          graduationYear: '',
          abstractId: '',
          abstractEn: '',
          keywords: '',
          keywordsEn: ''
        }
      },
      'layouts/admin'
    );
  } catch (error) {
    return next(error);
  }
};

export const store = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  const formData = {
    title: sanitize(req.body?.title),
    titleEn: sanitize(req.body?.titleEn),
    authorName: sanitize(req.body?.authorName),
    studentId: sanitize(req.body?.studentId),
    submitterId: sanitize(req.body?.submitterId),
    departmentId: sanitize(req.body?.departmentId),
    status: sanitize(req.body?.status).toUpperCase() || 'DRAFT',
    graduationYear: sanitize(req.body?.graduationYear),
    abstractId: sanitize(req.body?.abstractId),
    abstractEn: sanitize(req.body?.abstractEn),
    keywords: sanitize(req.body?.keywords),
    keywordsEn: sanitize(req.body?.keywordsEn)
  };

  const validationErrors = {};

  if (!formData.title) {
    validationErrors.title = 'Title is required.';
  }
  if (!formData.authorName) {
    validationErrors.authorName = 'Author name is required.';
  }
  if (!formData.studentId) {
    validationErrors.studentId = 'Student ID is required.';
  }
  if (!formData.submitterId) {
    validationErrors.submitterId = 'Please choose a student account.';
  }
  if (!formData.departmentId) {
    validationErrors.departmentId = 'Select a department.';
  }
  if (!THESIS_STATUSES.includes(formData.status)) {
    validationErrors.status = 'Invalid status selected.';
  }

  let graduationYearValue = null;
  if (formData.graduationYear) {
    const parsed = Number.parseInt(formData.graduationYear, 10);
    if (Number.isNaN(parsed) || parsed < 1900 || parsed > 2100) {
      validationErrors.graduationYear = 'Graduation year must be a valid year.';
    } else {
      graduationYearValue = parsed;
    }
  }

  let departmentRecord;
  let submitterRecord;

  if (Object.keys(validationErrors).length === 0) {
    try {
      [departmentRecord, submitterRecord] = await Promise.all([
        prisma.department.findUnique({
          where: { id: formData.departmentId },
          select: { id: true, isActive: true }
        }),
        prisma.user.findUnique({
          where: { id: formData.submitterId },
          select: { id: true, role: true, isActive: true }
        })
      ]);

      if (!departmentRecord) {
        validationErrors.departmentId = 'Selected department could not be found.';
      } else if (!departmentRecord.isActive) {
        validationErrors.departmentId = 'Selected department is inactive.';
      }

      if (!submitterRecord) {
        validationErrors.submitterId = 'Selected student account does not exist.';
      } else if (submitterRecord.role !== 'STUDENT') {
        validationErrors.submitterId = 'Only student accounts can own theses.';
      } else if (!submitterRecord.isActive) {
        validationErrors.submitterId = 'Selected student account is inactive.';
      }
    } catch (lookupError) {
      return next(lookupError);
    }
  }

  if (Object.keys(validationErrors).length > 0) {
    try {
      const { faculties, students } = await fetchFormOptions();
      return layoutRenderer(
        'admin/theses/create',
        {
          title: 'Add Thesis',
          pageTitle: 'Add Thesis',
          breadcrumbs: [
            { label: 'Dashboard', href: '/admin/dashboard' },
            { label: 'Thesis Management', href: '/admin/theses' },
            { label: 'Add Thesis', href: '/admin/theses/create' }
          ],
          statuses: buildStatusOptions(),
          faculties,
          students,
          validationErrors,
          formData
        },
        'layouts/admin'
      );
    } catch (error) {
      return next(error);
    }
  }

  const now = new Date();
  const thesisData = {
    title: formData.title,
    titleEn: nullIfEmpty(formData.titleEn),
    authorName: formData.authorName,
    studentId: formData.studentId,
    departmentId: departmentRecord.id,
    submitterId: submitterRecord.id,
    status: formData.status,
    graduationYear: graduationYearValue,
    abstractId: nullIfEmpty(formData.abstractId),
    abstractEn: nullIfEmpty(formData.abstractEn),
    keywords: nullIfEmpty(formData.keywords),
    keywordsEn: nullIfEmpty(formData.keywordsEn)
  };

  if (formData.status !== 'DRAFT') {
    thesisData.submittedAt = now;
  }
  if (formData.status === 'APPROVED') {
    thesisData.reviewedAt = now;
    thesisData.publishedAt = now;
  }
  if (formData.status === 'REJECTED') {
    thesisData.reviewedAt = now;
  }

  try {
    const createdThesis = await prisma.thesis.create({ data: thesisData });
    setFlashMessage(req, 'success', 'Thesis created successfully. You can now upload thesis files.');
    return res.redirect(`/admin/theses/${createdThesis.id}/files`);
  } catch (error) {
    return next(error);
  }
};

export const files = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  const thesisId = sanitize(req.params?.id);

  if (!thesisId) {
    return next();
  }

  try {
    const thesis = await prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        department: {
          select: {
            name: true,
            code: true,
            faculty: { select: { name: true } }
          }
        },
        submitter: {
          select: {
            name: true,
            username: true,
            email: true
          }
        },
        files: {
          orderBy: { sequenceOrder: 'asc' }
        }
      }
    });

    if (!thesis) {
      setFlashMessage(req, 'error', 'Requested thesis could not be found.');
      return res.redirect('/admin/theses');
    }

    const filesByType = thesis.files.reduce((acc, file) => {
      acc[file.fileType] = file;
      return acc;
    }, {});

    const fileDefinitions = THESIS_FILE_DEFINITIONS.map((definition) => {
      const current = filesByType[definition.type];
      return {
        ...definition,
        current:
          current && {
            id: current.id,
            filename: current.filename,
            originalFilename: current.originalFilename,
            fileSize: current.fileSize,
            accessLevel: current.accessLevel,
            downloadCount: current.downloadCount,
            updatedAt: current.updatedAt
          }
      };
    });

    const formattedThesis = {
      id: thesis.id,
      title: thesis.title,
      status: thesis.status,
      statusLabel: formatStatusLabel(thesis.status),
      authorName: thesis.authorName,
      studentId: thesis.studentId,
      department: thesis.department?.name || '—',
      faculty: thesis.department?.faculty?.name || '—',
      submitter: thesis.submitter?.name || thesis.submitter?.username || 'Unknown Student',
      submitterEmail: thesis.submitter?.email || null
    };

    return layoutRenderer(
      'admin/theses/files',
      {
        title: `Manage Files – ${formattedThesis.title}`,
        pageTitle: 'Manage Thesis Files',
        breadcrumbs: [
          { label: 'Dashboard', href: '/admin/dashboard' },
          { label: 'Thesis Management', href: '/admin/theses' },
          { label: 'Manage Files', href: `/admin/theses/${thesis.id}/files` }
        ],
        thesis: formattedThesis,
        fileDefinitions
      },
      'layouts/admin'
    );
  } catch (error) {
    return next(error);
  }
};

export default {
  index,
  create,
  store,
  files
};
