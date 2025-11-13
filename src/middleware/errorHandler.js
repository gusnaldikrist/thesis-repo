import logger from '../utils/logger.js';

const requestExpectsJson = (req) => {
  const accept = req.headers?.accept || '';
  const contentType = req.headers?.['content-type'] || '';
  return (
    req.xhr ||
    req.headers?.['x-requested-with'] === 'XMLHttpRequest' ||
    accept.includes('application/json') ||
    contentType.includes('application/json') ||
    (req.originalUrl && req.originalUrl.startsWith('/api'))
  );
};

const formatValidationDetails = (details = []) =>
  details.map((detail) => ({
    field: Array.isArray(detail?.path) ? detail.path.join('.') : detail?.context?.label || detail?.path || '',
    message: detail?.message || ''
  }));

const resolveMessage = (req, key, fallback) => {
  if (typeof req?.t === 'function') {
    return req.t(key, fallback);
  }
  return fallback;
};

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const expectsJson = requestExpectsJson(req);
  const status = err.status || err.statusCode || 500;
  const isDevelopment = process.env.NODE_ENV === 'development';

  logger.error('Request processing failed', {
    method: req.method,
    url: req.originalUrl || req.url,
    status,
    stack: err?.stack,
    error: err?.message
  });

  const sendError = (statusCode, message, options = {}) => {
    const fallbackMessage = resolveMessage(req, 'errors.500.description', 'An unexpected error occurred.');
    let resolvedMessage = message || fallbackMessage;
    if (statusCode >= 500 && message === err?.message) {
      resolvedMessage = fallbackMessage;
    }
    const payloadDetails = options.details || null;

    if (expectsJson) {
      const body = { error: resolvedMessage };
      if (payloadDetails) {
        body.details = payloadDetails;
      }
      if (isDevelopment && err?.stack) {
        body.stack = err.stack;
      }
      return res.status(statusCode).json(body);
    }

    const template =
      statusCode === 403
        ? 'errors/403'
        : statusCode === 404
        ? 'errors/404'
        : statusCode >= 500
        ? 'errors/500'
        : 'errors/500';

    const viewModel = {
      statusCode,
      message: resolvedMessage,
      title: options.title || resolvedMessage,
      details: payloadDetails,
      showStack: isDevelopment,
      stack: isDevelopment && err?.stack ? err.stack : null
    };

    return res.status(statusCode).render(template, viewModel);
  };

  if (err.code === 'P2002') {
    return sendError(400, resolveMessage(req, 'errors.duplicate', 'Duplicate entry. This record already exists.'), {
      title: resolveMessage(req, 'errors.validation', 'Validation error')
    });
  }

  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return sendError(400, resolveMessage(req, 'errors.file_size_limit', 'File size exceeds limit.'));
    }
    return sendError(400, resolveMessage(req, 'errors.upload_failed', 'File upload failed.'));
  }

  if (err.name === 'ValidationError') {
    const details = formatValidationDetails(err.details || []);
    return sendError(400, resolveMessage(req, 'errors.validation', 'Validation failed.'), {
      details
    });
  }

  if (err.code === 'EBADCSRFTOKEN') {
    return sendError(403, resolveMessage(req, 'errors.csrf', 'Security verification failed. Please refresh the page and try again.'), {
      title: resolveMessage(req, 'errors.csrf_title', 'Security check failed')
    });
  }

  if (status === 403) {
    return sendError(403, err.message || resolveMessage(req, 'errors.403.description', "You don't have permission to access this page."));
  }

  if (status === 404) {
    return sendError(404, err.message || resolveMessage(req, 'errors.404.description', 'The page you are looking for was not found.'));
  }

  return sendError(status, err.message);
};

export default errorHandler;
