import prisma from '../config/database.js';
import { invalidateMethodOptionsCache } from './searchController.js';
import { invalidateMethodBrowseCache } from './publicController.js';

const sanitize = (value) => (typeof value === 'string' ? value.trim() : '');

const setFlashMessage = (req, type, message) => {
  if (!req.session) return;
  const existing = req.session.flash || {};
  req.session.flash = { ...existing, [type]: message };
};

const parseSortOrder = (value) => {
  const numeric = Number.parseInt(value, 10);
  if (Number.isNaN(numeric)) {
    return 0;
  }
  if (numeric < -10_000 || numeric > 10_000) {
    return 0;
  }
  return numeric;
};

export const index = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  try {
    const methods = await prisma.researchMethod.findMany({
      orderBy: [
        { isDefault: 'desc' },
        { sortOrder: 'asc' },
        { code: 'asc' }
      ]
    });

    return layoutRenderer(
      'admin/research-methods/index',
      {
        title: 'Research Methods',
        pageTitle: 'Research Methods',
        breadcrumbs: [
          { label: 'Dashboard', href: '/admin/dashboard' },
          { label: 'Research Methods', href: '/admin/research-methods' }
        ],
        methods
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
    return layoutRenderer(
      'admin/research-methods/form',
      {
        mode: 'create',
        title: 'Add Research Method',
        pageTitle: 'Add Research Method',
        breadcrumbs: [
          { label: 'Dashboard', href: '/admin/dashboard' },
          { label: 'Research Methods', href: '/admin/research-methods' },
          { label: 'Add Method', href: '/admin/research-methods/create' }
        ],
        validationErrors: {},
        formData: {
          code: '',
          name: '',
          nameEn: '',
          isDefault: false,
          isActive: true,
          sortOrder: 0
        },
        formAction: '/admin/research-methods',
        formMethod: 'POST'
      },
      'layouts/admin'
    );
  } catch (error) {
    return next(error);
  }
};

const buildFormData = (payload = {}) => ({
  code: sanitize(payload?.code).toUpperCase().replace(/[^A-Z0-9_]+/g, '_'),
  name: sanitize(payload?.name),
  nameEn: sanitize(payload?.nameEn),
  isDefault: String(payload?.isDefault).toLowerCase() === 'on' || payload?.isDefault === true,
  isActive: String(payload?.isActive).toLowerCase() === 'on' || payload?.isActive === true,
  sortOrder: parseSortOrder(payload?.sortOrder)
});

const validateForm = (formData) => {
  const validationErrors = {};

  if (!formData.code) {
    validationErrors.code = 'Code is required.';
  } else if (!/^[A-Z0-9_]+$/.test(formData.code)) {
    validationErrors.code = 'Code may only contain uppercase letters, digits, and underscores.';
  }

  if (!formData.name) {
    validationErrors.name = 'Indonesian name is required.';
  }

  return {
    isValid: Object.keys(validationErrors).length === 0,
    validationErrors
  };
};

export const store = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  const formData = buildFormData(req.body);
  const validation = validateForm(formData);

  if (!validation.isValid) {
    return layoutRenderer(
      'admin/research-methods/form',
      {
        mode: 'create',
        title: 'Add Research Method',
        pageTitle: 'Add Research Method',
        breadcrumbs: [
          { label: 'Dashboard', href: '/admin/dashboard' },
          { label: 'Research Methods', href: '/admin/research-methods' },
          { label: 'Add Method', href: '/admin/research-methods/create' }
        ],
        validationErrors: validation.validationErrors,
        formData,
        formAction: '/admin/research-methods',
        formMethod: 'POST'
      },
      'layouts/admin'
    );
  }

  try {
    await prisma.researchMethod.create({
      data: {
        code: formData.code,
        name: formData.name,
        nameEn: formData.nameEn || null,
        isDefault: formData.isDefault,
        isActive: formData.isActive,
        sortOrder: formData.sortOrder
      }
    });

    invalidateMethodOptionsCache();
    invalidateMethodBrowseCache();
    setFlashMessage(req, 'success', 'Research method created successfully.');
    return res.redirect('/admin/research-methods');
  } catch (error) {
    if (error?.code === 'P2002') {
      const validationErrors = {
        code: 'Code must be unique. The provided code is already in use.'
      };
      return layoutRenderer(
        'admin/research-methods/form',
        {
          mode: 'create',
          title: 'Add Research Method',
          pageTitle: 'Add Research Method',
          breadcrumbs: [
            { label: 'Dashboard', href: '/admin/dashboard' },
            { label: 'Research Methods', href: '/admin/research-methods' },
            { label: 'Add Method', href: '/admin/research-methods/create' }
          ],
          validationErrors,
          formData,
          formAction: '/admin/research-methods',
          formMethod: 'POST'
        },
        'layouts/admin'
      );
    }

    return next(error);
  }
};

