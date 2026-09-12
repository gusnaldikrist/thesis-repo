/**
 * Input Sanitization Utilities
 *
 * Provides functions to sanitize user input for safe processing
 * Security: Prevents injection attacks and invalid input
 */

/**
 * Sanitize search query input
 * - Removes SQL special characters
 * - Limits length
 * - Escapes regex special characters
 *
 * @param {string} input - Raw search query
 * @param {number} maxLength - Maximum allowed length (default: 200)
 * @returns {string} - Sanitized search query
 */
export function sanitizeSearchQuery(input, maxLength = 200) {
  if (typeof input !== 'string') {
    return '';
  }

  // Remove leading/trailing whitespace and normalize spaces
  let sanitized = input.replace(/\s+/g, ' ').trim();

  // Limit length to prevent DoS
  if (sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength);
  }

  // Remove potentially dangerous characters for SQL LIKE/ILIKE
  // Keep alphanumeric, spaces, hyphens, underscores, periods
  sanitized = sanitized.replace(/[^\w\s\-\.@]/gi, '');

  // Escape regex special characters (for future regex use)
  sanitized = sanitized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  return sanitized;
}

/**
 * Sanitize URL input
 * - Validates URL format
 * - Checks for safe protocols
 * - Prevents SSRF attacks
 *
 * @param {string} input - Raw URL
 * @returns {object} - { valid: boolean, url: string, error: string }
 */
export function sanitizeUrl(input) {
  if (typeof input !== 'string' || !input.trim()) {
    return { valid: false, url: '', error: 'URL is required' };
  }

  try {
    const url = new URL(input.trim());

    // Only allow HTTP(S) protocols
    if (!['http:', 'https:'].includes(url.protocol)) {
      return { valid: false, url: '', error: 'Only HTTP and HTTPS protocols are allowed' };
    }

    // Check for SSRF - block private/internal IP ranges
    const hostname = url.hostname.toLowerCase();

    // Block localhost variations
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname.match(/^127\.\d+\.\d+\.\d+$/)) {
      return { valid: false, url: '', error: 'Local URLs are not allowed' };
    }

    // Block private IP ranges (IPv4)
    const ipv4Regex =
      /^(10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|192\.168\.\d+\.\d+|169\.254\.\d+\.\d+)$/;
    if (ipv4Regex.test(hostname)) {
      return { valid: false, url: '', error: 'Private IP addresses are not allowed' };
    }

    // Block IPv6 localhost
    if (hostname === '::1' || hostname === '[::1]') {
      return { valid: false, url: '', error: 'Local URLs are not allowed' };
    }

    // Block link-local IPv6
    if (hostname.match(/^(fe80|fe[c-f]\d):/i)) {
      return { valid: false, url: '', error: 'Link-local addresses are not allowed' };
    }

    return { valid: true, url: url.href, error: null };
  } catch (error) {
    return { valid: false, url: '', error: 'Invalid URL format' };
  }
}

/**
 * Validate and sanitize text input with length constraints
 *
 * @param {string} input - Raw text input
 * @param {number} minLength - Minimum allowed length
 * @param {number} maxLength - Maximum allowed length
 * @returns {object} - { valid: boolean, value: string, error: string }
 */
export function sanitizeTextInput(input, minLength = 0, maxLength = 500) {
  if (typeof input !== 'string') {
    return { valid: false, value: '', error: 'Input must be a string' };
  }

  const trimmed = input.trim();

  if (trimmed.length < minLength) {
    return { valid: false, value: trimmed, error: `Minimum length is ${minLength} characters` };
  }

  if (trimmed.length > maxLength) {
    return { valid: false, value: trimmed, error: `Maximum length is ${maxLength} characters` };
  }

  return { valid: true, value: trimmed, error: null };
}

/**
 * Validate email format with stricter rules
 *
 * @param {string} email - Email address to validate
 * @returns {boolean} - true if valid email
 */
