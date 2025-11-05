const validateRoles = (allowedRoles) => {
  if (!Array.isArray(allowedRoles) || allowedRoles.length === 0) {
    throw new Error('allowedRoles must be a non-empty array of roles.');
  }

  return Object.freeze([...new Set(allowedRoles)]);
};

export function requireRole(allowedRoles = []) {
  const normalizedRoles = validateRoles(allowedRoles);

  return (req, res, next) => {
    const isLoggedIn = req.isAuthenticated && req.isAuthenticated();

    if (!isLoggedIn) {
      if (req.session) {
        req.session.flash = {
          error: 'Please log in to continue.'
        };
      }
      return res.redirect('/login');
    }

    const userRole = req.user?.role;

    if (!userRole || !normalizedRoles.includes(userRole)) {
      return res.status(403).render('errors/403', {
        title: 'Forbidden',
        statusCode: 403,
        message: "You don't have permission to access this page."
      });
    }

    return next();
  };
}

export const requireSuperAdmin = requireRole(['SUPER_ADMIN']);
export const requireAdmin = requireRole(['ADMIN', 'SUPER_ADMIN']);
export const requireStudent = requireRole(['STUDENT']);
export const requireAny = requireRole(['SUPER_ADMIN', 'ADMIN', 'STUDENT']);
