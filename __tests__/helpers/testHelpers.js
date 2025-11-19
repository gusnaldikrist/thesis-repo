import { jest } from '@jest/globals';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';

/**
 * Creates a temporary test directory
 */
export async function createTempDir(prefix = 'test-') {
  const tempDir = path.join('/tmp', `${prefix}${Date.now()}-${crypto.randomBytes(4).toString('hex')}`);
  await fs.mkdir(tempDir, { recursive: true });
  return tempDir;
}

/**
 * Removes a directory recursively
 */
export async function cleanupDir(dirPath) {
  try {
    await fs.rm(dirPath, { recursive: true, force: true });
  } catch (error) {
    // Ignore errors during cleanup
  }
}

/**
 * Creates a temporary test file with content
 */
export async function createTempFile(dir, filename, content = 'test content') {
  const filePath = path.join(dir, filename);
  await fs.writeFile(filePath, content);
  return filePath;
}

/**
 * Generates a mock backup object
 */
export function createMockBackup(overrides = {}) {
  return {
    id: crypto.randomBytes(12).toString('hex'),
    backupType: 'FULL',
    status: 'COMPLETED',
    fileName: `backup-${Date.now()}.tar.gz`,
    filePath: '/backups/test-backup.tar.gz',
    fileSize: BigInt(1024 * 1024), // 1MB
    checksum: crypto.randomBytes(32).toString('hex'),
    isEncrypted: false,
    databaseDumpPath: '/backups/database.dump',
    fileArchivePath: '/backups/files.tar.gz',
    metadataPath: '/backups/metadata.json',
    triggeredById: 'user123',
    triggerType: 'MANUAL',
    startedAt: new Date(),
    completedAt: new Date(),
    errorMessage: null,
    notes: null,
    createdAt: new Date(),
    ...overrides
  };
}

/**
 * Generates a mock restore object
 */
export function createMockRestore(overrides = {}) {
  return {
    id: crypto.randomBytes(12).toString('hex'),
    backupId: crypto.randomBytes(12).toString('hex'),
    status: 'COMPLETED',
    restoredDatabase: true,
    restoredFiles: true,
    createdRestorePoint: true,
    restorePointPath: '/backups/restore-point.tar.gz',
    triggeredById: 'user123',
    startedAt: new Date(),
    completedAt: new Date(),
    errorMessage: null,
    notes: null,
    rolledBack: false,
    rollbackCompletedAt: null,
    createdAt: new Date(),
    ...overrides
  };
}

/**
 * Generates a mock user object
 */
export function createMockUser(overrides = {}) {
  return {
    id: crypto.randomBytes(12).toString('hex'),
    name: 'Test User',
    email: 'test@example.com',
    role: 'SUPER_ADMIN',
    createdAt: new Date(),
    ...overrides
  };
}

/**
 * Creates a mock request object for Express
 */
export function createMockRequest(overrides = {}) {
  return {
    user: createMockUser(),
    body: {},
    params: {},
    query: {},
    session: {},
    flash: jest.fn(),
    ...overrides
  };
}

/**
 * Creates a mock response object for Express
 */
export function createMockResponse() {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    send: jest.fn().mockReturnThis(),
    redirect: jest.fn().mockReturnThis(),
    render: jest.fn().mockReturnThis(),
    download: jest.fn().mockReturnThis(),
    locals: {}
  };
  return res;
}

/**
 * Waits for a specified number of milliseconds
 */
export function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Generates random bytes as a Buffer
 */
export function randomBytes(size = 32) {
  return crypto.randomBytes(size);
}

/**
 * Calculates SHA-256 checksum of a file
 */
export async function calculateChecksum(filePath) {
  const fileBuffer = await fs.readFile(filePath);
  return crypto.createHash('sha256').update(fileBuffer).digest('hex');
}

/**
 * Checks if a file exists
 */
export async function fileExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Gets file size in bytes
 */
export async function getFileSize(filePath) {
  const stats = await fs.stat(filePath);
  return stats.size;
}
