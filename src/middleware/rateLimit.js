import rateLimit from 'express-rate-limit';

export const createRateLimiter = (options = {}) => {
  return rateLimit(options);
};

const downloadRateLimitHandler = (req, res) => {
  const message = 'Too many download requests, try again later.';

  if (typeof res.render === 'function') {
    return res.status(429).render('errors/500', {
      title: 'Download Rate Limit Reached',
      message,
      statusCode: 429
    });
  }

  if (typeof res.json === 'function') {
    return res.status(429).json({ success: false, message });
  }

  return res.status(429).send(message);
};

const isDev = process.env.NODE_ENV !== 'production';

export const generalRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.RATE_LIMIT_MAX || 1000),
  skip: () => isDev,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { trustProxy: false }
});

export const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.LOGIN_RATE_LIMIT_MAX || 20),
  skip: () => isDev,
  message: 'Too many login attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  validate: { trustProxy: false }
});

export const downloadRateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.DOWNLOAD_RATE_LIMIT_MAX || 100),
  skip: () => isDev,
  standardHeaders: true,
  legacyHeaders: false,
  handler: downloadRateLimitHandler,
  message: 'Too many download requests, try again later.',
  validate: { trustProxy: false }
});

export default {
  createRateLimiter,
  downloadRateLimiter,
  generalRateLimiter,
  loginRateLimiter
};
