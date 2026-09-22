import { jest } from '@jest/globals';

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test_db';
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

// Cleanup function to run after each test
afterEach(() => {
  jest.clearAllMocks();
});

// Global error handler
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});
