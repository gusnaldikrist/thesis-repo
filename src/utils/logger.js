import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import winston from 'winston';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const logsDir = path.resolve(__dirname, '..', '..', 'logs');

try {
  await fs.promises.mkdir(logsDir, { recursive: true });
} catch (error) {
  // Ignore directory creation errors
}

const transports = [
  new winston.transports.File({
    filename: path.join(logsDir, 'error.log'),
    level: 'error'
  }),
  new winston.transports.File({
    filename: path.join(logsDir, 'combined.log')
  }),
  new winston.transports.Console({
    level: process.env.NODE_ENV === 'production' ? 'warn' : 'debug'
  })
];

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports,
  exceptionHandlers: transports
});

export default logger;
