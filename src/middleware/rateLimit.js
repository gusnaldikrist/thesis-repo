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

export const generalRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { trustProxy: false }
});

export const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: 'Too many login attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  validate: { trustProxy: false }
});

export const downloadRateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 20,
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
