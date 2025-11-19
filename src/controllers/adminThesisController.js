import path from 'path';

import prisma from '../config/database.js';
import { MAX_FILE_SIZE, MAX_TOTAL_UPLOAD_SIZE } from '../constants/thesisFiles.js';
import { normalizeResearchMethod } from '../constants/researchMethods.js';
import { deleteFile } from '../utils/fileHandler.js';
import { sanitizeSearchQuery } from '../utils/inputSanitizer.js';

const THESIS_STATUSES = ['DRAFT', 'APPROVED'];
const sanitize = (value) => (typeof value === 'string' ? value.trim() : '');
const nullIfEmpty = (value) => {
  const sanitized = sanitize(value);
  return sanitized.length > 0 ? sanitized : null;
};

const parseGraduationYear = (value) => {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) {
    return null;
  }
  if (parsed < 1900 || parsed > 2100) {
    return null;
  }
  return parsed;
};

const parseOptionalDate = (value) => {
  const trimmed = sanitize(value);
  if (!trimmed) {
    return null;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed;
};

const buildLecturerOptions = (lecturers = []) =>
  lecturers.map((lecturer) => ({
    id: lecturer.id,
    name: lecturer.name,
    label: lecturer.department?.name ? `${lecturer.name} – ${lecturer.department.name}` : lecturer.name
  }));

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

const formatThesisFileRecord = (file) => {
  if (!file) {
    return null;
  }
  const relativePath = file.filePath?.startsWith('public')
    ? `/${file.filePath.replace(/^public\/?/, '')}`
    : file.filePath;

  return {
    id: file.id,
    label: file.label,
    isExternal: Boolean(file.isExternal),
    externalUrl: file.externalUrl || null,
    accessLevel: file.accessLevel || 'PUBLIC',
    embargoUntil: file.embargoUntil || null,
    embargoReason: file.embargoReason || null,
    fileType: file.fileType || 'OTHER',
    filename: file.originalFilename || file.filename,
    fileSize: file.fileSize || 0,
    mimeType: file.mimeType || null,
    url: file.isExternal ? file.externalUrl : relativePath,
    updatedAt: file.updatedAt || file.createdAt,
    sequenceOrder: file.sequenceOrder || 0,
    checksum: file.checksum || null
  };
};

const fetchFormOptions = async () => {
  const [faculties, lecturers, methods] = await Promise.all([
    prisma.faculty.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        code: true,
        departments: {
          where: { isActive: true },
          orderBy: { name: 'asc' },
          select: { id: true, name: true, code: true }
        }
      }
    }),
    prisma.lecturer.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      include: {
        department: {
          select: {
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

  const researchMethods = methods.map((method) => ({
    value: method.code,
    label: method.name || method.code
  }));

  return { faculties, lecturers: buildLecturerOptions(lecturers), researchMethods };
};

const buildThesisFormData = (payload = {}) => ({
  title: sanitize(payload?.title),
  titleEn: sanitize(payload?.titleEn),
  authorName: sanitize(payload?.authorName),
  studentId: sanitize(payload?.studentId),
  departmentId: sanitize(payload?.departmentId),
  researchMethod: sanitize(payload?.researchMethod).toUpperCase(),
  graduationYear: sanitize(payload?.graduationYear),
  defenseDate: sanitize(payload?.defenseDate),
  abstractId: sanitize(payload?.abstractId),
  abstractEn: sanitize(payload?.abstractEn),
  keywords: sanitize(payload?.keywords),
  keywordsEn: sanitize(payload?.keywordsEn),
  advisor1Id: sanitize(payload?.advisor1Id),
  advisor2Id: sanitize(payload?.advisor2Id),
  examiner1Id: sanitize(payload?.examiner1Id),
  examiner2Id: sanitize(payload?.examiner2Id),
  examiner3Id: sanitize(payload?.examiner3Id)
});

const mapThesisToFormData = (thesis) => ({
  title: thesis.title || '',
  titleEn: thesis.titleEn || '',
  authorName: thesis.authorName || '',
  studentId: thesis.studentId || '',
  departmentId: thesis.departmentId || '',
  researchMethod: thesis.researchMethodCode || '',
  graduationYear: thesis.graduationYear ? String(thesis.graduationYear) : '',
  defenseDate: thesis.defenseDate ? new Date(thesis.defenseDate).toISOString().slice(0, 10) : '',
  abstractId: thesis.abstractId || '',
  abstractEn: thesis.abstractEn || '',
  keywords: thesis.keywords || '',
  keywordsEn: thesis.keywordsEn || '',
  advisor1Id: thesis.advisor1Id || '',
  advisor2Id: thesis.advisor2Id || '',
  examiner1Id: thesis.examiner1Id || '',
  examiner2Id: thesis.examiner2Id || '',
  examiner3Id: thesis.examiner3Id || ''
});

const validateThesisForm = async (formData, { submitterId = null, requireSubmitter = false } = {}) => {
  const validationErrors = {};
  let normalizedMethod = null;
  const lecturerIds = [
    formData.advisor1Id,
    formData.advisor2Id,
    formData.examiner1Id,
    formData.examiner2Id,
    formData.examiner3Id
  ].filter(Boolean);

  if (!formData.title) {
    validationErrors.title = 'Title is required.';
  }
  if (!formData.authorName) {
    validationErrors.authorName = 'Author name is required.';
  }
  if (!formData.studentId) {
    validationErrors.studentId = 'Student ID is required.';
  } else if (!/^\d+$/.test(formData.studentId)) {
    validationErrors.studentId = 'Student ID must contain only digits.';
  }
  if (!formData.departmentId) {
    validationErrors.departmentId = 'Select a department.';
  }

  if (requireSubmitter && !submitterId) {
    validationErrors.submitterId = 'Unable to identify the submitting administrator. Please sign in again.';
  }

  if (!formData.abstractId) {
    validationErrors.abstractId = 'Indonesian abstract is required.';
  } else if (formData.abstractId.length > 2000) {
    validationErrors.abstractId = 'Indonesian abstract must not exceed 2000 characters.';
  }

  if (formData.abstractEn && formData.abstractEn.length > 2000) {
    validationErrors.abstractEn = 'English abstract must not exceed 2000 characters.';
  }

  if (!formData.keywords) {
    validationErrors.keywords = 'Indonesian keywords are required.';
  } else if (formData.keywords.length > 500) {
    validationErrors.keywords = 'Indonesian keywords must be 500 characters or fewer.';
  }

  if (formData.keywordsEn && formData.keywordsEn.length > 500) {
    validationErrors.keywordsEn = 'English keywords must be 500 characters or fewer.';
  }

  const graduationYearValue = parseGraduationYear(formData.graduationYear);
  if (!formData.graduationYear) {
    validationErrors.graduationYear = 'Graduation year is required.';
  } else if (graduationYearValue === null) {
    validationErrors.graduationYear = 'Graduation year must be between 1900 and 2100.';
  }

  const defenseDateValue = formData.defenseDate ? parseOptionalDate(formData.defenseDate) : null;
  if (formData.defenseDate && !defenseDateValue) {
    validationErrors.defenseDate = 'Defense date must be a valid date.';
  }

  if (!formData.advisor1Id) {
    validationErrors.advisor1Id = 'Main advisor is required.';
  }

  if (lecturerIds.length > 0) {
    const seen = new Set();
    let hasDuplicate = false;
    lecturerIds.forEach((value) => {
      if (seen.has(value)) {
        hasDuplicate = true;
      }
      seen.add(value);
    });
    if (hasDuplicate) {
      validationErrors.lecturerAssignments = 'Each advisor and examiner must be unique.';
    }
  }

  let departmentRecord = null;
  let lecturerMap = new Map();

  if (!validationErrors.departmentId || lecturerIds.length || formData.researchMethod) {
    try {
      const lookups = [];

      if (formData.departmentId) {
        lookups.push(
          prisma.department.findUnique({
            where: { id: formData.departmentId },
            select: { id: true, isActive: true }
          })
        );
      } else {
        lookups.push(Promise.resolve(null));
      }

      if (lecturerIds.length) {
        lookups.push(
          prisma.lecturer.findMany({
            where: { id: { in: lecturerIds } },
            select: { id: true, isActive: true }
          })
        );
      }

      if (formData.researchMethod) {
        lookups.push(
          prisma.researchMethod.findUnique({
            where: { code: formData.researchMethod.toUpperCase() }
          })
        );
      } else {
        lookups.push(Promise.resolve(null));
      }

      const results = await Promise.all(lookups);
      [departmentRecord] = results;
      const lecturerResults = results[1] || [];
      const methodRecord = results[2] || null;
      lecturerMap = new Map(lecturerResults.map((lecturer) => [lecturer.id, lecturer]));

      if (!departmentRecord) {
        validationErrors.departmentId = 'Selected department could not be found.';
      } else if (!departmentRecord.isActive) {
        validationErrors.departmentId = 'Selected department is inactive.';
      }

      const ensureLecturer = (field, id, label) => {
        if (!id) {
          return;
        }
        const lecturer = lecturerMap.get(id);
        if (!lecturer) {
          validationErrors[field] = `${label} could not be found.`;
        } else if (!lecturer.isActive) {
          validationErrors[field] = `${label} is inactive.`;
        }
      };

      ensureLecturer('advisor1Id', formData.advisor1Id, 'Main advisor');
      ensureLecturer('advisor2Id', formData.advisor2Id, 'Co-advisor');
      ensureLecturer('examiner1Id', formData.examiner1Id, 'Examiner 1');
      ensureLecturer('examiner2Id', formData.examiner2Id, 'Examiner 2');
      ensureLecturer('examiner3Id', formData.examiner3Id, 'Examiner 3');

      if (!methodRecord || !methodRecord.isActive) {
        validationErrors.researchMethod = 'Select a valid research method.';
      } else {
        normalizedMethod = methodRecord.code;
      }
    } catch (error) {
      throw error;
    }
  }

  const isValid = Object.keys(validationErrors).length === 0;

  return {
    isValid,
    validationErrors,
    normalizedMethod,
    departmentRecord,
    graduationYearValue,
    defenseDateValue
  };
};

export const index = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  const rawStatus = typeof req.query?.status === 'string' ? req.query.status.toUpperCase() : '';
  const searchTerm = typeof req.query?.search === 'string' ? req.query.search.trim() : '';
  const page = parseInt(req.query.page, 10) || 1;
  const perPage = 10;
  const skip = (page - 1) * perPage;

  const where = {};

  if (rawStatus && THESIS_STATUSES.includes(rawStatus)) {
    where.status = rawStatus;
  }

  if (searchTerm) {
    // Sanitize search query to prevent injection and limit length
    const query = sanitizeSearchQuery(searchTerm, 200);
    if (query.length > 0) {
      where.OR = [
        { title: { contains: query, mode: 'insensitive' } },
        { authorName: { contains: query, mode: 'insensitive' } },
        { studentId: { contains: query, mode: 'insensitive' } },
        { submitter: { is: { name: { contains: query, mode: 'insensitive' } } } },
        { submitter: { is: { username: { contains: query, mode: 'insensitive' } } } },
        { submitter: { is: { email: { contains: query, mode: 'insensitive' } } } }
      ];
    }
  }

  try {
    const [theses, total, groupedStatuses] = await Promise.all([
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
        skip,
        take: perPage
      }),
      prisma.thesis.count({ where }),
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
    const totalPages = Math.ceil(total / perPage);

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
        totalTheses,
        pagination: {
          currentPage: page,
          totalPages,
          total,
          perPage,
          hasNext: page < totalPages,
          hasPrev: page > 1
        }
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
    const { faculties, lecturers, researchMethods } = await fetchFormOptions();

    return layoutRenderer(
      'admin/theses/create',
      {
        mode: 'create',
        title: 'Add Thesis',
        pageTitle: 'Add Thesis',
        breadcrumbs: [
          { label: 'Dashboard', href: '/admin/dashboard' },
          { label: 'Thesis Management', href: '/admin/theses' },
          { label: 'Add Thesis', href: '/admin/theses/create' }
        ],
        faculties,
        lecturers,
        researchMethods,
        validationErrors: {},
        formData: {
          title: '',
          titleEn: '',
          authorName: '',
          studentId: '',
          departmentId: '',
          graduationYear: '',
          defenseDate: '',
          researchMethod: '',
          abstractId: '',
          abstractEn: '',
          keywords: '',
          keywordsEn: '',
          advisor1Id: '',
          advisor2Id: '',
          examiner1Id: '',
          examiner2Id: '',
          examiner3Id: ''
        },
        formAction: '/admin/theses',
        formMethod: 'POST'
      },
      'layouts/admin'
    );
  } catch (error) {
    return next(error);
  }
};

export const store = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  const formData = buildThesisFormData(req.body);
  const submitterId = req.user?.id || null;
  let validation;
  try {
    validation = await validateThesisForm(formData, { submitterId, requireSubmitter: true });
  } catch (error) {
    return next(error);
  }

  if (!validation.isValid) {
    try {
      const { faculties, lecturers, researchMethods } = await fetchFormOptions();
      return layoutRenderer(
        'admin/theses/create',
        {
          mode: 'create',
          title: 'Add Thesis',
          pageTitle: 'Add Thesis',
          breadcrumbs: [
            { label: 'Dashboard', href: '/admin/dashboard' },
            { label: 'Thesis Management', href: '/admin/theses' },
            { label: 'Add Thesis', href: '/admin/theses/create' }
          ],
          faculties,
          lecturers,
          researchMethods,
          validationErrors: validation.validationErrors,
          formData,
          formAction: '/admin/theses',
          formMethod: 'POST'
        },
        'layouts/admin'
      );
    } catch (error) {
      return next(error);
    }
  }

  const thesisData = {
    title: formData.title,
    titleEn: nullIfEmpty(formData.titleEn),
    authorName: formData.authorName,
    studentId: formData.studentId,
    departmentId: validation.departmentRecord.id,
    submitterId,
    status: 'DRAFT',
    graduationYear: validation.graduationYearValue,
    defenseDate: validation.defenseDateValue,
    abstractId: nullIfEmpty(formData.abstractId),
    abstractEn: nullIfEmpty(formData.abstractEn),
    keywords: nullIfEmpty(formData.keywords),
    keywordsEn: nullIfEmpty(formData.keywordsEn),
    researchMethodCode: validation.normalizedMethod,
    advisor1Id: formData.advisor1Id || null,
    advisor2Id: formData.advisor2Id || null,
    examiner1Id: formData.examiner1Id || null,
    examiner2Id: formData.examiner2Id || null,
    examiner3Id: formData.examiner3Id || null
  };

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

    const formattedFiles = (thesis.files || [])
      .map((file) => formatThesisFileRecord(file))
      .filter(Boolean)
      .sort((a, b) => (a.sequenceOrder || 0) - (b.sequenceOrder || 0));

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
        files: formattedFiles,
        fileConfig: { maxFileSize: MAX_FILE_SIZE, maxTotalSize: MAX_TOTAL_UPLOAD_SIZE }
      },
      'layouts/admin'
    );
  } catch (error) {
    return next(error);
  }
};

