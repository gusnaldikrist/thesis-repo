import { getLoginPath } from '../config/authPath.js';
import { requireRole } from './role.js';

export function isAuthenticated(req, res, next) {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return next();
  }

  if (req.session) {
    req.session.flash = {
      error: 'Please log in to continue.'
    };
  }
  return res.redirect(getLoginPath());
}

export { requireRole };
