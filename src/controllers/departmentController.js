import prisma from '../config/database.js';

const isPrismaUnavailable = (error) => typeof error?.message === 'string' && error.message.includes('@prisma/client is not installed');

const buildFormState = (source = {}) => ({
  facultyId: typeof source.facultyId === 'string' ? source.facultyId : '',
  name: typeof source.name === 'string' ? source.name : '',
  nameEn: typeof source.nameEn === 'string' ? source.nameEn : '',
  code: typeof source.code === 'string' ? source.code : ''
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

const fallbackCode = () => `DEP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

const ensureUniqueDepartmentCode = async ({ proposedCode, name, facultyId, excludeId }) => {
  const baseCandidate = slugifyCode(proposedCode) || slugifyCode(name) || fallbackCode();
  let candidate = baseCandidate;
  let attempt = 1;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    // eslint-disable-next-line no-await-in-loop
    const existing = await prisma.department.findFirst({
      where: {
        facultyId,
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

const DEPARTMENT_BREADCRUMBS = [
  { label: 'Dashboard', href: '/admin/dashboard' },
  { label: 'Departments', href: '/admin/departments' }
];

const renderWithLayout = (res, view, payload = {}) => {
  const renderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  return renderer(
    view,
    {
      title: 'Department Management',
      pageTitle: 'Departments',
      breadcrumbs: DEPARTMENT_BREADCRUMBS,
      ...payload
    },
    'layouts/admin'
  );
};

const serializeDepartment = (department) => ({
  id: department.id,
  name: department.name,
  nameEn: department.nameEn || '',
  code: department.code,
  faculty: department.faculty || null,
  facultyName: department.faculty?.name || null,
  thesesCount: department._count?.theses ?? 0
});

const serializeFacultyGroup = (faculty) => ({
  id: faculty.id,
  name: faculty.name,
  nameEn: faculty.nameEn || '',
  departments: Array.isArray(faculty.departments)
    ? faculty.departments.map(serializeDepartment)
    : []
});

export const index = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const perPage = 10;
    const skip = (page - 1) * perPage;

    const [departments, total, faculties] = await Promise.all([
      prisma.department.findMany({
        include: {
          faculty: { select: { id: true, name: true, nameEn: true } },
          _count: { select: { theses: true } }
        },
        orderBy: { name: 'asc' },
        skip,
        take: perPage
      }),
      prisma.department.count(),
      prisma.faculty.findMany({
        select: { id: true, name: true, nameEn: true },
        orderBy: { name: 'asc' }
      })
    ]);

    const totalPages = Math.ceil(total / perPage);

    return renderWithLayout(res, 'admin/departments/index', {
      title: 'Department Management',
      departments: departments.map(serializeDepartment),
      faculties,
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
        'Database client is unavailable; department data cannot be loaded in this environment.'
      );
      return renderWithLayout(res, 'admin/departments/index', {
        title: 'Department Management',
        departments: [],
        faculties: [],
        pagination: { currentPage: 1, totalPages: 0, total: 0, perPage: 10, hasNext: false, hasPrev: false }
      });
    }

    return next(error);
  }
};

export const create = async (req, res, next) => {
  try {
    const faculties = await prisma.faculty.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true }
    });

    const formData = consumeFormState(req, { facultyId: faculties[0]?.id || '' });

    return renderWithLayout(res, 'admin/departments/form', {
      title: 'Create Department',
      pageTitle: 'Create Department',
      breadcrumbs: [...DEPARTMENT_BREADCRUMBS, { label: 'Create', href: '/admin/departments/create' }],
      formAction: '/admin/departments',
      formMethod: 'POST',
      submitLabel: 'Create Department',
      faculties,
      formData
    });
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      applyImmediateFlash(
        res,
        'error',
        'Database client is unavailable; department form cannot be loaded.'
      );
      return renderWithLayout(res, 'admin/departments/form', {
        title: 'Create Department',
        pageTitle: 'Create Department',
        breadcrumbs: [...DEPARTMENT_BREADCRUMBS, { label: 'Create', href: '/admin/departments/create' }],
        formAction: '/admin/departments',
        formMethod: 'POST',
        submitLabel: 'Create Department',
        faculties: [],
        formData: consumeFormState(req)
      });
    }

    return next(error);
  }
};

export const store = async (req, res, next) => {
  const formData = buildFormState(req.body);
  const facultyId = sanitize(formData.facultyId);
  const name = sanitize(formData.name);
  const nameEn = sanitize(formData.nameEn);
  const requestedCode = sanitize(formData.code);

  if (!facultyId) {
    persistFormState(req, formData);
    applyFlash(req, 'error', 'Faculty selection is required.');
    return res.redirect('/admin/departments/create');
  }

  if (!name) {
    persistFormState(req, formData);
    applyFlash(req, 'error', 'Name is required.');
    return res.redirect('/admin/departments/create');
  }

  try {
    const faculty = await prisma.faculty.findUnique({
      where: { id: facultyId },
      select: { id: true }
    });

    if (!faculty) {
      persistFormState(req, formData);
      applyFlash(req, 'error', 'Selected faculty could not be found.');
      return res.redirect('/admin/departments/create');
    }

    const existingByName = await prisma.department.findFirst({
      where: { facultyId, name },
      select: { id: true }
    });

    if (existingByName) {
      persistFormState(req, formData);
      applyFlash(req, 'error', 'A department with the same name already exists in this faculty.');
      return res.redirect('/admin/departments/create');
    }

    const code = await ensureUniqueDepartmentCode({
      proposedCode: requestedCode,
      name,
      facultyId
    });

    await prisma.department.create({
      data: {
        facultyId,
        name,
        nameEn: nameEn || null,
        code
      }
    });

    applyFlash(req, 'success', 'Department created successfully.');
    return res.redirect('/admin/departments');
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      persistFormState(req, formData);
      applyFlash(req, 'error', 'Database client is unavailable; the department could not be saved.');
      return res.redirect('/admin/departments/create');
    }

    return next(error);
  }
};

export const edit = async (req, res, next) => {
  const { id } = req.params;

  try {
    const department = await prisma.department.findUnique({
      where: { id },
      select: {
        id: true,
        facultyId: true,
        name: true,
        nameEn: true,
        code: true
      }
    });

    if (!department) {
      applyFlash(req, 'error', 'Department not found.');
      return res.redirect('/admin/departments');
    }

    const faculties = await prisma.faculty.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true }
    });

    const formData = consumeFormState(req, department);

    return renderWithLayout(res, 'admin/departments/form', {
      title: 'Edit Department',
      pageTitle: 'Edit Department',
      breadcrumbs: [...DEPARTMENT_BREADCRUMBS, { label: 'Edit', href: `/admin/departments/${department.id}/edit` }],
      formAction: `/admin/departments/${department.id}`,
      formMethod: 'PUT',
      submitLabel: 'Update Department',
      faculties,
      formData,
      departmentId: department.id
    });
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      applyFlash(req, 'error', 'Database client is unavailable; department details cannot be loaded.');
      return res.redirect('/admin/departments');
    }

    return next(error);
  }
};

export const update = async (req, res, next) => {
  const { id } = req.params;
  const formData = buildFormState(req.body);
  const facultyId = sanitize(formData.facultyId);
  const name = sanitize(formData.name);
  const nameEn = sanitize(formData.nameEn);
  const requestedCode = sanitize(formData.code);

  if (!facultyId) {
    persistFormState(req, formData);
    applyFlash(req, 'error', 'Faculty selection is required.');
    return res.redirect(`/admin/departments/${id}/edit`);
  }

  if (!name) {
    persistFormState(req, formData);
    applyFlash(req, 'error', 'Name is required.');
    return res.redirect(`/admin/departments/${id}/edit`);
  }

  try {
    const department = await prisma.department.findUnique({
      where: { id },
      select: { id: true, facultyId: true, code: true }
    });

    if (!department) {
      applyFlash(req, 'error', 'Department not found.');
      return res.redirect('/admin/departments');
    }

    const faculty = await prisma.faculty.findUnique({
      where: { id: facultyId },
      select: { id: true }
    });

    if (!faculty) {
      persistFormState(req, formData);
      applyFlash(req, 'error', 'Selected faculty could not be found.');
      return res.redirect(`/admin/departments/${id}/edit`);
    }

    const nameConflict = await prisma.department.findFirst({
      where: {
        facultyId,
        name,
        id: { not: id }
      },
      select: { id: true }
    });

    if (nameConflict) {
      persistFormState(req, formData);
      applyFlash(req, 'error', 'Another department with the same name already exists in this faculty.');
      return res.redirect(`/admin/departments/${id}/edit`);
    }

    const code = await ensureUniqueDepartmentCode({
      proposedCode: requestedCode || department.code,
      name,
      facultyId,
      excludeId: id
    });

    await prisma.department.update({
      where: { id },
      data: {
        facultyId,
        name,
        nameEn: nameEn || null,
        code
      }
    });

    applyFlash(req, 'success', 'Department updated successfully.');
    return res.redirect('/admin/departments');
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      persistFormState(req, formData);
      applyFlash(req, 'error', 'Database client is unavailable; the department could not be updated.');
      return res.redirect(`/admin/departments/${id}/edit`);
    }

    return next(error);
  }
};

export const destroy = async (req, res, next) => {
  const { id } = req.params;

  try {
    const department = await prisma.department.findUnique({
      where: { id },
      select: { id: true, name: true }
    });

    if (!department) {
      applyFlash(req, 'error', 'Department not found.');
      return res.redirect('/admin/departments');
    }

    const thesisCount = await prisma.thesis.count({
      where: { departmentId: id }
    });

    if (thesisCount > 0) {
      applyFlash(req, 'error', 'Cannot delete department with existing theses.');
      return res.redirect('/admin/departments');
    }

    await prisma.department.delete({ where: { id } });

    applyFlash(req, 'success', 'Department deleted successfully.');
    return res.redirect('/admin/departments');
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      applyFlash(req, 'error', 'Database client is unavailable; the department could not be removed.');
      return res.redirect('/admin/departments');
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
