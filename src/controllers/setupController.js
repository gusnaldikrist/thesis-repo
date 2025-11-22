/**
 * Setup Controller
 * Handles initial Super Admin creation when no users exist in the system.
 * This controller is only accessible when the system has no users.
 */

import prisma from '../config/database.js';
import { optionalImport } from '../utils/moduleLoader.js';
import { validatePasswordStrength } from '../utils/inputSanitizer.js';

const bcryptModule = await optionalImport('bcrypt', () => import('../utils/stubs/bcrypt.js'));
const bcrypt = bcryptModule?.default ?? bcryptModule;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;
const USERNAME_REGEX = /^[a-zA-Z0-9._-]+$/;

/**
 * Check if setup is required (no users exist)
 * @returns {Promise<boolean>}
 */
export const isSetupRequired = async () => {
  try {
    const userCount = await prisma.user.count();
    return userCount === 0;
  } catch (error) {
    // If database error, assume setup is not required to avoid blocking
    console.error('Setup check error:', error.message);
    return false;
  }
};

/**
 * Middleware to check if setup is required
 * Redirects to setup page if no users exist
 */
export const requireSetupCheck = async (req, res, next) => {
  try {
    const setupRequired = await isSetupRequired();

    if (setupRequired) {
      // Allow access to setup routes
      if (req.path.startsWith('/admin/setup')) {
        return next();
      }
      // Redirect to setup for other admin routes
      return res.redirect('/admin/setup');
    }

    // Setup not required, continue normally
    // But block access to setup page if users exist
    if (req.path.startsWith('/admin/setup')) {
      return res.redirect('/admin/dashboard');
    }

    return next();
  } catch (error) {
    console.error('Setup check middleware error:', error);
    return next();
  }
};

/**
 * Render setup page
 */
export const showSetupPage = async (req, res) => {
  try {
    const setupRequired = await isSetupRequired();

    if (!setupRequired) {
      // Setup already completed
      if (req.session) {
        req.session.flash = { info: 'Setup has already been completed.' };
      }
      return res.redirect('/login');
    }

    const formData = req.session?.setupFormData || {
      username: '',
      name: '',
      email: ''
    };

    const validationErrors = req.session?.setupValidationErrors || {};

    // Clear session data
    if (req.session) {
      delete req.session.setupFormData;
      delete req.session.setupValidationErrors;
    }

    return res.render('admin/setup', {
      title: 'Initial Setup',
      layout: 'layouts/setup',
      formData,
      validationErrors,
      flash: res.locals.flash || req.session?.flash || {},
      csrfToken: req.csrfToken ? req.csrfToken() : ''
    });
  } catch (error) {
    console.error('Setup page error:', error);
    return res.status(500).render('errors/500', {
      title: 'Error',
      message: 'Unable to load setup page.'
    });
  }
};

/**
 * Process setup form - create Super Admin
 */
export const processSetup = async (req, res) => {
  try {
    const setupRequired = await isSetupRequired();

    if (!setupRequired) {
      if (req.session) {
        req.session.flash = { error: 'Setup has already been completed.' };
      }
      return res.redirect('/login');
    }

    const { username, name, email, password, confirmPassword } = req.body;
    const validationErrors = {};

    // Validate username
    if (!username || typeof username !== 'string' || username.trim().length < 3) {
      validationErrors.username = 'Username must be at least 3 characters.';
    } else if (!USERNAME_REGEX.test(username.trim())) {
      validationErrors.username = 'Username can only contain letters, numbers, dots, underscores, and hyphens.';
    }

    // Validate name
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      validationErrors.name = 'Full name must be at least 2 characters.';
    }

    // Validate email
    if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      validationErrors.email = 'Please provide a valid email address.';
    }

    // Validate password
    if (!password || typeof password !== 'string') {
      validationErrors.password = 'Password is required.';
    } else {
      const passwordValidation = validatePasswordStrength(password);
      if (!passwordValidation.isValid) {
        validationErrors.password = passwordValidation.errors.join(' ');
      }
    }

    // Validate confirm password
    if (password !== confirmPassword) {
      validationErrors.confirmPassword = 'Passwords do not match.';
    }

    // If validation errors, redirect back with errors
    if (Object.keys(validationErrors).length > 0) {
      if (req.session) {
        req.session.setupFormData = {
          username: username?.trim() || '',
          name: name?.trim() || '',
          email: email?.trim() || ''
        };
        req.session.setupValidationErrors = validationErrors;
        req.session.flash = { error: 'Please correct the errors below.' };
      }
      return res.redirect('/admin/setup');
    }

    // Create Super Admin
    const hashedPassword = await bcrypt.hash(password, 10);

    await prisma.user.create({
      data: {
        username: username.trim(),
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password: hashedPassword,
        role: 'SUPER_ADMIN'
      }
    });

    // Setup complete
    if (req.session) {
      req.session.flash = {
        success: 'Super Admin account created successfully! You can now log in.'
      };
    }

    return res.redirect('/login');
  } catch (error) {
    console.error('Setup process error:', error);

    // Check for unique constraint violation
    if (error.code === 'P2002') {
      const field = error.meta?.target?.[0] || 'field';
      if (req.session) {
        req.session.setupFormData = {
          username: req.body.username?.trim() || '',
          name: req.body.name?.trim() || '',
          email: req.body.email?.trim() || ''
        };
        req.session.setupValidationErrors = {
          [field]: `This ${field} is already taken.`
        };
        req.session.flash = { error: 'Please correct the errors below.' };
      }
      return res.redirect('/admin/setup');
    }

    if (req.session) {
      req.session.flash = { error: 'An error occurred during setup. Please try again.' };
    }
    return res.redirect('/admin/setup');
  }
};
