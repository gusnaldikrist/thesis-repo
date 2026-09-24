import { jest, beforeEach, afterEach } from '@jest/globals';
import prisma from '../src/config/database.js';

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test_db?connect_timeout=1';
process.env.SESSION_SECRET = 'test-secret-key-for-testing-only';
process.env.CSRF_SECRET = process.env.CSRF_SECRET || 'test-csrf-secret-key-for-testing-only';
delete process.env.REDIS_URL;
delete process.env.CACHE_REDIS_URL;
process.env.BACKUP_DIR = './test-backups';
process.env.BACKUP_ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
process.env.BACKUP_ENABLED = 'true';
process.env.BACKUP_RETENTION_DAYS = '30';
process.env.BACKUP_MAX_SIZE_GB = '50';

// Global test timeout
jest.setTimeout(10000);

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
};

// Safe fallback stubs for global middleware and storage metrics
beforeEach(() => {
  if (prisma?.$connect && !jest.isMockFunction(prisma.$connect)) {
    jest.spyOn(prisma, '$connect').mockResolvedValue();
  }
  if (prisma?.systemSetting?.findMany && !jest.isMockFunction(prisma.systemSetting.findMany)) {
    jest.spyOn(prisma.systemSetting, 'findMany').mockResolvedValue([]);
  }
  if (prisma?.service?.findMany && !jest.isMockFunction(prisma.service, 'findMany')) {
    jest.spyOn(prisma.service, 'findMany').mockResolvedValue([]);
  }
  if (prisma?.$queryRawUnsafe && !jest.isMockFunction(prisma.$queryRawUnsafe)) {
    jest.spyOn(prisma, '$queryRawUnsafe').mockResolvedValue([]);
  }
  if (prisma?.thesisFile?.aggregate && !jest.isMockFunction(prisma.thesisFile.aggregate)) {
    jest.spyOn(prisma.thesisFile, 'aggregate').mockResolvedValue({ _sum: { fileSize: 0 } });
  }
  if (prisma?.backupHistory?.aggregate && !jest.isMockFunction(prisma.backupHistory.aggregate)) {
    jest.spyOn(prisma.backupHistory, 'aggregate').mockResolvedValue({ _sum: { fileSize: 0 } });
  }
});

// Cleanup function to run after each test
afterEach(() => {
  jest.clearAllMocks();
});

// Global error handler
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});
