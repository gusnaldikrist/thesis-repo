import { optionalImport } from '../utils/moduleLoader.js';
import prisma from '../config/database.js';
import { validatePasswordStrength } from '../utils/inputSanitizer.js';

const bcryptModule = await optionalImport('bcrypt', () => import('../utils/stubs/bcrypt.js'));
const bcrypt = bcryptModule?.default ?? bcryptModule;

/**
 * Show change password form
 */
export const showChangePasswordForm = async (req, res) => {
  const renderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  // Get validation errors from session if any
  const validationErrors = req.session?.validationErrors || {};

  // Clear validation errors from session
  if (req.session?.validationErrors) {
    delete req.session.validationErrors;
  }

  return renderer(
    'admin/password/change',
    {
      title: 'Change Password',
      pageTitle: 'Change Password',
      breadcrumbs: [
        { label: 'Dashboard', href: '/admin/dashboard' },
        { label: 'Change Password', href: '/admin/password/change' }
      ],
      validationErrors
    },
    'layouts/admin'
  );
};

/**
 * Process password change
 */
export const changePassword = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    const { currentPassword, newPassword, confirmPassword } = req.body;

    // Validation
    const errors = {};

    if (!currentPassword) {
      errors.currentPassword = 'Current password is required.';
    }

    if (!newPassword) {
      errors.newPassword = 'New password is required.';
    } else {
      // Validate password strength
      const passwordValidation = validatePasswordStrength(newPassword);
      if (!passwordValidation.valid) {
        errors.newPassword = passwordValidation.errors.join(' ');
      }
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your new password.';
    } else if (newPassword !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(errors).length > 0) {
      if (req.session) {
        req.session.validationErrors = errors;
        req.session.flash = {
          error: 'Please correct the highlighted errors.'
        };
      }
      return res.redirect('/admin/password/change');
    }

    // Get user from database
    const user = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!user) {
      if (req.session) {
        req.session.flash = {
          error: 'User not found.'
        };
      }
      return res.redirect('/admin/password/change');
    }

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password);

    if (!isCurrentPasswordValid) {
      if (req.session) {
        req.session.validationErrors = {
          currentPassword: 'Current password is incorrect.'
        };
        req.session.flash = {
          error: 'Current password is incorrect.'
        };
      }
      return res.redirect('/admin/password/change');
    }

    // Check if new password is same as current
    const isSameAsOld = await bcrypt.compare(newPassword, user.password);
    if (isSameAsOld) {
      if (req.session) {
        req.session.validationErrors = {
          newPassword: 'New password must be different from current password.'
        };
        req.session.flash = {
          error: 'New password must be different from current password.'
        };
      }
      return res.redirect('/admin/password/change');
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password
    await prisma.user.update({
      where: { id: userId },
      data: {
        password: hashedPassword,
        updatedAt: new Date()
      }
    });

    // Log password change
    console.log(`[Security] Password changed for user: ${user.username} (${user.role})`);

    // Set success message
    if (req.session) {
      req.session.flash = {
        success: 'Password changed successfully! Please use your new password on next login.'
      };
    }

    return res.redirect('/admin/dashboard');

  } catch (error) {
    console.error('Error changing password:', error);
    return next(error);
  }
};

export default {
  showChangePasswordForm,
  changePassword
};