export const publish = async (req, res, next) => {
  const thesisId = sanitize(req.params?.id);

  if (!thesisId) {
    setFlashMessage(req, 'error', 'Invalid thesis identifier.');
    return res.redirect('/admin/theses');
  }

  try {
    const thesis = await prisma.thesis.findUnique({
      where: { id: thesisId },
      select: {
        id: true,
        status: true,
        submittedAt: true,
        files: {
          select: {
            id: true,
            label: true,
            filePath: true,
            externalUrl: true,
            isExternal: true,
            accessLevel: true
          },
          orderBy: { sequenceOrder: 'asc' }
        }
      }
    });

    if (!thesis) {
      setFlashMessage(req, 'error', 'Requested thesis could not be found.');
      return res.redirect('/admin/theses');
    }

    const files = thesis.files || [];
    const isRepublish = thesis.status === 'APPROVED';
    if (!files.length) {
      setFlashMessage(req, 'error', 'Upload at least one thesis document before publishing.');
      return res.redirect(`/admin/theses/${thesisId}/files`);
    }

    const invalidFiles = files.filter((file) => {
      const labelMissing = !file.label || !file.label.trim();
      const hasBinary = !file.isExternal && file.filePath;
      const externalValid = file.isExternal && file.externalUrl;
      const hasSource = hasBinary || externalValid;
      const accessLevel = (file.accessLevel || '').toUpperCase();
      const validAccess = accessLevel === 'PUBLIC' || accessLevel === 'RESTRICTED';
      return labelMissing || !hasSource || !validAccess;
    });

    if (invalidFiles.length) {
      const sample = invalidFiles[0];
      const reason = !sample.label || !sample.label.trim()
        ? 'Some documents are missing a name.'
        : !sample.filePath && !sample.externalUrl
        ? 'Some documents have no associated file or link.'
        : 'Some documents do not have a valid access setting.';
      setFlashMessage(req, 'error', `${reason} Please review the documents before publishing.`);
      return res.redirect(`/admin/theses/${thesisId}/files`);
    }

    const now = new Date();
    const updatePayload = {
      status: 'APPROVED',
      reviewedAt: now,
      reviewedById: req.user?.id || null,
      publishedAt: now,
      reviewerNotes: null
    };

    if (!thesis.submittedAt) {
      updatePayload.submittedAt = now;
    }

    await prisma.thesis.update({
      where: { id: thesisId },
      data: updatePayload
    });

    const message = isRepublish
      ? 'Publication updated successfully. Changes are now visible to the public.'
      : 'Thesis published successfully.';
    setFlashMessage(req, 'success', message);

    // Invalidate cache asynchronously (non-blocking)
    import('../services/cacheService.js')
      .then(({ buildCacheKey, deleteCache }) => {
        const thesisCacheKey = buildCacheKey('thesis', thesisId);
        return deleteCache(thesisCacheKey);
      })
      .catch((cacheError) => {
        // eslint-disable-next-line no-console
        console.warn('Failed to invalidate thesis cache after publish:', cacheError);
      });
    return res.redirect(`/admin/theses/${thesisId}/files`);
  } catch (error) {
    return next(error);
  }
};

