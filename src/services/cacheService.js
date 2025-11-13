import { optionalDefaultImport } from '../utils/moduleLoader.js';
import logger from '../utils/logger.js';

const memoryStore = new Map();

const DEFAULT_TTL_SECONDS = 300;
let redisClientPromise = null;
let redisAvailable = false;

const normalizeTtl = (ttlSeconds) => {
  const numeric = Number(ttlSeconds);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return DEFAULT_TTL_SECONDS;
  }
  return Math.ceil(numeric);
};

const createMemoryEntry = (value, ttlSeconds) => ({
  value,
  expiresAt: Date.now() + ttlSeconds * 1000,
});

const isEntryValid = (entry) => entry && entry.expiresAt && entry.expiresAt > Date.now();

const sanitizeSegment = (segment) => {
  if (segment == null) {
    return 'null';
  }
  if (typeof segment === 'string') {
    return segment
      .trim()
      .replace(/\s+/g, '-')
      .replace(/[^a-zA-Z0-9:_-]/g, '_')
      .toLowerCase();
  }
  if (typeof segment === 'object') {
    return sanitizeSegment(JSON.stringify(segment));
  }
  return String(segment);
};

export const buildCacheKey = (...segments) => {
  const prefix = process.env.CACHE_PREFIX || 'thesis';
  const normalized = segments.map(sanitizeSegment).filter(Boolean);
  return [prefix, ...normalized].join(':');
};

const connectRedis = async () => {
  if (redisClientPromise) {
    return redisClientPromise;
  }

  redisClientPromise = (async () => {
    try {
      const redisModule = await optionalDefaultImport('redis', () => import('../utils/stubs/redis.js'));
      if (!redisModule || typeof redisModule.createClient !== 'function') {
        return null;
      }

      const url = process.env.REDIS_URL || process.env.CACHE_REDIS_URL || undefined;
      const client = redisModule.createClient({ url });

      if (typeof client.on === 'function') {
        client.on('error', (error) => {
          redisAvailable = false;
          if (error && error.message && !/ECONNREFUSED|ENOTFOUND/.test(error.message)) {
            logger.warn?.('Redis client error', { message: error.message });
          }
        });
      }

      if (typeof client.connect === 'function') {
        await client.connect();
      }

      redisAvailable = true;
      return client;
    } catch (error) {
      redisAvailable = false;
      logger.info?.('Redis unavailable, falling back to in-memory cache', {
        error: error?.message,
      });
      return null;
    }
  })();

  return redisClientPromise;
};

const getRedisClient = async () => {
  const client = await connectRedis();
  return client && redisAvailable ? client : null;
};

export const getCache = async (key) => {
  if (!key) return null;

  // Skip Redis if REDIS_URL not set
  if (process.env.REDIS_URL) {
    try {
      const client = await getRedisClient();
      if (client) {
        const value = await client.get(key);
        if (value) {
          return JSON.parse(value);
        }
      }
    } catch (error) {
      logger.warn?.('Failed to read from Redis cache', { message: error?.message });
    }
  }

  const entry = memoryStore.get(key);
  if (isEntryValid(entry)) {
    return entry.value;
  }

  if (entry) {
    memoryStore.delete(key);
  }

  return null;
};

export const setCache = async (key, value, ttlSeconds = DEFAULT_TTL_SECONDS) => {
  if (!key) return;
  const ttl = normalizeTtl(ttlSeconds);

  memoryStore.set(key, createMemoryEntry(value, ttl));

  // Skip Redis if REDIS_URL not set
  if (process.env.REDIS_URL) {
    try {
      const client = await getRedisClient();
      if (client) {
        await client.setEx(key, ttl, JSON.stringify(value));
      }
    } catch (error) {
      logger.warn?.('Failed to write to Redis cache', { message: error?.message });
    }
  }
};

export const deleteCache = async (key) => {
  if (!key) return;
  memoryStore.delete(key);

  try {
    const client = await getRedisClient();
    if (client) {
      await client.del(key);
    }
  } catch (error) {
    logger.warn?.('Failed to delete Redis cache key', { message: error?.message });
  }
};

export const withCache = async (key, ttlSeconds, fetcher, options = {}) => {
  const { skipNull = false } = options;
  if (!key || typeof fetcher !== 'function') {
    return fetcher?.();
  }

  const cached = await getCache(key);
  if (cached != null) {
    return cached;
  }

  const result = await fetcher();
  if (result == null && skipNull) {
    return result;
  }

  await setCache(key, result, ttlSeconds);
  return result;
};

export const resetCache = async () => {
  memoryStore.clear();
  try {
    const client = await getRedisClient();
    if (client && typeof client.flushAll === 'function') {
      await client.flushAll();
    }
  } catch (error) {
    logger.warn?.('Failed to flush Redis cache', { message: error?.message });
  }
};

export default {
  buildCacheKey,
  getCache,
  setCache,
  deleteCache,
  withCache,
  resetCache,
};
