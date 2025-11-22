import prisma from '../config/database.js';
import { sanitizeSearchQuery } from '../utils/inputSanitizer.js';

const isPrismaUnavailable = (error) => typeof error?.message === 'string' && error.message.includes('@prisma/client is not installed');

const CITATION_NAME_REGEX = /^[^,]+,\s*[^,]+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;

const buildFormState = (source = {}) => ({
  nidn: typeof source.nidn === 'string' ? source.nidn : '',
  name: typeof source.name === 'string' ? source.name : '',
  displayName: typeof source.displayName === 'string' ? source.displayName : '',
  email: typeof source.email === 'string' ? source.email : '',
  departmentId: typeof source.departmentId === 'string' ? source.departmentId : ''
});

const persistFormState = (req, data) => {
  if (req?.session) {
    req.session.formData = buildFormState(data);
  }
};

const consumeFormState = (req, fallback = {}) => {
  const stored = req?.session?.formData;

  if (req?.session && 'formData' in req.session) {
    delete req.session.formData;
  }

  return buildFormState({ ...fallback, ...(stored || {}) });
};

const applyFlash = (req, type, message) => {
  if (!req?.session || !type || !message) {
    return;
  }

  const previous = req.session.flash || {};
  req.session.flash = { ...previous, [type]: message };
};

const applyImmediateFlash = (res, type, message) => {
  if (!res || !type || !message) {
    return;
  }

  res.locals = res.locals || {};
  const previous = res.locals.flash || {};
  res.locals.flash = { ...previous, [type]: message };
};

const sanitize = (value) => (typeof value === 'string' ? value.trim() : '');