export const edit = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  const thesisId = sanitize(req.params?.id);

  if (!thesisId) {
    setFlashMessage(req, 'error', 'Invalid thesis identifier.');
    return res.redirect('/admin/theses');
  }

  try {
    const thesis = await prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        department: {
          select: {
            name: true,
            faculty: { select: { name: true } }
          }
        },
        submitter: {
          select: {
            name: true,
            username: true
          }
        }
      }
    });

    if (!thesis) {
      setFlashMessage(req, 'error', 'Requested thesis could not be found.');
      return res.redirect('/admin/theses');
    }

    const { faculties, lecturers, researchMethods } = await fetchFormOptions();
    const formData = mapThesisToFormData(thesis);

    return layoutRenderer(
      'admin/theses/create',
      {
        mode: 'edit',
        title: 'Edit Thesis',
        pageTitle: 'Edit Thesis',
        breadcrumbs: [
          { label: 'Dashboard', href: '/admin/dashboard' },
          { label: 'Thesis Management', href: '/admin/theses' },
          { label: thesis.title.length > 60 ? `${thesis.title.slice(0, 57)}…` : thesis.title, href: `/admin/theses/${thesisId}/edit` }
        ],
        faculties,
        lecturers,
        researchMethods,
        validationErrors: {},
        formData,
        formAction: `/admin/theses/${thesisId}`,
        formMethod: 'POST',
        formMethodOverride: 'PUT',
        thesisMeta: {
          id: thesis.id,
          title: thesis.title,
          status: thesis.status,
          submitter: thesis.submitter?.name || thesis.submitter?.username || null,
          department: thesis.department?.name || null,
          faculty: thesis.department?.faculty?.name || null
        }
      },
      'layouts/admin'
    );
  } catch (error) {
    return next(error);
  }
};

