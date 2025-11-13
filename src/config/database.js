import { optionalImport, optionalDefaultImport } from '../utils/moduleLoader.js';
import logger from '../utils/logger.js';

const prismaModule = await optionalImport('@prisma/client', () => import('../utils/stubs/prismaClient.js'));
const PrismaClient =
  prismaModule?.PrismaClient ?? prismaModule?.default?.PrismaClient ?? prismaModule?.default ?? prismaModule;

let prisma = null;

const buildLogConfig = () => {
  const base = [
    { level: 'error', emit: 'stdout' },
    { level: 'warn', emit: 'stdout' },
  ];

  const enableQueryLog = String(process.env.PRISMA_LOG_QUERIES || '').toLowerCase();
  if (['1', 'true', 'yes', 'on', 'debug'].includes(enableQueryLog)) {
    base.push({ level: 'query', emit: 'event' });
  }

  return base;
};

const slowQueryThreshold = Number(process.env.PRISMA_SLOW_QUERY_THRESHOLD || 1000);

const instantiateClient = () => {
  if (prisma) {
    return prisma;
  }

  prisma = new PrismaClient({ log: buildLogConfig() });

  if (typeof prisma?.$on === 'function') {
    prisma.$on('query', (event) => {
      if (!event) return;
      if (Number(event.duration) >= slowQueryThreshold) {
        logger.warn?.('Prisma slow query detected', {
          duration: event.duration,
          query: event.query,
          params: event.params,
        });
      }
    });
  }

  return prisma;
};

try {
  const instrumentationModule = await optionalDefaultImport('@prisma/instrumentation', () => ({}));
  const register = instrumentationModule?.register ?? instrumentationModule?.default?.register;
  if (typeof register === 'function') {
    register();
  }
} catch (error) {
  logger.info?.('Prisma instrumentation unavailable', { message: error?.message });
}

export default instantiateClient();
