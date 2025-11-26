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
      console.log('[Auth] User not authenticated, redirecting to login. Path:', req.path);
      if (req.session) {
        req.session.flash = {
          error: 'Please log in to continue.'
        };
      }
      return res.redirect('/login');
    }

    const userRole = req.user?.role;
    console.log('[Auth] Checking role access. User:', req.user?.username, 'Role:', userRole, 'Required roles:', normalizedRoles, 'Path:', req.path);

    if (!userRole || !normalizedRoles.includes(userRole)) {
      console.error('[Auth] 403 Forbidden - User role:', userRole, 'Required roles:', normalizedRoles, 'User object:', JSON.stringify(req.user), 'Path:', req.path);
      return res.status(403).render('errors/403', {
        title: 'Forbidden',
        statusCode: 403,
        message: "You don't have permission to access this page."
      });
    }

    console.log('[Auth] Access granted for user:', req.user?.username, 'Path:', req.path);
    return next();
  };
}

export const requireSuperAdmin = requireRole(['SUPER_ADMIN']);
export const requireAdmin = requireRole(['ADMIN', 'SUPER_ADMIN']);
export const requireAny = requireRole(['SUPER_ADMIN', 'ADMIN']);