export const update = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  const thesisId = sanitize(req.params?.id);

  if (!thesisId) {
    setFlashMessage(req, 'error', 'Invalid thesis identifier.');
    return res.redirect('/admin/theses');
  }

  let thesis;
  try {
    thesis = await prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        department: {
          select: {
            name: true,
            faculty: { select: { name: true } }
          }
        },
        submitter: {
          select: {
            name: true,
            username: true
          }
        }
      }
    });
  } catch (error) {
    return next(error);
  }

  if (!thesis) {
    setFlashMessage(req, 'error', 'Requested thesis could not be found.');
    return res.redirect('/admin/theses');
  }

  const formData = buildThesisFormData(req.body);
  let validation;

  try {
    validation = await validateThesisForm(formData, { submitterId: thesis.submitterId, requireSubmitter: false });
  } catch (error) {
    return next(error);
  }

  if (!validation.isValid) {
    try {
      const { faculties, lecturers, researchMethods } = await fetchFormOptions();
      return layoutRenderer(
        'admin/theses/create',
        {
          mode: 'edit',
          title: 'Edit Thesis',
          pageTitle: 'Edit Thesis',
          breadcrumbs: [
            { label: 'Dashboard', href: '/admin/dashboard' },
            { label: 'Thesis Management', href: '/admin/theses' },
            { label: thesis.title.length > 60 ? `${thesis.title.slice(0, 57)}…` : thesis.title, href: `/admin/theses/${thesisId}/edit` }
          ],
          faculties,
          lecturers,
          researchMethods,
          validationErrors: validation.validationErrors,
          formData,
          formAction: `/admin/theses/${thesisId}`,
          formMethod: 'POST',
          formMethodOverride: 'PUT',
          thesisMeta: {
            id: thesis.id,
            title: thesis.title,
            status: thesis.status,
            submitter: thesis.submitter?.name || thesis.submitter?.username || null,
            department: thesis.department?.name || null,
            faculty: thesis.department?.faculty?.name || null
          }
        },
        'layouts/admin'
      );
    } catch (error) {
      return next(error);
    }
  }

  const updatePayload = {
    title: formData.title,
    titleEn: nullIfEmpty(formData.titleEn),
    authorName: formData.authorName,
    studentId: formData.studentId,
    departmentId: validation.departmentRecord.id,
    graduationYear: validation.graduationYearValue,
    defenseDate: validation.defenseDateValue,
    abstractId: nullIfEmpty(formData.abstractId),
    abstractEn: nullIfEmpty(formData.abstractEn),
    keywords: nullIfEmpty(formData.keywords),
    keywordsEn: nullIfEmpty(formData.keywordsEn),
    researchMethodCode: validation.normalizedMethod,
    advisor1Id: formData.advisor1Id || null,
    advisor2Id: formData.advisor2Id || null,
    examiner1Id: formData.examiner1Id || null,
    examiner2Id: formData.examiner2Id || null,
    examiner3Id: formData.examiner3Id || null
  };

  try {
    await prisma.thesis.update({
      where: { id: thesisId },
      data: updatePayload
    });

    setFlashMessage(req, 'success', 'Thesis updated successfully.');

    // Invalidate cache asynchronously (non-blocking)
    import('../services/cacheService.js')
      .then(({ buildCacheKey, deleteCache }) => {
        const thesisCacheKey = buildCacheKey('thesis', thesisId);
        return deleteCache(thesisCacheKey);
      })
      .catch((cacheError) => {
        // eslint-disable-next-line no-console
        console.warn('Failed to invalidate thesis cache after update:', cacheError);
      });
    return res.redirect(`/admin/theses/${thesisId}/edit`);
  } catch (error) {
    return next(error);
  }
};

