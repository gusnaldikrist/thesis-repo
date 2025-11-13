import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { optionalDefaultImport } from './moduleLoader.js';

const winstonModule = await optionalDefaultImport('winston', () => import('./stubs/winston.js'));
const winston = winstonModule?.default ?? winstonModule ?? {};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const logsDir = path.resolve(__dirname, '..', '..', 'logs');

try {
  await fs.promises.mkdir(logsDir, { recursive: true });
} catch (error) {
  // Ignore directory creation errors in read-only environments
}

const buildTransports = () => {
  const transports = [];
  if (winston?.transports?.File) {
    try {
      transports.push(
        new winston.transports.File({
          filename: path.join(logsDir, 'error.log'),
          level: 'error'
        })
      );
      transports.push(
        new winston.transports.File({
          filename: path.join(logsDir, 'combined.log')
        })
      );
    } catch (error) {
      // Fallback to console transport if file transport fails
    }
  }

  if (winston?.transports?.Console) {
    transports.push(
      new winston.transports.Console({
        level: process.env.NODE_ENV === 'production' ? 'warn' : 'debug'
      })
    );
  }

  return transports;
};

const buildFormat = () => {
  const formatter = winston?.format;
  if (!formatter || typeof formatter.combine !== 'function') {
    return undefined;
  }

  return formatter.combine(
    typeof formatter.timestamp === 'function' ? formatter.timestamp() : undefined,
    typeof formatter.json === 'function' ? formatter.json() : undefined
  );
};

const createFallbackLogger = () => ({
  info: (...args) => console.log('[info]', ...args),
  warn: (...args) => console.warn('[warn]', ...args),
  error: (...args) => console.error('[error]', ...args),
  debug: (...args) => console.debug('[debug]', ...args)
});

let logger;

if (typeof winston?.createLogger === 'function') {
  const transports = buildTransports();
  const format = buildFormat();

  logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    transports: transports.length > 0 ? transports : undefined,
    format,
    exceptionHandlers: transports && transports.length > 0 ? transports : undefined
  });
} else {
  logger = createFallbackLogger();
}

export default logger;
