import { jest } from '@jest/globals';

/**
 * Mock Prisma Client for testing
 */
export const createPrismaMock = () => {
  return {
    backupHistory: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn()
    },
    restoreHistory: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn()
    },
    user: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn()
    },
    $transaction: jest.fn(async (fn) => {
      if (typeof fn === 'function') {
        return fn({
          backupHistory: this.backupHistory,
          restoreHistory: this.restoreHistory,
          user: this.user
        });
      }
      return fn;
    }),
    $executeRaw: jest.fn(),
    $queryRaw: jest.fn()
  };
};

/**
 * Default mock Prisma instance
 */
export const prismaMock = createPrismaMock();

export default prismaMock;