export function isValidEmail(email) {
  if (typeof email !== 'string') {
    return false;
  }

  // More comprehensive email regex
  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

  if (!emailRegex.test(email)) {
    return false;
  }

  // Additional checks
  const [localPart, domain] = email.split('@');

  // Local part should not exceed 64 characters
  if (localPart.length > 64) {
    return false;
  }

  // Domain should have at least one dot and valid TLD
  if (!domain.includes('.') || domain.length > 255) {
    return false;
  }

  // Domain parts should be valid
  const domainParts = domain.split('.');
  for (const part of domainParts) {
    if (part.length === 0 || part.length > 63) {
      return false;
    }
  }

  return true;
}

/**
 * Sanitize filename to prevent path traversal
 *
 * @param {string} filename - Original filename
 * @returns {string} - Sanitized filename
 */
export function sanitizeFilename(filename) {
  if (typeof filename !== 'string') {
    return 'file';
  }

  // Remove directory separators and null bytes
  let sanitized = filename.replace(/[\/\\:\0]/g, '-');

  // Remove .. sequences to prevent path traversal
  sanitized = sanitized.replace(/\.\./g, '');

  // Keep only safe characters: alphanumeric, dash, underscore, dot
  sanitized = sanitized.replace(/[^a-zA-Z0-9_.-]/g, '-');

  // Remove leading dots to prevent hidden files
  sanitized = sanitized.replace(/^\.+/, '');

  // Ensure there's only one extension
  const parts = sanitized.split('.');
  if (parts.length > 2) {
    const extension = parts.pop();
    const basename = parts.join('-');
    sanitized = `${basename}.${extension}`;
  }

  // Default if empty after sanitization
  if (!sanitized || sanitized === '.') {
    sanitized = 'file';
  }

  // Limit length
  if (sanitized.length > 255) {
    const extension = sanitized.split('.').pop();
    const maxBase = 255 - extension.length - 1;
    sanitized = sanitized.substring(0, maxBase) + '.' + extension;
  }

  return sanitized;
}

/**
 * Validate password strength
 * Requirements:
 * - Minimum 12 characters
 * - At least one uppercase letter
 * - At least one lowercase letter
 * - At least one digit
 * - At least one special character
 *
 * @param {string} password - Password to validate
 * @returns {object} - { valid: boolean, errors: string[] }
 */
export function validatePasswordStrength(password) {
  const errors = [];

  if (typeof password !== 'string') {
    return { valid: false, errors: ['Password must be a string'] };
  }

  // Minimum length check
  if (password.length < 12) {
    errors.push('Password must be at least 12 characters long');
  }

  // Maximum length check (prevent DoS)
  if (password.length > 128) {
    errors.push('Password must not exceed 128 characters');
  }

  // Uppercase letter check
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }

  // Lowercase letter check
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }

  // Digit check
  if (!/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  }

  // Special character check
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    errors.push('Password must contain at least one special character (!@#$%^&*()_+-=[]{};\':"|,.<>/?\\)');
  }

  // Check for common weak passwords
  const weakPasswords = [
    'password123',
    'admin123456',
    '12345678901',
    'qwerty123456',
    'welcome12345',
    'password@123'
  ];

  if (weakPasswords.includes(password.toLowerCase())) {
    errors.push('This password is too common. Please choose a more unique password');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Convert string to URL-friendly slug
 *
 * @param {string} value
 * @param {number} maxLength
 * @returns {string}
 */
export function slugify(value, maxLength = 80) {
  if (typeof value !== 'string') {
    return '';
  }
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength);
}

/**
 * Convert string to uppercase code identifier
 *
 * @param {string} value
 * @param {number} maxLength
 * @returns {string}
 */
export function slugifyCode(value, maxLength = 32) {
  if (typeof value !== 'string') {
    return '';
  }
  return value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength);
}

/**
 * Normalize and validate external URL
 * - Prefixes https:// if no protocol scheme provided (e.g. forms.gle/xyz -> https://forms.gle/xyz)
 * - Only allows http: and https: protocols
 * - Rejects unsafe schemes like javascript:, data:, etc.
 *
 * @param {string} input - Raw URL
 * @returns {object} - { valid: boolean, url: string|null, error: string|null }
 */