export const destroy = async (req, res, next) => {
  const thesisId = sanitize(req.params?.id);

  if (!thesisId) {
    setFlashMessage(req, 'error', 'Invalid thesis identifier.');
    return res.redirect('/admin/theses');
  }

  try {
    const thesis = await prisma.thesis.findUnique({
      where: { id: thesisId },
      select: {
        id: true,
        title: true,
        files: {
          select: {
            id: true,
            filePath: true,
            isExternal: true
          }
        }
      }
    });

    if (!thesis) {
      setFlashMessage(req, 'error', 'Requested thesis could not be found.');
      return res.redirect('/admin/theses');
    }

    const localFilePaths = (thesis.files || [])
      .filter((file) => !file.isExternal && file.filePath)
      .map((file) => path.resolve(file.filePath));

    await prisma.$transaction(async (tx) => {
      await tx.statisticsLog.deleteMany({ where: { thesisId } });
      await tx.thesisFile.deleteMany({ where: { thesisId } });
      await tx.thesis.delete({ where: { id: thesisId } });
    });

    await Promise.all(
      localFilePaths.map(async (filePath) => {
        await deleteFile(filePath).catch(() => {});
      })
    );

    setFlashMessage(req, 'success', 'Thesis deleted successfully.');
    return res.redirect('/admin/theses');
  } catch (error) {
    return next(error);
  }
};

