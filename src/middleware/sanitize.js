import { optionalDefaultImport } from '../utils/moduleLoader.js';

const xssModule = await optionalDefaultImport('xss', () => import('../utils/stubs/xss.js'));
const xssFilter =
  typeof xssModule === 'function'
    ? xssModule
    : typeof xssModule?.default === 'function'
    ? xssModule.default
    : null;

const sanitizeValue = (value) => {
  if (!xssFilter) {
    return value;
  }

  if (typeof value === 'string') {
    return xssFilter(value);
  }

  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }

  if (value && typeof value === 'object') {
    if (value instanceof Date || Buffer.isBuffer?.(value)) {
      return value;
    }

    return Object.entries(value).reduce((acc, [key, val]) => {
      acc[key] = sanitizeValue(val);
      return acc;
    }, Array.isArray(value) ? [] : {});
  }

  return value;
};

const sanitizeMiddleware = () => (req, res, next) => {
  try {
    if (req.body && typeof req.body === 'object') {
      req.body = sanitizeValue(req.body);
    }

    if (req.query && typeof req.query === 'object') {
      req.query = sanitizeValue(req.query);
    }

    if (req.params && typeof req.params === 'object') {
      req.params = sanitizeValue(req.params);
    }
  } catch (error) {
    return next(error);
  }

  return next();
};

export default sanitizeMiddleware;
