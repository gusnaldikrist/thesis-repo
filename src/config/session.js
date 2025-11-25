import { optionalDefaultImport } from '../utils/moduleLoader.js';
import logger from '../utils/logger.js';

const isProduction = process.env.NODE_ENV === 'production';
const trustProxyEnabled = process.env.TRUST_PROXY === 'true' || isProduction;

const isPlaceholderSecret = (value = '') => {
  const normalized = String(value).trim().toLowerCase();
  return !normalized || normalized === 'change_me' || normalized.startsWith('your_');
};

const getRequiredSecret = (key) => {
  const value = process.env[key];
  if (isPlaceholderSecret(value) || value.length < 12) {
    throw new Error(`${key} environment variable must be set to a secure value (min 12 characters).`);
  }
  return value;
};

const parseSessionLifetime = () => {
  const fallback = 1000 * 60 * 60 * 2;
  const parsed = Number(process.env.SESSION_LIFETIME);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const createRedisStoreClass = (session) => {
  if (!session?.Store) {
    throw new Error('express-session Store is unavailable; cannot initialize Redis-backed sessions.');
  }

  const { Store } = session;

  return class RedisSessionStore extends Store {
    constructor(client, options = {}) {
      super();
      this.client = client;
      this.prefix = options.prefix || 'session:';
      this.ttlSeconds = options.ttlSeconds || 7200;
    }

    buildKey(sid) {
      return `${this.prefix}${sid}`;
    }

    async get(sid, callback = () => {}) {
      try {
        const raw = await this.client.get(this.buildKey(sid));
        callback(null, raw ? JSON.parse(raw) : null);
      } catch (error) {
        logger.error(`Redis session store failed to read session ${sid}: ${error.message}`);
        callback(error);
      }
    }

    async set(sid, sessionData, callback = () => {}) {
      try {
        const value = JSON.stringify(sessionData);
        await this.client.setEx(this.buildKey(sid), this.ttlSeconds, value);
        callback(null);
      } catch (error) {
        logger.error(`Redis session store failed to persist session ${sid}: ${error.message}`);
        callback(error);
      }
    }

    async destroy(sid, callback = () => {}) {
      try {
        await this.client.del(this.buildKey(sid));
        callback(null);
      } catch (error) {
        logger.error(`Redis session store failed to destroy session ${sid}: ${error.message}`);
        callback(error);
      }
    }

    async touch(sid, sessionData, callback = () => {}) {
      return this.set(sid, sessionData, callback);
    }
  };
};

const buildRedisStore = async (session, sessionLifetimeMs) => {
  const redisUrl = process.env.REDIS_URL;

  if (!redisUrl) {
    if (isProduction) {
      throw new Error('REDIS_URL must be configured in production to persist sessions.');
    }
    logger.warn('REDIS_URL is not set; using in-memory session store (development use only).');
    return null;
  }

  const redisModule = await optionalDefaultImport('redis', () => import('../utils/stubs/redis.js'));
  const createClient = redisModule?.createClient;

  if (typeof createClient !== 'function') {
    throw new Error('Redis client module is unavailable; cannot initialize session store.');
  }

  const client = createClient({ url: redisUrl });
  client.on?.('error', (error) => logger.error(`Redis session client error: ${error.message}`));

  try {
    if (typeof client.connect === 'function') {
      await client.connect();
    }
  } catch (error) {
    logger.error(`Failed to connect to Redis at ${redisUrl}: ${error.message}`);
    if (isProduction) {
      throw new Error('Unable to establish Redis session store connection.');
    }
    return null;
  }

  const RedisStore = createRedisStoreClass(session);
  const ttlSeconds = Math.max(Math.floor(sessionLifetimeMs / 1000), 60);
  const store = new RedisStore(client, {
    prefix: process.env.SESSION_REDIS_PREFIX || 'session:',
    ttlSeconds
  });

  logger.info('Redis-backed session store initialized.');
  return store;
};

export const createSessionMiddleware = async () => {
  const sessionModule = await optionalDefaultImport('express-session', () =>
    import('../utils/stubs/expressSession.js')
  );

  const session =
    typeof sessionModule === 'function'
      ? sessionModule
      : typeof sessionModule?.default === 'function'
      ? sessionModule.default
      : null;

  if (typeof session !== 'function') {
    throw new Error('express-session module is required to run the server.');
  }

  const sessionSecret = getRequiredSecret('SESSION_SECRET');
  const sessionLifetimeMs = parseSessionLifetime();
  const sessionName = process.env.SESSION_NAME || 'thesis_session';

  const store = await buildRedisStore(session, sessionLifetimeMs);

  // Only set secure cookie if explicitly using HTTPS
  // For HTTP deployment, secure must be false even in production
  const useSecureCookie = process.env.USE_HTTPS === 'true' && trustProxyEnabled;

  return session({
    store: store || undefined,
    secret: sessionSecret,
    name: sessionName,
    resave: false,
    saveUninitialized: false,
    rolling: false,
    proxy: trustProxyEnabled,
    cookie: {
      maxAge: sessionLifetimeMs,
      secure: useSecureCookie,
      sameSite: 'lax',
      httpOnly: true
    }
  });
};

export default createSessionMiddleware;
