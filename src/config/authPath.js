/**
 * Admin login path resolver (Backlog Item #10).
 *
 * Default: '/login'. When ADMIN_LOGIN_PATH is set (e.g. '/portal-internal/masuk'),
 * the login form is served only at that hidden path and the default '/login'
 * endpoint redirects to the homepage to deter bot scanning.
 *
 * Security note: this is obscurity, not a security boundary. Rate limiting,
 * CSRF, and credential checks still apply at the custom path.
 */

const PATH_PATTERN = /^\/[A-Za-z0-9/_-]+$/;

export function resolveLoginPath(rawValue) {
  const value = typeof rawValue === 'string' ? rawValue.trim() : '';
  if (!value || value === '/login') {
    return '/login';
  }

  const normalized = value.length > 1 && value.endsWith('/') ? value.slice(0, -1) : value;
  if (normalized === '/' || normalized.length > 100 || !PATH_PATTERN.test(normalized)) {
    console.warn(`[Auth] Invalid ADMIN_LOGIN_PATH "${value}" ignored; falling back to /login`);
    return '/login';
  }
  return normalized;
}

export function getLoginPath() {
  return resolveLoginPath(process.env.ADMIN_LOGIN_PATH);
}
