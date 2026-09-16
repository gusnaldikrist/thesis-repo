import { randomBytes } from 'crypto';
import bcrypt from 'bcrypt';
import prisma from '../config/database.js';
import { validatePasswordStrength } from '../utils/inputSanitizer.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;
const USERNAME_REGEX = /^[a-zA-Z0-9._-]+$/;
const ROLE_LABELS = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Administrator'
};

const normalizeRoleInput = (value, fallback = 'ADMIN') => {
  if (typeof value !== 'string') {
    return fallback;
  }
  const normalized = value.trim().toUpperCase();
  return ROLE_LABELS[normalized] ? normalized : fallback;
};

const buildFormState = (source = {}) => ({
  username: typeof source.username === 'string' ? source.username : '',
  name: typeof source.name === 'string' ? source.name : '',
  email: typeof source.email === 'string' ? source.email : '',
  passwordMode: typeof source.passwordMode === 'string' ? source.passwordMode : 'auto',
  role: normalizeRoleInput(source.role)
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
  return buildFormState({ passwordMode: 'auto', ...fallback, ...(stored || {}) });
};

const persistValidationErrors = (req, errors = {}) => {
  if (req?.session) {
    req.session.validationErrors = errors;
  }
};

const consumeValidationErrors = (req) => {
  const stored = req?.session?.validationErrors || {};
  if (req?.session && 'validationErrors' in req.session) {
    delete req.session.validationErrors;
  }
  return stored;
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

const consumeGeneratedCredentials = (req) => {
  const credentials = req?.session?.generatedCredentials || null;
  if (req?.session && 'generatedCredentials' in req.session) {
    delete req.session.generatedCredentials;
  }
  return credentials;
};

const storeGeneratedCredentials = (req, credentials) => {
  if (req?.session) {
    req.session.generatedCredentials = credentials;
  }
};

const sanitize = (value) => (typeof value === 'string' ? value.trim() : '');

const normalizeEmail = (value) => {
  const sanitized = sanitize(value);
  return sanitized ? sanitized.toLowerCase() : null;
};

const formatDateTime = (value) => {
  if (!value) {
    return 'Never';
  }
  try {
    return new Date(value).toLocaleString('en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short'
    });
  } catch (error) {
    return new Date(value).toISOString();
  }
};

const generatePassword = (length = 16) => {
  // Ensure generated passwords meet strong password policy
  const uppercase = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lowercase = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789'; // Exclude 0, 1 for clarity
  const special = '!@#$%^&*()_+-=[]{}';
  const allChars = uppercase + lowercase + digits + special;

  if (length < 12) {
    length = 12; // Minimum 12 characters for strong policy
  }

  let password = '';
  let attempts = 0;
  const maxAttempts = 100;

  do {
    attempts++;
    const bytes = randomBytes(length);

    // Ensure at least one character from each required set
    password =
      uppercase[randomBytes(1)[0] % uppercase.length] +
      lowercase[randomBytes(1)[0] % lowercase.length] +
      digits[randomBytes(1)[0] % digits.length] +
      special[randomBytes(1)[0] % special.length];

    // Fill the rest with random characters
    for (let i = 4; i < length; i++) {
      password += allChars[bytes[i] % allChars.length];
    }

    // Shuffle the password to avoid predictable pattern
    password = password
      .split('')
      .sort(() => randomBytes(1)[0] - 128)
      .join('');

    // Validate against strong password policy
    const validation = validatePasswordStrength(password);
    if (validation.valid) {
      break;
    }
  } while (attempts < maxAttempts);

  return password;
};

const safeRedirect = (value, fallback = '/admin/users') => {
  if (typeof value !== 'string') {
    return fallback;
  }
  const trimmed = value.trim();
  if (!trimmed.startsWith('/')) {
    return fallback;
  }
  if (trimmed.startsWith('//') || trimmed.includes('://')) {
    return fallback;
  }
  return trimmed || fallback;
};

const getT = (req) =>
  typeof req?.t === 'function'
    ? req.t
    : (key, fallback, vars = {}) => {
        let text = fallback || key;
        if (vars && typeof vars === 'object') {
          Object.entries(vars).forEach(([k, v]) => {
            text = text.replace(new RegExp(`{{${k}}}`, 'g'), v);
          });
        }
        return text;
      };

const USER_BREADCRUMBS = [];

const renderWithLayout = (res, view, payload = {}) => {
  return res.renderWithLayout(
    view,
    {
      title: 'User Management',
      pageTitle: 'Users',
      breadcrumbs: [],
      ...payload
    },
    'layouts/admin'
  );
};

const serializeUser = (user) => ({
  id: user.id,
  username: user.username,
  name: user.name || '',
  role: user.role,
  roleLabel: ROLE_LABELS[user.role] || user.role,
  isActive: Boolean(user.isActive),
  statusLabel: user.isActive ? 'Active' : 'Inactive',
  lastLogin: user.lastLogin ? user.lastLogin.toISOString() : null,
  lastLoginLabel: formatDateTime(user.lastLogin),
  email: user.email || ''
});

const ensureUniqueUsername = async (username) => {
  if (!username) {
    return false;
  }
  const existing = await prisma.user.findUnique({
    where: { username }
  });
  return Boolean(existing);
};

export const index = async (req, res, next) => {
  const t = getT(req);
  const currentUserRole = req.user?.role || 'ADMIN';
  const isSuperAdmin = currentUserRole === 'SUPER_ADMIN';
  const visibleFilters = isSuperAdmin ? ['ALL', 'SUPER_ADMIN', 'ADMIN'] : ['ALL', 'ADMIN'];
  const requestedFilter = typeof req?.query?.role === 'string' ? req.query.role.toUpperCase() : 'ALL';
  const activeFilter = visibleFilters.includes(requestedFilter) ? requestedFilter : 'ALL';
  const redirectPath = safeRedirect(req.originalUrl || '/admin/users');
  const filterLabels = {
    ALL: t('admin.users.filters.all', 'All Users'),
    SUPER_ADMIN: t('admin.users.filters.superAdmin', 'Super Admins'),
    ADMIN: t('admin.users.filters.admin', 'Admins')
  };

  try {
    let users = await prisma.user.findMany({
      orderBy: [{ role: 'asc' }, { username: 'asc' }]
    });

    if (!isSuperAdmin) {
      users = users.filter((user) => user.role !== 'SUPER_ADMIN');
    }

    const serialized = users.map(serializeUser);
    const counts = {
      ALL: serialized.length,
      SUPER_ADMIN: serialized.filter((user) => user.role === 'SUPER_ADMIN').length,
      ADMIN: serialized.filter((user) => user.role === 'ADMIN').length
    };
    const filteredUsers =
      activeFilter === 'ALL' ? serialized : serialized.filter((user) => user.role === activeFilter);

    return renderWithLayout(res, 'admin/users/index', {
      title: t('admin.users.title', 'User Management'),
      pageTitle: t('admin.users.title', 'User Management'),
      breadcrumbs: [],
      users: filteredUsers,
      activeFilter,
      filterTabs: visibleFilters.map((key) => ({
        key,
        label: filterLabels[key],
        count: counts[key] ?? 0
      })),
      currentPath: redirectPath,
      isSuperAdmin,
      currentUserRole,
      credentials: consumeGeneratedCredentials(req)
    });
  } catch (error) {
    return next(error);
  }
};

export const create = async (req, res) => {
  const t = getT(req);
  const currentUserRole = req.user?.role || 'ADMIN';
  const isSuperAdmin = currentUserRole === 'SUPER_ADMIN';

  // Only super admin can create users (admin accounts only, no student accounts)
  if (!isSuperAdmin) {
    req.flash('error', t('admin.users.flash.onlySuperAdmin', 'Only super administrators can create user accounts.'));
    return res.redirect('/admin/users');
  }

  const availableRoles = ['ADMIN']; // Only ADMIN role available
  const requestedRole = typeof req?.query?.role === 'string' ? req.query.role.toUpperCase() : null;
  const defaultRole = availableRoles.includes(requestedRole) ? requestedRole : availableRoles[0];

  const formData = consumeFormState(req, { role: defaultRole });
  const validationErrors = consumeValidationErrors(req);
  const activeRole = availableRoles.includes(formData.role) ? formData.role : availableRoles[0];
  const pageTitle = t('admin.users.form.createTitle', 'Create Admin Account');
  const submitLabel = t('admin.users.form.submit', 'Create Admin Account');

  return renderWithLayout(res, 'admin/users/create', {
    title: pageTitle,
    pageTitle,
    breadcrumbs: [],
    formAction: '/admin/users',
    submitLabel,
    availableRoles: availableRoles.map((role) => ({
      value: role,
      label: ROLE_LABELS[role]
    })),
    isSuperAdmin,
    activeRole,
    formData,
    validationErrors
  });
};

export const store = async (req, res, next) => {
  const t = getT(req);
  const formData = buildFormState(req.body);
  const username = sanitize(formData.username).toLowerCase();
  const name = sanitize(formData.name);
  const email = normalizeEmail(formData.email);
  const passwordMode = formData.passwordMode === 'manual' ? 'manual' : 'auto';
  const manualPassword = sanitize(req?.body?.password);
  const currentUserRole = req.user?.role || 'ADMIN';
  const isSuperAdmin = currentUserRole === 'SUPER_ADMIN';

  // Only super admin can create users (admin accounts only)
  if (!isSuperAdmin) {
    req.flash('error', t('admin.users.flash.onlySuperAdmin', 'Only super administrators can create user accounts.'));
    return res.redirect('/admin/users');
  }

  const allowedRoles = ['ADMIN']; // Only ADMIN role available
  const requestedRole = normalizeRoleInput(req?.body?.role, allowedRoles[0]);

  const errors = {};

  if (!username) {
    errors.username = t('admin.users.flash.usernameRequired', 'Username is required.');
  } else if (username.length < 3) {
    errors.username = t('admin.users.flash.usernameMin', 'Username must be at least 3 characters.');
  } else if (username.length > 32) {
    errors.username = t('admin.users.flash.usernameMax', 'Username must be 32 characters or fewer.');
  } else if (/\s/.test(username)) {
    errors.username = t('admin.users.flash.usernameSpaces', 'Username cannot contain spaces.');
  } else if (!USERNAME_REGEX.test(username)) {
    errors.username = t('admin.users.flash.usernamePattern', 'Username may only contain letters, numbers, periods, hyphens, and underscores.');
  }

  if (email && !EMAIL_REGEX.test(email)) {
    errors.email = t('admin.users.flash.emailInvalid', 'Please provide a valid email address.');
  }

  if (passwordMode === 'manual') {
    if (!manualPassword) {
      errors.password = t('admin.users.flash.passwordManualRequired', 'Password is required when using manual mode.');
    } else {
      // Validate password strength
      const passwordValidation = validatePasswordStrength(manualPassword);
      if (!passwordValidation.valid) {
        errors.password = passwordValidation.errors.join(' ');
      }
    }
  }

  if (!allowedRoles.includes(requestedRole)) {
    errors.role = t('admin.users.flash.roleNotAllowed', 'You do not have permission to create that type of account.');
  }

  if (Object.keys(errors).length > 0) {
    persistFormState(req, { ...formData, username, name, email, passwordMode, role: requestedRole });
    persistValidationErrors(req, errors);
    applyFlash(req, 'error', t('admin.users.flash.validationError', 'Please correct the highlighted errors before continuing.'));
    return res.redirect('/admin/users/create');
  }

  try {
    const usernameExists = await ensureUniqueUsername(username);
    if (usernameExists) {
      errors.username = t('admin.users.flash.usernameInUse', 'This username is already taken. Please choose another.');
      persistFormState(req, { ...formData, username, name, email, passwordMode, role: requestedRole });
      persistValidationErrors(req, errors);
      applyFlash(req, 'error', t('admin.users.flash.usernameInUseTryDifferent', 'The username is already in use. Please try a different value.'));
      return res.redirect('/admin/users/create');
    }

    const plainPassword = passwordMode === 'manual' ? manualPassword : generatePassword(12);
    const hashedPassword = await bcrypt.hash(plainPassword, 10);
    const targetRole = allowedRoles.includes(requestedRole) ? requestedRole : allowedRoles[0];

    const createdUser = await prisma.user.create({
      data: {
        username,
        password: hashedPassword,
        role: targetRole,
        name: name || username,
        email,
        isActive: true
      }
    });

    const successRoleLabel = ROLE_LABELS[targetRole] || 'User';

    storeGeneratedCredentials(req, {
      username: createdUser.username,
      password: plainPassword,
      role: targetRole,
      roleLabel: successRoleLabel
    });

    applyFlash(
      req,
      'success',
      t('admin.users.flash.createdSuccess', `${successRoleLabel} account created successfully. Share the credentials securely with the user.`, { role: successRoleLabel })
    );

    return res.redirect('/admin/users');
  } catch (error) {
    return next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  const t = getT(req);
  const userId = req.params?.id;
  const redirectTo = safeRedirect(req.body?.redirectTo);
  const currentUserRole = req.user?.role || 'ADMIN';
  const isSuperAdmin = currentUserRole === 'SUPER_ADMIN';

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!user) {
      applyFlash(req, 'error', t('admin.users.flash.userNotFound', 'User not found.'));
      return res.redirect(redirectTo);
    }

    // Only super admins can reset passwords
    if (!isSuperAdmin) {
      applyFlash(req, 'error', t('admin.users.flash.onlySuperAdminReset', 'Only super admins can reset passwords.'));
      return res.redirect(redirectTo);
    }

    // Anti-lockout: Do not reset own password via admin user table
    if (user.id === req.user?.id) {
      applyFlash(req, 'error', t('admin.users.flash.cannotResetSelf', 'To change your own password, please use the Change Password menu.'));
      return res.redirect(redirectTo);
    }

    // Super admins cannot reset other super admin passwords
    if (user.role === 'SUPER_ADMIN') {
      applyFlash(req, 'error', t('admin.users.flash.cannotResetSuperAdmin', "You cannot reset another super admin's password."));
      return res.redirect(redirectTo);
    }

    const newPassword = generatePassword(12);
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword }
    });

    const roleLabel = ROLE_LABELS[user.role] || 'User';

    storeGeneratedCredentials(req, {
      username: user.username,
      password: newPassword,
      role: user.role,
      roleLabel
    });

    applyFlash(
      req,
      'success',
      t('admin.users.flash.resetSuccess', `${roleLabel} password reset successfully. Provide the new password to the user.`, { role: roleLabel })
    );

    return res.redirect(redirectTo);
  } catch (error) {
    return next(error);
  }
};

