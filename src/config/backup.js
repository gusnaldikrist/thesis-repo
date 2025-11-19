import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Backup & Restore Configuration
 * Centralized configuration for backup and restore operations
 */

// Backup feature toggle
export const BACKUP_ENABLED = process.env.BACKUP_ENABLED === 'true';

// Directory paths
const ROOT_DIR = path.resolve(__dirname, '../..');
export const BACKUP_BASE_DIR = path.resolve(ROOT_DIR, process.env.BACKUP_DIR || './backups');
export const BACKUP_DATABASE_DIR = path.join(BACKUP_BASE_DIR, 'database');
export const BACKUP_FILES_DIR = path.join(BACKUP_BASE_DIR, 'files');
export const BACKUP_METADATA_DIR = path.join(BACKUP_BASE_DIR, 'metadata');
export const BACKUP_TEMP_DIR = path.join(BACKUP_BASE_DIR, 'temp');

// Upload directory to backup
export const UPLOAD_DIR = path.resolve(ROOT_DIR, 'public/uploads');

// Retention policy
export const BACKUP_RETENTION_DAYS = parseInt(process.env.BACKUP_RETENTION_DAYS || '30', 10);
export const BACKUP_MIN_RETENTION_COUNT = parseInt(process.env.BACKUP_MIN_RETENTION_COUNT || '2', 10);

// Encryption settings
export const BACKUP_ENCRYPTION_ENABLED = process.env.BACKUP_ENCRYPTION_ENABLED === 'true';
export const BACKUP_ENCRYPTION_KEY = process.env.BACKUP_ENCRYPTION_KEY;
export const BACKUP_ENCRYPTION_ALGORITHM = 'aes-256-cbc';

// Backup size limits
export const BACKUP_MAX_SIZE_BYTES = parseInt(process.env.BACKUP_MAX_SIZE_GB || '50', 10) * 1024 * 1024 * 1024;

// Scheduled backup settings
export const BACKUP_SCHEDULE_CRON = process.env.BACKUP_SCHEDULE_CRON || '0 2 * * *'; // Default: 2 AM daily

// Notification settings
export const BACKUP_NOTIFICATION_EMAIL = process.env.BACKUP_NOTIFICATION_EMAIL;

// Backup types
export const BACKUP_TYPES = {
  FULL: 'FULL',
  DATABASE_ONLY: 'DATABASE_ONLY',
  FILES_ONLY: 'FILES_ONLY',
};

// Backup status
export const BACKUP_STATUS = {
  PENDING: 'PENDING',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  DELETED: 'DELETED',
};

// Trigger types
export const BACKUP_TRIGGER_TYPES = {
  MANUAL: 'MANUAL',
  SCHEDULED: 'SCHEDULED',
  API: 'API',
};

// Database backup settings
export const DB_DUMP_FORMAT = 'custom'; // PostgreSQL custom format (-F c)
export const DB_DUMP_TIMEOUT = 30 * 60 * 1000; // 30 minutes

// File archive settings
export const ARCHIVE_COMPRESSION_LEVEL = 6; // Balance between speed and size (0-9)
export const ARCHIVE_CHUNK_SIZE = 64 * 1024; // 64KB chunks for streaming

// Metadata version
export const BACKUP_METADATA_VERSION = '1.0';

// File patterns to exclude from file backup
export const EXCLUDE_PATTERNS = [
  '**/temp/**',
  '**/.DS_Store',
  '**/Thumbs.db',
  '**/*.tmp',
];

/**
 * Parse DATABASE_URL to extract connection parameters
 * @returns {Object} Database connection parameters
 */
export function parseDatabaseUrl() {
  const dbUrl = process.env.DATABASE_URL;

  if (!dbUrl) {
    throw new Error('DATABASE_URL is not configured');
  }

  try {
    const url = new URL(dbUrl);

    return {
      host: url.hostname,
      port: url.port || '5432',
      username: url.username,
      password: url.password,
      database: url.pathname.slice(1).split('?')[0], // Remove leading slash and query params
      url: dbUrl,
    };
  } catch (error) {
    throw new Error(`Invalid DATABASE_URL format: ${error.message}`);
  }
}

