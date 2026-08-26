// Shared helpers for XML output (sitemap, OAI-PMH) and absolute base URLs.

export const escapeXml = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');

export const getBaseUrl = (req) => {
  const host = (typeof req.get === 'function' && req.get('host')) || req.headers?.host || 'localhost:3000';
  const protocol =
    req.protocol ||
    (typeof req.get === 'function' && req.get('x-forwarded-proto')) ||
    req.headers?.['x-forwarded-proto'] ||
    'http';
  return `${protocol}://${host}`;
};