export const toggleStatus = async (req, res, next) => {
  const t = getT(req);
  const userId = req.params?.id;
  const redirectTo = safeRedirect(req.body?.redirectTo);
  const currentUserRole = req.user?.role || 'ADMIN';
  const isSuperAdmin = currentUserRole === 'SUPER_ADMIN';

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!user) {
      applyFlash(req, 'error', t('admin.users.flash.userNotFound', 'User not found.'));
      return res.redirect(redirectTo);
    }

    // Anti-lockout: Cannot deactivate own account
    if (user.id === req.user?.id) {
      applyFlash(req, 'error', t('admin.users.flash.cannotDeactivateSelf', 'You cannot deactivate your own account.'));
      return res.redirect(redirectTo);
    }

    if (user.role === 'SUPER_ADMIN') {
      applyFlash(req, 'error', t('admin.users.flash.cannotDeactivateSuperAdmin', 'Super admin accounts cannot be deactivated from this page.'));
      return res.redirect(redirectTo);
    }

    if (user.role === 'ADMIN' && !isSuperAdmin) {
      applyFlash(req, 'error', t('admin.users.flash.onlySuperAdminStatus', 'Only super admins can change administrator status.'));
      return res.redirect(redirectTo);
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { isActive: !user.isActive }
    });

    const roleLabel = ROLE_LABELS[user.role] || 'User';
    applyFlash(
      req,
      'success',
      updated.isActive
        ? t('admin.users.flash.activatedSuccess', `${roleLabel} account activated successfully.`, { role: roleLabel })
        : t('admin.users.flash.deactivatedSuccess', `${roleLabel} account deactivated successfully.`, { role: roleLabel })
    );

    return res.redirect(redirectTo);
  } catch (error) {
    return next(error);
  }
};