export function normalizeExternalUrl(input) {
  if (input === undefined || input === null) {
    return { valid: true, url: null, error: null };
  }

  if (typeof input !== 'string') {
    return { valid: false, url: null, error: 'External link must be a valid URL string' };
  }

  const trimmed = input.trim();
  if (trimmed === '') {
    return { valid: true, url: null, error: null };
  }

  // Prepend https:// if no scheme is provided
  let urlToParse = trimmed;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(urlToParse)) {
    urlToParse = `https://${urlToParse}`;
  }

  try {
    const parsed = new URL(urlToParse);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return {
        valid: false,
        url: null,
        error: 'External link must use HTTP or HTTPS protocol'
      };
    }

    return { valid: true, url: parsed.href, error: null };
  } catch (error) {
    return { valid: false, url: null, error: 'Invalid URL format' };
  }
}

/**
 * Strip HTML tags and entities to create clean plain-text excerpt
 * Handles HTML entities, multiple whitespaces, block element breaks, and truncates cleanly.
 *
 * @param {string} html - HTML string
 * @param {number} maxLength - Maximum length (default: 130, for 120-140 target range)
 * @returns {string} - Clean plain-text excerpt
 */
export function stripHtmlToExcerpt(html, maxLength = 130) {
  if (!html || typeof html !== 'string') {
    return '';
  }

  // Remove HTML comments
  let text = html.replace(/<!--[\s\S]*?-->/g, '');

  // Remove non-visual tags and their inner content (scripts, styles, svg, math)
  text = text.replace(/<(script|style|svg|math)\b[\s\S]*?<\/\1>/gi, '');

  // Replace block tags, table elements, and breaks with spaces so words do not collide
  text = text.replace(/<\/?(p|div|h[1-6]|li|blockquote|tr|td|th|table|ul|ol|header|footer|section|article|aside|dt|dd)\b[^>]*>|<br\s*\/?>/gi, ' ');

  // Remove all remaining HTML tags
  text = text.replace(/<[^>]+>/g, '');

  // Decode standard and academic named HTML entities
  const namedEntities = {
    '&nbsp;': ' ',
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&apos;': "'",
    '&ndash;': '–',
    '&mdash;': '—',
    '&hellip;': '…',
    '&copy;': '©',
    '&reg;': '®',
    '&trade;': '™',
    '&bull;': '•',
    '&middot;': '·',
    '&lsquo;': "'",
    '&rsquo;': "'",
    '&ldquo;': '"',
    '&rdquo;': '"',
    '&plusmn;': '±',
    '&times;': '×',
    '&divide;': '÷'
  };

  text = text.replace(
    /&(?:nbsp|amp|lt|gt|quot|apos|ndash|mdash|hellip|copy|reg|trade|bull|middot|lsquo|rsquo|ldquo|rdquo|plusmn|times|divide);|&#39;/gi,
    (match) => namedEntities[match.toLowerCase()] || match
  );

  // Decode decimal & hex numeric entities safely without throwing RangeError on out-of-range code points
  text = text
    .replace(/&#(\d+);/g, (_, code) => {
      const cp = parseInt(code, 10);
      try {
        return cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff)
          ? String.fromCodePoint(cp)
          : '';
      } catch {
        return '';
      }
    })
    .replace(/&#x([a-f0-9]+);/gi, (_, code) => {
      const cp = parseInt(code, 16);
      try {
        return cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff)
          ? String.fromCodePoint(cp)
          : '';
      } catch {
        return '';
      }
    });

  // Collapse whitespace and trim
  text = text.replace(/\s+/g, ' ').trim();

  if (!text) {
    return '';
  }

  if (text.length <= maxLength) {
    return text;
  }

  // Truncate at word boundary within the last 20 characters if possible
  const truncated = text.slice(0, maxLength);
  const lastSpace = truncated.lastIndexOf(' ');
  const clean = (lastSpace > maxLength - 20) ? truncated.slice(0, lastSpace) : truncated;

  // Clean trailing punctuation before appending ellipsis
  const cleanedPunctuation = clean.replace(/[,;:\-–—.\s]+$/, '');
  return cleanedPunctuation ? `${cleanedPunctuation}…` : '';
}

export default {
  sanitizeSearchQuery,
  sanitizeUrl,
  sanitizeTextInput,
  isValidEmail,
  sanitizeFilename,
  validatePasswordStrength,
  slugify,
  slugifyCode,
  normalizeExternalUrl,
  stripHtmlToExcerpt
};

