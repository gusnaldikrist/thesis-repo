import prisma from '../config/database.js';
import { slugifyCode } from '../utils/inputSanitizer.js';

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

const DEPARTMENT_BREADCRUMBS = [];

const renderWithLayout = (res, view, payload = {}) => {
  return res.renderWithLayout(
    view,
    {
      title: 'Department Management',
      pageTitle: 'Departments',
      breadcrumbs: payload.breadcrumbs !== undefined ? payload.breadcrumbs : [],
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
    const t = typeof req.t === 'function' ? req.t : (k, f) => f || k;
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
      title: t('admin.departments.title', 'Department Management'),
      pageTitle: t('admin.departments.title', 'Departments'),
      breadcrumbs: [],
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
    return next(error);
  }
};

export const create = async (req, res, next) => {
  try {
    const t = typeof req.t === 'function' ? req.t : (k, f) => f || k;
    const faculties = await prisma.faculty.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true }
    });

    const formData = consumeFormState(req, { facultyId: faculties[0]?.id || '' });

    return renderWithLayout(res, 'admin/departments/form', {
      title: t('admin.departments.form.createTitle', 'Create Department'),
      pageTitle: t('admin.departments.form.createTitle', 'Create Department'),
      breadcrumbs: [],
      formAction: '/admin/departments',
      formMethod: 'POST',
      submitLabel: t('admin.departments.form.submitCreate', 'Create Department'),
      faculties,
      formData
    });
  } catch (error) {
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

    const t = typeof req.t === 'function' ? req.t : (k, f) => f || k;
    const formData = consumeFormState(req, department);

    return renderWithLayout(res, 'admin/departments/form', {
      title: t('admin.departments.form.editTitle', 'Edit Department'),
      pageTitle: t('admin.departments.form.editTitle', 'Edit Department'),
      breadcrumbs: [],
      formAction: `/admin/departments/${department.id}`,
      formMethod: 'PUT',
      submitLabel: t('admin.departments.form.submitUpdate', 'Update Department'),
      faculties,
      formData,
      departmentId: department.id
    });
  } catch (error) {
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