/**
 * Get unique keywords suggestions from existing theses
 * Returns array of unique keywords for autocomplete
 */
export const getKeywordsSuggestions = async (req, res, next) => {
  try {
    const { lang } = req.query;
    const field = lang === 'en' ? 'keywordsEn' : 'keywords';

    // Fetch all non-null keywords from database
    const theses = await prisma.thesis.findMany({
      where: {
        [field]: {
          not: null
        }
      },
      select: {
        [field]: true
      }
    });

    // Extract and process keywords
    const keywordsSet = new Set();

    theses.forEach((thesis) => {
      const keywordsString = thesis[field];
      if (keywordsString && typeof keywordsString === 'string') {
        // Split by comma, trim whitespace, lowercase for consistency
        const keywords = keywordsString
          .split(',')
          .map((kw) => kw.trim())
          .filter((kw) => kw.length > 0);

        keywords.forEach((kw) => {
          // Store lowercase version for deduplication
          const normalized = kw.toLowerCase();
          keywordsSet.add(normalized);
        });
      }
    });

    // Convert Set to Array and sort alphabetically
    const uniqueKeywords = Array.from(keywordsSet).sort((a, b) =>
      a.localeCompare(b, lang === 'en' ? 'en' : 'id')
    );

    return res.json(uniqueKeywords);
  } catch (error) {
    return next(error);
  }
};

export default {
  index,
  create,
  store,
  files,
  publish,
  edit,
  update,
  destroy,
  getKeywordsSuggestions
};
