import { Router } from '../utils/http.js';
import passport from '../config/passport.js';
import { loginRateLimiter } from '../middleware/rateLimit.js';
import { generateToken } from '../middleware/csrfProtection.js';

const router = Router();

const redirectByRole = (role) => {
  if (role === 'ADMIN' || role === 'SUPER_ADMIN') {
    return '/admin/dashboard';
  }
  if (role === 'STUDENT') {
    return '/student/dashboard';
  }
  return '/';
};

router.get('/login', generateToken, (req, res) => {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return res.redirect(redirectByRole(req.user.role));
  }

  return res.render('auth/login', {
    title: 'Login'
  });
});

router.post('/login', loginRateLimiter, (req, res, next) => {
  passport.authenticate('local', (err, user, info) => {
    if (err) {
      return next(err);
    }
    if (!user) {
      if (req.session) {
        req.session.flash = {
          error: info?.message || 'Invalid login credentials.'
        };
      }
      return res.redirect('/login');
    }

    // Regenerate session to prevent session fixation attacks
    if (req.session) {
      return req.session.regenerate((regenerateErr) => {
        if (regenerateErr) {
          console.error('[Auth] Session regeneration failed:', regenerateErr);
          return next(regenerateErr);
        }

        // Login user after session regeneration
        return req.logIn(user, (loginError) => {
          if (loginError) {
            console.error('[Auth] Login failed after session regeneration:', loginError);
            return next(loginError);
          }

          // Ensure session is saved before redirect
          return req.session.save((saveErr) => {
            if (saveErr) {
              console.error('[Auth] Session save failed:', saveErr);
              return next(saveErr);
            }
            console.log('[Auth] Login successful for user:', user.username, 'role:', user.role);
            return res.redirect(redirectByRole(user.role));
          });
        });
      });
    }

    // Fallback if no session (shouldn't happen normally)
    return req.logIn(user, (loginError) => {
      if (loginError) {
        console.error('[Auth] Login failed (no session):', loginError);
        return next(loginError);
      }
      console.log('[Auth] Login successful (no session) for user:', user.username);
      return res.redirect(redirectByRole(user.role));
    });
  })(req, res, next);
});

router.get('/logout', (req, res, next) => {
  if (!req.isAuthenticated || !req.isAuthenticated()) {
    return res.redirect('/login');
  }

  req.logout((err) => {
    if (err) {
      return next(err);
    }
    if (req.session) {
      req.session.flash = {
        success: 'You have been logged out successfully.'
      };
    }
    return res.redirect('/login');
  });
});

export default router;