const generateFallbackNidn = () => `LCT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

const LECTURER_BREADCRUMBS = [
  { label: 'Dashboard', href: '/admin/dashboard' },
  { label: 'Lecturers', href: '/admin/lecturers' }
];

const renderWithLayout = (res, view, payload = {}) => {
  const renderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  return renderer(
    view,
    {
      title: 'Lecturer Management',
      pageTitle: 'Lecturers',
      breadcrumbs: LECTURER_BREADCRUMBS,
      ...payload
    },
    'layouts/admin'
  );
};

const serializeLecturer = (lecturer) => ({
  id: lecturer.id,
  nidn: lecturer.nidn || '',
  name: lecturer.name,
  displayName: lecturer.displayName || '',
  email: lecturer.email || '',
  department: lecturer.department
    ? { id: lecturer.department.id, name: lecturer.department.name }
    : null,
  createdAt: lecturer.createdAt,
  updatedAt: lecturer.updatedAt
});

const loadDepartments = async () => {
  return prisma.department.findMany({
    where: { isActive: true },
    orderBy: { name: 'asc' },
    select: { id: true, name: true }
  });
};

const ensureDepartmentExists = async (departmentId) => {
  if (!departmentId) {
    return true;
  }

  const department = await prisma.department.findUnique({
    where: { id: departmentId },
    select: { id: true }
  });

  return Boolean(department);
};

const ensureUniqueIdentifiers = async ({ nidn, email, excludeId }) => {
  if (nidn) {
    const existingNidn = await prisma.lecturer.findFirst({
      where: {
        nidn,
        ...(excludeId ? { id: { not: excludeId } } : {})
      },
      select: { id: true }
    });

    if (existingNidn) {
      return 'A lecturer with the same NIDN already exists.';
    }
  }

  if (email) {
    const existingEmail = await prisma.lecturer.findFirst({
      where: {
        email,
        ...(excludeId ? { id: { not: excludeId } } : {})
      },
      select: { id: true }
    });

    if (existingEmail) {
      return 'A lecturer with the same email already exists.';
    }
  }

  return null;
};

export const index = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const perPage = 10;
    const skip = (page - 1) * perPage;
    const rawSearchQuery = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    // Sanitize search query to prevent injection
    const searchQuery = sanitizeSearchQuery(rawSearchQuery, 200);

    // Build where clause for search
    const whereClause =
      searchQuery.length > 0
        ? {
            OR: [
              { name: { contains: searchQuery, mode: 'insensitive' } },
              { displayName: { contains: searchQuery, mode: 'insensitive' } },
              { nidn: { contains: searchQuery, mode: 'insensitive' } },
              { email: { contains: searchQuery, mode: 'insensitive' } }
            ]
          }
        : {};

    const [lecturers, total] = await Promise.all([
      prisma.lecturer.findMany({
        where: whereClause,
        include: {
          department: { select: { id: true, name: true } }
        },
        orderBy: { name: 'asc' },
        skip,
        take: perPage
      }),
      prisma.lecturer.count({ where: whereClause })
    ]);

    const totalPages = Math.ceil(total / perPage);

    return renderWithLayout(res, 'admin/lecturers/index', {
      pageTitle: 'Lecturers',
      lecturers: lecturers.map(serializeLecturer),
      searchQuery,
      pagination: {
        currentPage: page,
        totalPages,
        total,
        perPage,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    });
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      applyImmediateFlash(
        res,
        'warning',
        'Database client is unavailable; lecturer data cannot be loaded in this environment.'
      );
      return renderWithLayout(res, 'admin/lecturers/index', {
        pageTitle: 'Lecturers',
        lecturers: [],
        searchQuery: '',
        pagination: { currentPage: 1, totalPages: 0, total: 0, perPage: 10, hasNext: false, hasPrev: false }
      });
    }

    return next(error);
  }
};

export const create = async (req, res, next) => {
  try {
    const departments = await loadDepartments();
    const formData = consumeFormState(req);

    return renderWithLayout(res, 'admin/lecturers/form', {
      title: 'Create Lecturer',
      pageTitle: 'Create Lecturer',
      breadcrumbs: [...LECTURER_BREADCRUMBS, { label: 'Create', href: '/admin/lecturers/create' }],
      formAction: '/admin/lecturers',
      formMethod: 'POST',
      submitLabel: 'Create Lecturer',
      departments,
      formData,
      methodOverride: null
    });
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      applyImmediateFlash(res, 'error', 'Database client is unavailable; lecturer form cannot be loaded.');
      return renderWithLayout(res, 'admin/lecturers/form', {
        title: 'Create Lecturer',
        pageTitle: 'Create Lecturer',
        breadcrumbs: [...LECTURER_BREADCRUMBS, { label: 'Create', href: '/admin/lecturers/create' }],
        formAction: '/admin/lecturers',
        formMethod: 'POST',
        submitLabel: 'Create Lecturer',
        departments: [],
        formData: consumeFormState(req),
        methodOverride: null
      });
    }

    return next(error);
  }
};

export const store = async (req, res, next) => {
  const formData = buildFormState(req.body);
  const nidn = sanitize(formData.nidn);
  const name = sanitize(formData.name);
  const displayName = sanitize(formData.displayName);
  const email = sanitize(formData.email);
  const departmentId = sanitize(formData.departmentId) || null;

  if (!name) {
    persistFormState(req, formData);
    applyFlash(req, 'error', 'Citation name is required.');
    return res.redirect('/admin/lecturers/create');
  }

  if (!displayName) {
    persistFormState(req, formData);
    applyFlash(req, 'error', 'Display name is required.');
    return res.redirect('/admin/lecturers/create');
  }

  if (!CITATION_NAME_REGEX.test(name)) {
    persistFormState(req, formData);
    applyFlash(req, 'error', 'Citation name must be in standard format: Last, First (example: Santoso, Budi).');
    return res.redirect('/admin/lecturers/create');
  }

  if (email && !EMAIL_REGEX.test(email)) {
    persistFormState(req, formData);
    applyFlash(req, 'error', 'Please provide a valid email address.');
    return res.redirect('/admin/lecturers/create');
  }

  try {
    const departmentIsValid = await ensureDepartmentExists(departmentId);

    if (!departmentIsValid) {
      persistFormState(req, formData);
      applyFlash(req, 'error', 'Selected department could not be found.');
      return res.redirect('/admin/lecturers/create');
    }

    const duplicateMessage = await ensureUniqueIdentifiers({ nidn, email });
    if (duplicateMessage) {
      persistFormState(req, formData);
      applyFlash(req, 'error', duplicateMessage);
      return res.redirect('/admin/lecturers/create');
    }

    await prisma.lecturer.create({
      data: {
        nidn: nidn || generateFallbackNidn(),
        name,
        displayName,
        email: email || null,
        departmentId
      }
    });

    applyFlash(req, 'success', 'Lecturer created successfully.');
    return res.redirect('/admin/lecturers');
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      persistFormState(req, formData);
      applyFlash(req, 'error', 'Database client is unavailable; the lecturer could not be saved.');
      return res.redirect('/admin/lecturers/create');
    }

    return next(error);
  }
};

export const edit = async (req, res, next) => {
  const { id } = req.params;

  try {
    const [lecturer, departments] = await Promise.all([
      prisma.lecturer.findUnique({
        where: { id },
        include: { department: { select: { id: true } } }
      }),
      loadDepartments()
    ]);

    if (!lecturer) {
      applyFlash(req, 'error', 'Lecturer not found.');
      return res.redirect('/admin/lecturers');
    }

    const formData = consumeFormState(req, {
      nidn: lecturer.nidn || '',
      name: lecturer.name || '',
      email: lecturer.email || '',
      departmentId: lecturer.department?.id || ''
    });

    return renderWithLayout(res, 'admin/lecturers/form', {
      title: 'Edit Lecturer',
      pageTitle: 'Edit Lecturer',
      breadcrumbs: [...LECTURER_BREADCRUMBS, { label: 'Edit', href: `/admin/lecturers/${lecturer.id}/edit` }],
      formAction: `/admin/lecturers/${lecturer.id}`,
      formMethod: 'POST',
      submitLabel: 'Update Lecturer',
      departments,
      formData,
      methodOverride: 'PUT'
    });
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      applyImmediateFlash(res, 'error', 'Database client is unavailable; lecturer form cannot be loaded.');
      return renderWithLayout(res, 'admin/lecturers/form', {
        title: 'Edit Lecturer',
        pageTitle: 'Edit Lecturer',
        breadcrumbs: [...LECTURER_BREADCRUMBS, { label: 'Edit', href: `/admin/lecturers/${id}/edit` }],
        formAction: `/admin/lecturers/${id}`,
        formMethod: 'POST',
        submitLabel: 'Update Lecturer',
        departments: [],
        formData: consumeFormState(req),
        methodOverride: 'PUT'
      });
    }

    return next(error);
  }
};

export const update = async (req, res, next) => {
  const { id } = req.params;
  const formData = buildFormState(req.body);
  const nidn = sanitize(formData.nidn);
  const name = sanitize(formData.name);
  const displayName = sanitize(formData.displayName);
  const email = sanitize(formData.email);
  const departmentId = sanitize(formData.departmentId) || null;

  if (!name) {
    persistFormState(req, formData);
    applyFlash(req, 'error', 'Citation name is required.');
    return res.redirect(`/admin/lecturers/${id}/edit`);
  }

  if (!displayName) {
    persistFormState(req, formData);
    applyFlash(req, 'error', 'Display name is required.');
    return res.redirect(`/admin/lecturers/${id}/edit`);
  }

  if (!CITATION_NAME_REGEX.test(name)) {
    persistFormState(req, formData);
    applyFlash(req, 'error', 'Citation name must be in standard format: Last, First (example: Santoso, Budi).');
    return res.redirect(`/admin/lecturers/${id}/edit`);
  }

  if (email && !EMAIL_REGEX.test(email)) {
    persistFormState(req, formData);
    applyFlash(req, 'error', 'Please provide a valid email address.');
    return res.redirect(`/admin/lecturers/${id}/edit`);
  }

  try {
    const lecturer = await prisma.lecturer.findUnique({
      where: { id },
      select: { id: true }
    });

    if (!lecturer) {
      applyFlash(req, 'error', 'Lecturer not found.');
      return res.redirect('/admin/lecturers');
    }

    const departmentIsValid = await ensureDepartmentExists(departmentId);

    if (!departmentIsValid) {
      persistFormState(req, formData);
      applyFlash(req, 'error', 'Selected department could not be found.');
      return res.redirect(`/admin/lecturers/${id}/edit`);
    }

    const duplicateMessage = await ensureUniqueIdentifiers({ nidn, email, excludeId: id });
    if (duplicateMessage) {
      persistFormState(req, formData);
      applyFlash(req, 'error', duplicateMessage);
      return res.redirect(`/admin/lecturers/${id}/edit`);
    }

    await prisma.lecturer.update({
      where: { id },
      data: {
        nidn: nidn || generateFallbackNidn(),
        name,
        displayName,
        email: email || null,
        departmentId
      }
    });

    applyFlash(req, 'success', 'Lecturer updated successfully.');
    return res.redirect('/admin/lecturers');
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      persistFormState(req, formData);
      applyFlash(req, 'error', 'Database client is unavailable; the lecturer could not be updated.');
      return res.redirect(`/admin/lecturers/${id}/edit`);
    }

    return next(error);
  }
};

export const destroy = async (req, res, next) => {
  const { id } = req.params;

  try {
    const lecturer = await prisma.lecturer.findUnique({
      where: { id },
      select: { id: true }
    });

    if (!lecturer) {
      applyFlash(req, 'error', 'Lecturer not found.');
      return res.redirect('/admin/lecturers');
    }

    const references = await prisma.thesis.count({
      where: {
        OR: [
          { advisor1Id: id },
          { advisor2Id: id },
          { examiner1Id: id },
          { examiner2Id: id },
          { examiner3Id: id }
        ]
      }
    });

    if (references > 0) {
      applyFlash(req, 'error', 'Cannot delete lecturer who is referenced in theses.');
      return res.redirect('/admin/lecturers');
    }

    await prisma.lecturer.delete({ where: { id } });

    applyFlash(req, 'success', 'Lecturer deleted successfully.');
    return res.redirect('/admin/lecturers');
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      applyFlash(req, 'error', 'Database client is unavailable; the lecturer could not be deleted.');
      return res.redirect('/admin/lecturers');
    }

    return next(error);
  }
};
