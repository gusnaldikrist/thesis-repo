const SUPPORTED_METHODS = ['PUT', 'PATCH', 'DELETE'];

const methodOverride = ({ queryParam = '_method', bodyField = '_method' } = {}) => {
  return (req, res, next) => {
    const originalMethod = (req.method || '').toUpperCase();

    if (originalMethod !== 'POST') {
      if (typeof next === 'function') {
        next();
      }
      return;
    }

    let overrideMethod = null;

    if (bodyField && req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
      const rawOverride = req.body[bodyField];
      if (typeof rawOverride === 'string' && rawOverride.trim()) {
        overrideMethod = rawOverride.trim().toUpperCase();
      }
      if (overrideMethod && bodyField in req.body) {
        delete req.body[bodyField];
      }
    }

    if (!overrideMethod && queryParam && req.query && typeof req.query === 'object') {
      const rawOverride = req.query[queryParam];
      if (typeof rawOverride === 'string' && rawOverride.trim()) {
        overrideMethod = rawOverride.trim().toUpperCase();
      }
    }

    if (overrideMethod && SUPPORTED_METHODS.includes(overrideMethod)) {
      req.originalMethod = req.method; // eslint-disable-line no-param-reassign
      req.method = overrideMethod; // eslint-disable-line no-param-reassign
    }

    if (typeof next === 'function') {
      next();
    }
  };
};

export default methodOverride;
