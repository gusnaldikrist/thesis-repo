/**
 * Enhanced CSRF Protection Middleware
 *
 * Provides CSRF protection for:
 * 1. Traditional form submissions (using cookie-based tokens)
 * 2. API endpoints with DELETE/PUT methods (using header-based tokens)
 *
 * Security: Protects against CSRF attacks on state-changing operations
 */

import csrf from 'csrf';

const tokens = new csrf();

const isPlaceholderSecret = (value = '') => {
  const normalized = String(value).trim().toLowerCase();
  return !normalized || normalized === 'change_me' || normalized.startsWith('your_');
};

const csrfPepper = (() => {
  const envValue = process.env.CSRF_SECRET;
  if (isPlaceholderSecret(envValue) || envValue.length < 12) {
    throw new Error('CSRF_SECRET environment variable must be set to a secure value (min 12 characters).');
  }
  return envValue;
})();

const ensureSessionSecret = (req) => {
  if (!req.session) {
    throw new Error('Session is required for CSRF protection but was not initialized.');
  }

  const existing = req.session.csrfSecret;
  const pepperSuffix = `::${csrfPepper}`;

  if (typeof existing === 'string' && existing.endsWith(pepperSuffix)) {
    return { secret: existing, legacySecret: null };
  }

  const legacySecret = typeof existing === 'string' && existing.length ? existing : null;
  const newSecret = `${tokens.secretSync()}${pepperSuffix}`;
  req.session.csrfSecret = newSecret;
  return { secret: newSecret, legacySecret };
};

/**
 * Generate CSRF token for the session
 */
export function generateToken(req, res, next) {
  const { secret } = ensureSessionSecret(req);
  const token = tokens.create(secret);
  res.locals.csrfToken = token;
  req.csrfToken = () => token;

  next();
}

/**
 * Verify CSRF token from request
 * Supports both:
 * - Form body: _csrf field
 * - HTTP Header: X-CSRF-Token or X-XSRF-Token
 */
export function verifyToken(req, res, next) {
  // Skip CSRF check for safe methods
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  // Skip CSRF check for login endpoint (entry point to system)
  if (req.path === '/login' && req.method === 'POST') {
    return next();
  }

  // Skip if no session (shouldn't happen for authenticated routes)
  if (!req.session) {
    return res.status(403).json({
      success: false,
      message: 'CSRF token validation failed: No session'
    });
  }

  // Get token from request (body, query, or header)
  const token =
    req.body?._csrf ||
    req.query?._csrf ||
    req.headers['x-csrf-token'] ||
    req.headers['x-xsrf-token'];

  if (!token) {
    return res.status(403).json({
      success: false,
      message: 'CSRF token missing'
    });
  }

  const { secret, legacySecret } = ensureSessionSecret(req);
  const candidates = [secret, legacySecret].filter(Boolean);
  const valid = candidates.some((candidate) => tokens.verify(candidate, token));

  if (!valid) {
    return res.status(403).json({
      success: false,
      message: 'CSRF token validation failed'
    });
  }

  next();
}

/**
 * Combined middleware for convenience
 * Use on routes that need CSRF protection
 */
export function csrfProtection(req, res, next) {
  generateToken(req, res, (err) => {
    if (err) return next(err);
    verifyToken(req, res, next);
  });
}

export default {
  generateToken,
  verifyToken,
  csrfProtection
};
