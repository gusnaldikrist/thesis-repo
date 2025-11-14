import prisma from '../config/database.js';

const isPrismaUnavailable = (error) => typeof error?.message === 'string' && error.message.includes('@prisma/client is not installed');

const buildFormState = (source = {}) => ({
  name: typeof source.name === 'string' ? source.name : '',
  nameEn: typeof source.nameEn === 'string' ? source.nameEn : '',
  code: typeof source.code === 'string' ? source.code : '',
  description: typeof source.description === 'string' ? source.description : ''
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

const normalizeDescription = (value) => {
  const sanitized = sanitize(value);
  return sanitized.length > 0 ? sanitized : null;
};

const slugifyCode = (value) => {
  if (typeof value !== 'string') {
    return '';
  }

  return value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
};

const fallbackCode = () => `FAC-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

const ensureUniqueFacultyCode = async ({ proposedCode, name, excludeId }) => {
  const baseCandidate = slugifyCode(proposedCode) || slugifyCode(name) || fallbackCode();
  let candidate = baseCandidate;
  let attempt = 1;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    // eslint-disable-next-line no-await-in-loop
    const existing = await prisma.faculty.findFirst({
      where: {
        code: candidate,
        ...(excludeId ? { id: { not: excludeId } } : {})
      },
      select: { id: true }
    });

    if (!existing) {
      return candidate;
    }

    attempt += 1;
    candidate = `${baseCandidate}-${attempt}`;

    if (attempt > 25) {
      candidate = `${baseCandidate}-${Date.now()}`;
    }
  }
};

const serializeFaculty = (faculty) => ({
  id: faculty.id,
  name: faculty.name,
  nameEn: faculty.nameEn || '',
  code: faculty.code,
  description: faculty.description || '',
  departmentsCount: faculty._count?.departments ?? 0,
  isActive: faculty.isActive,
  createdAt: faculty.createdAt,
  updatedAt: faculty.updatedAt
});

const FACULTY_BREADCRUMBS = [
  { label: 'Dashboard', href: '/admin/dashboard' },
  { label: 'Faculties', href: '/admin/faculties' }
];

const renderWithLayout = (res, view, payload = {}) => {
  const renderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  return renderer(
    view,
    {
      title: 'Faculty Management',
      pageTitle: 'Faculties',
      breadcrumbs: FACULTY_BREADCRUMBS,
      ...payload
    },
    'layouts/admin'
  );
};

export const index = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const perPage = 10;
    const skip = (page - 1) * perPage;

    const [faculties, total] = await Promise.all([
      prisma.faculty.findMany({
        include: {
          _count: {
            select: { departments: true }
          }
        },
        orderBy: { name: 'asc' },
        skip,
        take: perPage
      }),
      prisma.faculty.count()
    ]);

    const totalPages = Math.ceil(total / perPage);

    return renderWithLayout(res, 'admin/faculties/index', {
      pageTitle: 'Faculties',
      faculties: faculties.map(serializeFaculty),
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
      applyImmediateFlash(res, 'warning', 'Database client is unavailable; faculty data cannot be loaded in this environment.');
      return renderWithLayout(res, 'admin/faculties/index', {
        pageTitle: 'Faculties',
        faculties: [],
        pagination: { currentPage: 1, totalPages: 0, total: 0, perPage: 10, hasNext: false, hasPrev: false }
      });
    }

    return next(error);
  }
};

export const create = (req, res) => {
  const formData = consumeFormState(req);

  return renderWithLayout(res, 'admin/faculties/form', {
    title: 'Create Faculty',
    pageTitle: 'Create Faculty',
    breadcrumbs: [...FACULTY_BREADCRUMBS, { label: 'Create', href: '/admin/faculties/create' }],
    formAction: '/admin/faculties',
    formMethod: 'POST',
    submitLabel: 'Create Faculty',
    formData
  });
};

export const store = async (req, res, next) => {
  const formData = buildFormState(req.body);
  const name = sanitize(formData.name);
  const nameEn = sanitize(formData.nameEn);
  const requestedCode = sanitize(formData.code);
  const description = normalizeDescription(formData.description);

  if (!name) {
    persistFormState(req, formData);
    applyFlash(req, 'error', 'Name is required.');
    return res.redirect('/admin/faculties/create');
  }

  try {
    const existingByName = await prisma.faculty.findFirst({
      where: { name },
      select: { id: true }
    });

    if (existingByName) {
      persistFormState(req, formData);
      applyFlash(req, 'error', 'A faculty with the same name already exists.');
      return res.redirect('/admin/faculties/create');
    }

    const code = await ensureUniqueFacultyCode({ proposedCode: requestedCode, name });

    await prisma.faculty.create({
      data: {
        name,
        nameEn: nameEn || null,
        code,
        description
      }
    });

    applyFlash(req, 'success', 'Faculty created successfully.');
    return res.redirect('/admin/faculties');
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      persistFormState(req, formData);
      applyFlash(req, 'error', 'Database client is unavailable; the faculty could not be saved.');
      return res.redirect('/admin/faculties/create');
    }

    return next(error);
  }
};

export const edit = async (req, res, next) => {
  const { id } = req.params;

  try {
    const faculty = await prisma.faculty.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        nameEn: true,
        code: true,
        description: true
      }
    });

    if (!faculty) {
      applyFlash(req, 'error', 'Faculty not found.');
      return res.redirect('/admin/faculties');
    }

    const formData = consumeFormState(req, faculty);

    return renderWithLayout(res, 'admin/faculties/form', {
      title: 'Edit Faculty',
      pageTitle: 'Edit Faculty',
      breadcrumbs: [...FACULTY_BREADCRUMBS, { label: 'Edit', href: `/admin/faculties/${faculty.id}/edit` }],
      formAction: `/admin/faculties/${faculty.id}`,
      formMethod: 'PUT',
      submitLabel: 'Update Faculty',
      formData,
      facultyId: faculty.id
    });
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      applyFlash(req, 'error', 'Database client is unavailable; faculty details cannot be loaded.');
      return res.redirect('/admin/faculties');
    }

    return next(error);
  }
};

export const update = async (req, res, next) => {
  const { id } = req.params;
  const formData = buildFormState(req.body);
  const name = sanitize(formData.name);
  const nameEn = sanitize(formData.nameEn);
  const requestedCode = sanitize(formData.code);
  const description = normalizeDescription(formData.description);

  if (!name) {
    persistFormState(req, formData);
    applyFlash(req, 'error', 'Name is required.');
    return res.redirect(`/admin/faculties/${id}/edit`);
  }

  try {
    const faculty = await prisma.faculty.findUnique({
      where: { id },
      select: { id: true, code: true }
    });

    if (!faculty) {
      applyFlash(req, 'error', 'Faculty not found.');
      return res.redirect('/admin/faculties');
    }

    const nameConflict = await prisma.faculty.findFirst({
      where: {
        name,
        id: { not: id }
      },
      select: { id: true }
    });

    if (nameConflict) {
      persistFormState(req, { ...formData, code: requestedCode });
      applyFlash(req, 'error', 'Another faculty with the same name already exists.');
      return res.redirect(`/admin/faculties/${id}/edit`);
    }

    const code = await ensureUniqueFacultyCode({
      proposedCode: requestedCode || faculty.code,
      name,
      excludeId: id
    });

    await prisma.faculty.update({
      where: { id },
      data: {
        name,
        nameEn: nameEn || null,
        code,
        description
      }
    });

    applyFlash(req, 'success', 'Faculty updated successfully.');
    return res.redirect('/admin/faculties');
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      persistFormState(req, formData);
      applyFlash(req, 'error', 'Database client is unavailable; the faculty could not be updated.');
      return res.redirect(`/admin/faculties/${id}/edit`);
    }

    return next(error);
  }
};

export const destroy = async (req, res, next) => {
  const { id } = req.params;

  try {
    const faculty = await prisma.faculty.findUnique({
      where: { id },
      select: { id: true, name: true }
    });

    if (!faculty) {
      applyFlash(req, 'error', 'Faculty not found.');
      return res.redirect('/admin/faculties');
    }

    const departmentCount = await prisma.department.count({
      where: { facultyId: id }
    });

    if (departmentCount > 0) {
      applyFlash(req, 'error', 'Cannot delete faculty with existing departments.');
      return res.redirect('/admin/faculties');
    }

    await prisma.faculty.delete({ where: { id } });

    applyFlash(req, 'success', 'Faculty deleted successfully.');
    return res.redirect('/admin/faculties');
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      applyFlash(req, 'error', 'Database client is unavailable; the faculty could not be removed.');
      return res.redirect('/admin/faculties');
    }

    return next(error);
  }
};

export default {
  index,
  create,
  store,
  edit,
  update,
  destroy
};
