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
  try {
    const methods = await prisma.researchMethod.findMany({
      orderBy: [
        { isDefault: 'desc' },
        { sortOrder: 'asc' },
        { code: 'asc' }
      ]
    });

    const t = typeof req.t === 'function' ? req.t : (k, f) => f || k;

    return res.renderWithLayout(
      'admin/research-methods/index',
      {
        title: t('admin.researchMethods.title', 'Research Methods'),
        pageTitle: t('admin.researchMethods.title', 'Research Methods'),
        breadcrumbs: [],
        methods
      },
      'layouts/admin'
    );
  } catch (error) {
    return next(error);
  }
};

export const create = async (req, res, next) => {
  try {
    const t = typeof req.t === 'function' ? req.t : (k, f) => f || k;

    return res.renderWithLayout(
      'admin/research-methods/form',
      {
        mode: 'create',
        title: t('admin.researchMethods.form.createTitle', 'Add Research Method'),
        pageTitle: t('admin.researchMethods.form.createTitle', 'Add Research Method'),
        breadcrumbs: [],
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
  const t = typeof req.t === 'function' ? req.t : (k, f) => f || k;
  const formData = buildFormData(req.body);
  const validation = validateForm(formData);

  if (!validation.isValid) {
    return res.renderWithLayout(
      'admin/research-methods/form',
      {
        mode: 'create',
        title: t('admin.researchMethods.form.createTitle', 'Add Research Method'),
        pageTitle: t('admin.researchMethods.form.createTitle', 'Add Research Method'),
        breadcrumbs: [],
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
    setFlashMessage(req, 'success', t('admin.researchMethods.flash.created', 'Research method created successfully.'));
    return res.redirect('/admin/research-methods');
  } catch (error) {
    if (error?.code === 'P2002') {
      const validationErrors = {
        code: t('admin.researchMethods.flash.codeUnique', 'Code must be unique. The provided code is already in use.')
      };
      return res.renderWithLayout(
        'admin/research-methods/form',
        {
          mode: 'create',
          title: t('admin.researchMethods.form.createTitle', 'Add Research Method'),
          pageTitle: t('admin.researchMethods.form.createTitle', 'Add Research Method'),
          breadcrumbs: [],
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
  const t = typeof req.t === 'function' ? req.t : (k, f) => f || k;
  const code = sanitize(req.params?.code).toUpperCase();

  if (!code) {
    setFlashMessage(req, 'error', t('admin.researchMethods.flash.invalidCode', 'Invalid method identifier.'));
    return res.redirect('/admin/research-methods');
  }

  try {
    const method = await prisma.researchMethod.findUnique({
      where: { code }
    });

    if (!method) {
      setFlashMessage(req, 'error', t('admin.researchMethods.flash.notFound', 'Requested research method could not be found.'));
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

    return res.renderWithLayout(
      'admin/research-methods/form',
      {
        mode: 'edit',
        title: t('admin.researchMethods.form.editTitle', 'Edit Research Method'),
        pageTitle: t('admin.researchMethods.form.editTitle', 'Edit Research Method'),
        breadcrumbs: [],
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
  const t = typeof req.t === 'function' ? req.t : (k, f) => f || k;
  const code = sanitize(req.params?.code).toUpperCase();

  if (!code) {
    setFlashMessage(req, 'error', t('admin.researchMethods.flash.invalidCode', 'Invalid method identifier.'));
    return res.redirect('/admin/research-methods');
  }

  const formData = buildFormData(req.body);
  // Code cannot be changed; enforce original
  formData.code = code;
  const validation = validateForm(formData);

  if (!validation.isValid) {
    return res.renderWithLayout(
      'admin/research-methods/form',
      {
        mode: 'edit',
        title: t('admin.researchMethods.form.editTitle', 'Edit Research Method'),
        pageTitle: t('admin.researchMethods.form.editTitle', 'Edit Research Method'),
        breadcrumbs: [],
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
    setFlashMessage(req, 'success', t('admin.researchMethods.flash.updated', 'Research method updated successfully.'));
    return res.redirect('/admin/research-methods');
  } catch (error) {
    return next(error);
  }
};

export const toggleStatus = async (req, res, next) => {
  const t = typeof req.t === 'function' ? req.t : (k, f) => f || k;
  const code = sanitize(req.params?.code).toUpperCase();

  if (!code) {
    setFlashMessage(req, 'error', t('admin.researchMethods.flash.invalidCode', 'Invalid method identifier.'));
    return res.redirect('/admin/research-methods');
  }

  try {
    const method = await prisma.researchMethod.findUnique({
      where: { code }
    });

    if (!method) {
      setFlashMessage(req, 'error', t('admin.researchMethods.flash.notFound', 'Requested research method could not be found.'));
      return res.redirect('/admin/research-methods');
    }

    const updated = await prisma.researchMethod.update({
      where: { code },
      data: {
        isActive: !method.isActive
      }
    });

    const isNowActive = updated.isActive;
    const flashMsg = isNowActive
      ? t('admin.researchMethods.flash.activated', 'Research method activated successfully.')
      : t('admin.researchMethods.flash.deactivated', 'Research method deactivated successfully.');
    invalidateMethodOptionsCache();
    invalidateMethodBrowseCache();
    setFlashMessage(req, 'success', flashMsg);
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