export const edit = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  const code = sanitize(req.params?.code).toUpperCase();

  if (!code) {
    setFlashMessage(req, 'error', 'Invalid method identifier.');
    return res.redirect('/admin/research-methods');
  }

  try {
    const method = await prisma.researchMethod.findUnique({
      where: { code }
    });

    if (!method) {
      setFlashMessage(req, 'error', 'Requested research method could not be found.');
      return res.redirect('/admin/research-methods');
    }

    const formData = {
      code: method.code,
      name: method.name || '',
      nameEn: method.nameEn || '',
      isDefault: Boolean(method.isDefault),
      isActive: Boolean(method.isActive),
      sortOrder: method.sortOrder ?? 0
    };

    return layoutRenderer(
      'admin/research-methods/form',
      {
        mode: 'edit',
        title: 'Edit Research Method',
        pageTitle: 'Edit Research Method',
        breadcrumbs: [
          { label: 'Dashboard', href: '/admin/dashboard' },
          { label: 'Research Methods', href: '/admin/research-methods' },
          { label: method.name || method.code, href: `/admin/research-methods/${encodeURIComponent(code)}/edit` }
        ],
        validationErrors: {},
        formData,
        formAction: `/admin/research-methods/${encodeURIComponent(code)}`,
        formMethod: 'POST',
        formMethodOverride: 'PUT'
      },
      'layouts/admin'
    );
  } catch (error) {
    return next(error);
  }
};

export const update = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  const code = sanitize(req.params?.code).toUpperCase();

  if (!code) {
    setFlashMessage(req, 'error', 'Invalid method identifier.');
    return res.redirect('/admin/research-methods');
  }

  const formData = buildFormData(req.body);
  // Code cannot be changed; enforce original
  formData.code = code;
  const validation = validateForm(formData);

  if (!validation.isValid) {
    return layoutRenderer(
      'admin/research-methods/form',
      {
        mode: 'edit',
        title: 'Edit Research Method',
        pageTitle: 'Edit Research Method',
        breadcrumbs: [
          { label: 'Dashboard', href: '/admin/dashboard' },
          { label: 'Research Methods', href: '/admin/research-methods' },
          { label: formData.name || formData.code, href: `/admin/research-methods/${encodeURIComponent(code)}/edit` }
        ],
        validationErrors: validation.validationErrors,
        formData,
        formAction: `/admin/research-methods/${encodeURIComponent(code)}`,
        formMethod: 'POST',
        formMethodOverride: 'PUT'
      },
      'layouts/admin'
    );
  }

  try {
    await prisma.researchMethod.update({
      where: { code },
      data: {
        name: formData.name,
        nameEn: formData.nameEn || null,
        isDefault: formData.isDefault,
        isActive: formData.isActive,
        sortOrder: formData.sortOrder
      }
    });

    invalidateMethodOptionsCache();
    invalidateMethodBrowseCache();
    setFlashMessage(req, 'success', 'Research method updated successfully.');
    return res.redirect('/admin/research-methods');
  } catch (error) {
    return next(error);
  }
};

export const toggleStatus = async (req, res, next) => {
  const code = sanitize(req.params?.code).toUpperCase();

  if (!code) {
    setFlashMessage(req, 'error', 'Invalid method identifier.');
    return res.redirect('/admin/research-methods');
  }

  try {
    const method = await prisma.researchMethod.findUnique({
      where: { code }
    });

    if (!method) {
      setFlashMessage(req, 'error', 'Requested research method could not be found.');
      return res.redirect('/admin/research-methods');
    }

    const updated = await prisma.researchMethod.update({
      where: { code },
      data: {
        isActive: !method.isActive
      }
    });

    const label = updated.isActive ? 'activated' : 'deactivated';
    invalidateMethodOptionsCache();
    invalidateMethodBrowseCache();
    setFlashMessage(req, 'success', `Research method ${label} successfully.`);
    return res.redirect('/admin/research-methods');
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
  toggleStatus
};