/**
 * Generate unique backup filename with timestamp
 * @param {string} type - Backup type (FULL, DATABASE_ONLY, FILES_ONLY)
 * @param {string} extension - File extension (default: tar.gz)
 * @returns {string} Unique filename
 */
export function generateBackupFilename(type = 'FULL', extension = 'tar.gz') {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const randomId = Math.random().toString(36).substring(2, 10);
  const typeSlug = type.toLowerCase().replace(/_/g, '-');

  return `backup-${typeSlug}-${timestamp}-${randomId}.${extension}`;
}

/**
 * Convert bytes to human-readable format
 * @param {number} bytes - Size in bytes
 * @param {number} decimals - Decimal places (default: 2)
 * @returns {string} Human-readable size
 */
export function formatBytes(bytes, decimals = 2) {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB'];

  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

/**
 * Validate backup configuration on startup
 * @throws {Error} If configuration is invalid
 */
export function validateBackupConfig() {
  const errors = [];

  if (BACKUP_ENABLED) {
    if (BACKUP_ENCRYPTION_ENABLED && !BACKUP_ENCRYPTION_KEY) {
      errors.push('BACKUP_ENCRYPTION_KEY is required when encryption is enabled');
    }

    if (BACKUP_ENCRYPTION_KEY && BACKUP_ENCRYPTION_KEY.length < 32) {
      errors.push('BACKUP_ENCRYPTION_KEY must be at least 32 characters long');
    }

    if (BACKUP_RETENTION_DAYS < 1) {
      errors.push('BACKUP_RETENTION_DAYS must be at least 1');
    }

    if (BACKUP_MIN_RETENTION_COUNT < 1) {
      errors.push('BACKUP_MIN_RETENTION_COUNT must be at least 1');
    }

    if (!process.env.DATABASE_URL) {
      errors.push('DATABASE_URL is required for database backups');
    }
  }

  if (errors.length > 0) {
    throw new Error('Backup configuration errors:\n' + errors.join('\n'));
  }
}

/**
 * Get backup retention cutoff date
 * @returns {Date} Date before which backups should be deleted
 */
export function getRetentionCutoffDate() {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - BACKUP_RETENTION_DAYS);
  return cutoffDate;
}

/**
 * Ensure all backup directories exist
 * Call this on app startup
 */
export async function ensureBackupDirectoriesExist() {
  const fs = await import('fs/promises');

  const directories = [
    BACKUP_BASE_DIR,
    BACKUP_DATABASE_DIR,
    BACKUP_FILES_DIR,
    BACKUP_METADATA_DIR,
    BACKUP_TEMP_DIR,
  ];

  for (const dir of directories) {
    await fs.mkdir(dir, { recursive: true });
  }
}

export default {
  BACKUP_ENABLED,
  BACKUP_BASE_DIR,
  BACKUP_DATABASE_DIR,
  BACKUP_FILES_DIR,
  BACKUP_METADATA_DIR,
  BACKUP_TEMP_DIR,
  UPLOAD_DIR,
  BACKUP_RETENTION_DAYS,
  BACKUP_MIN_RETENTION_COUNT,
  BACKUP_ENCRYPTION_ENABLED,
  BACKUP_ENCRYPTION_KEY,
  BACKUP_ENCRYPTION_ALGORITHM,
  BACKUP_MAX_SIZE_BYTES,
  BACKUP_SCHEDULE_CRON,
  BACKUP_NOTIFICATION_EMAIL,
  BACKUP_TYPES,
  BACKUP_STATUS,
  BACKUP_TRIGGER_TYPES,
  DB_DUMP_FORMAT,
  DB_DUMP_TIMEOUT,
  ARCHIVE_COMPRESSION_LEVEL,
  ARCHIVE_CHUNK_SIZE,
  BACKUP_METADATA_VERSION,
  EXCLUDE_PATTERNS,
  parseDatabaseUrl,
  generateBackupFilename,
  formatBytes,
  validateBackupConfig,
  getRetentionCutoffDate,
};
