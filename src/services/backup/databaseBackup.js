import { spawn, execSync } from 'child_process';
import fs from 'fs/promises';
import { createReadStream, createWriteStream } from 'fs';
import crypto from 'crypto';
import path from 'path';
import os from 'os';
import {
  parseDatabaseUrl,
  DB_DUMP_FORMAT,
  DB_DUMP_TIMEOUT,
} from '../../config/backup.js';
import logger from '../../utils/logger.js';

/**
 * Create PostgreSQL database backup using pg_dump
 * @param {string} outputPath - Path where dump file will be saved
 * @param {Object} options - Backup options
 * @param {boolean} options.verbose - Enable verbose logging
 * @param {boolean} options.blobs - Include large objects (default: true)
 * @returns {Promise<Object>} Backup result with path and metadata
 */
export async function createDatabaseBackup(outputPath, options = {}) {
  const { verbose = true, blobs = true } = options;

  logger.info('Starting database backup', { outputPath });

  try {
    // Parse database connection parameters
    const dbConfig = parseDatabaseUrl();

    // Validate output directory exists
    const outputDir = path.dirname(outputPath);
    await fs.mkdir(outputDir, { recursive: true });

    // Build pg_dump command arguments
    const args = [
      '-h', dbConfig.host,
      '-p', dbConfig.port,
      '-U', dbConfig.username,
      '-d', dbConfig.database,
      '-F', 'c', // Custom format (compressed)
    ];

    if (blobs) {
      args.push('-b'); // Include large objects
    }

    if (verbose) {
      args.push('-v'); // Verbose mode
    }

    args.push('-f', outputPath); // Output file

    // Execute pg_dump
    const startTime = Date.now();
    await executePgDump(args, dbConfig.password);
    const duration = Date.now() - startTime;

    // Validate the dump file
    const stats = await fs.stat(outputPath);

    if (stats.size === 0) {
      throw new Error('Database dump file is empty');
    }

    // Calculate checksum
    const checksum = await calculateFileChecksum(outputPath);

    logger.info('Database backup completed successfully', {
      outputPath,
      size: stats.size,
      duration,
      checksum,
    });

    return {
      success: true,
      path: outputPath,
      size: stats.size,
      checksum,
      duration,
    };
  } catch (error) {
    logger.error('Database backup failed', {
      error: error.message,
      stack: error.stack,
      outputPath,
    });
    throw error;
  }
}

/**
 * Detect if PostgreSQL is running in Docker
 * @returns {string|null} Docker container name or null if not using Docker
 */
function detectDockerContainer() {
  try {
    // Check if Docker is available
    execSync('docker --version', { stdio: 'ignore' });

    // Try to find PostgreSQL container
    const containers = execSync('docker ps --format "{{.Names}}"', { encoding: 'utf8' });
    const postgresContainer = containers.split('\n').find(name =>
      name.toLowerCase().includes('postgres') || name.toLowerCase().includes('thesis')
    );

    if (postgresContainer) {
      logger.debug('Detected PostgreSQL Docker container', { container: postgresContainer });
      return postgresContainer.trim();
    }
  } catch (error) {
    logger.debug('Docker not available or no PostgreSQL container found');
  }

  return null;
}

/**
 * Check if pg_dump is available in PATH
 * @returns {boolean}
 */
function isPgDumpAvailable() {
  try {
    execSync(os.platform() === 'win32' ? 'where pg_dump' : 'which pg_dump', { stdio: 'ignore' });
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Execute pg_dump command (either locally or via Docker)
 * @param {Array<string>} args - Command arguments
 * @param {string} password - Database password
 * @returns {Promise<void>}
 */
function executePgDump(args, password) {
  return new Promise((resolve, reject) => {
    // Detect execution method
    const dockerContainer = detectDockerContainer();
    const pgDumpAvailable = isPgDumpAvailable();

    let command, commandArgs, env;

    if (!pgDumpAvailable && dockerContainer) {
      // Use Docker exec
      logger.info('Using Docker container for pg_dump', { container: dockerContainer });

      // Extract database info from args
      const hostIndex = args.indexOf('-h');
      const portIndex = args.indexOf('-p');
      const userIndex = args.indexOf('-U');
      const dbIndex = args.indexOf('-d');
      const outputIndex = args.indexOf('-f');

      const database = args[dbIndex + 1];
      const username = args[userIndex + 1];
      const outputPath = args[outputIndex + 1];

      // Build Docker exec command
      // We'll dump to stdout and redirect to file from host
      const dockerArgs = args.filter(arg =>
        arg !== '-h' && arg !== args[hostIndex + 1] && // Remove host
        arg !== '-p' && arg !== args[portIndex + 1] && // Remove port
        arg !== '-f' && arg !== outputPath // Remove output file
      );

      // Add host as localhost (inside container)
      const pgDumpArgs = [
        '-h', 'localhost',
        '-p', '5432',
        ...dockerArgs
      ];

      command = 'docker';
      commandArgs = ['exec', '-i', dockerContainer, 'pg_dump', ...pgDumpArgs];
      env = {
        ...process.env,
        PGPASSWORD: password,
      };

      logger.debug('Executing pg_dump via Docker', {
        container: dockerContainer,
        args: pgDumpArgs.filter(a => a !== password)
      });
    } else if (pgDumpAvailable) {
      // Use local pg_dump
      command = 'pg_dump';
      commandArgs = args;
      env = {
        ...process.env,
        PGPASSWORD: password,
      };

      logger.debug('Executing local pg_dump', { args: args.filter(a => a !== password) });
    } else {
      reject(new Error('pg_dump command not found and Docker container not detected. Please install PostgreSQL client tools or ensure Docker container is running.'));
      return;
    }

    const pgDump = spawn(command, commandArgs, {
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stderr = '';
    let stdout = '';

    // For Docker exec, we need to capture stdout and write to file
    if (!pgDumpAvailable && dockerContainer) {
      const outputPath = args[args.indexOf('-f') + 1];
      const writeStream = createWriteStream(outputPath);

      pgDump.stdout.pipe(writeStream);

      writeStream.on('error', (error) => {
        logger.error('Error writing backup file', { error: error.message });
        pgDump.kill('SIGTERM');
        reject(error);
      });
    }

    // Capture stderr for error messages
    pgDump.stderr.on('data', (data) => {
      stderr += data.toString();
      // pg_dump sends progress info to stderr even on success
      logger.debug('pg_dump output:', data.toString().trim());
    });

    // Set timeout
    const timeout = setTimeout(() => {
      pgDump.kill('SIGTERM');
      reject(new Error(`Database backup timeout after ${DB_DUMP_TIMEOUT}ms`));
    }, DB_DUMP_TIMEOUT);

    pgDump.on('error', (error) => {
      clearTimeout(timeout);

      if (error.code === 'ENOENT') {
        reject(new Error('pg_dump command not found. Please install PostgreSQL client tools.'));
      } else {
        reject(error);
      }
    });

    pgDump.on('close', (code) => {
      clearTimeout(timeout);

      if (code === 0) {
        resolve();
      } else {
        const errorMessage = stderr || `pg_dump exited with code ${code}`;
        reject(new Error(`Database backup failed: ${errorMessage}`));
      }
    });
  });
}

/**
 * Validate database dump file
 * @param {string} dumpFilePath - Path to dump file
 * @returns {Promise<Object>} Validation result
 */
export async function validateDatabaseDump(dumpFilePath) {
  logger.info('Validating database dump', { dumpFilePath });

  try {
    // Check file exists
    const stats = await fs.stat(dumpFilePath);

    if (stats.size === 0) {
      throw new Error('Dump file is empty');
    }

    // Read first few bytes to validate PostgreSQL custom format
    const buffer = Buffer.alloc(5);
    const fileHandle = await fs.open(dumpFilePath, 'r');

    try {
      await fileHandle.read(buffer, 0, 5, 0);

      // PostgreSQL custom format magic bytes: "PGDMP"
      const magicBytes = buffer.toString('ascii', 0, 5);

      if (magicBytes !== 'PGDMP') {
        throw new Error('Invalid PostgreSQL dump file format');
      }
    } finally {
      await fileHandle.close();
    }

    // Calculate checksum
    const checksum = await calculateFileChecksum(dumpFilePath);

    logger.info('Database dump validation successful', {
      dumpFilePath,
      size: stats.size,
      checksum,
    });

    return {
      valid: true,
      size: stats.size,
      checksum,
      format: 'PostgreSQL custom format',
    };
  } catch (error) {
    logger.error('Database dump validation failed', {
      error: error.message,
      dumpFilePath,
    });

    return {
      valid: false,
      error: error.message,
    };
  }
}

/**
 * Get database size in bytes
 * @returns {Promise<number>} Database size in bytes
 */
export async function getDatabaseSize() {
  const dbConfig = parseDatabaseUrl();

  return new Promise((resolve, reject) => {
    const args = [
      '-h', dbConfig.host,
      '-p', dbConfig.port,
      '-U', dbConfig.username,
      '-d', dbConfig.database,
      '-t', // Tuples only (no headers)
      '-A', // Unaligned output
      '-c', "SELECT pg_database_size(current_database())",
    ];

    // Detect execution method
    const dockerContainer = detectDockerContainer();
    const psqlAvailable = isPgDumpAvailable(); // pg_dump and psql are usually in the same package

    let command, commandArgs, env;

    if (!psqlAvailable && dockerContainer) {
      // Use Docker exec
      logger.debug('Using Docker container for psql', { container: dockerContainer });

      const hostIndex = args.indexOf('-h');
      const portIndex = args.indexOf('-p');

      const dockerArgs = args.filter(arg =>
        arg !== '-h' && arg !== args[hostIndex + 1] &&
        arg !== '-p' && arg !== args[portIndex + 1]
      );

      const psqlArgs = [
        '-h', 'localhost',
        '-p', '5432',
        ...dockerArgs
      ];

      command = 'docker';
      commandArgs = ['exec', '-i', dockerContainer, 'psql', ...psqlArgs];
      env = {
        ...process.env,
        PGPASSWORD: dbConfig.password,
      };
    } else if (psqlAvailable) {
      command = 'psql';
      commandArgs = args;
      env = {
        ...process.env,
        PGPASSWORD: dbConfig.password,
      };
    } else {
      reject(new Error('psql command not found and Docker container not detected. Please install PostgreSQL client tools.'));
      return;
    }

    const psql = spawn(command, commandArgs, {
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    psql.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    psql.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    psql.on('error', (error) => {
      if (error.code === 'ENOENT') {
        reject(new Error('psql command not found. Please install PostgreSQL client tools.'));
      } else {
        reject(error);
      }
    });

    psql.on('close', (code) => {
      if (code === 0) {
        const size = parseInt(stdout.trim(), 10);

        if (isNaN(size)) {
          reject(new Error('Failed to parse database size'));
        } else {
          resolve(size);
        }
      } else {
        reject(new Error(`Failed to get database size: ${stderr}`));
      }
    });
  });
}

/**
 * Calculate SHA-256 checksum of a file
 * @param {string} filePath - Path to file
 * @returns {Promise<string>} Hex-encoded checksum
 */
export async function calculateFileChecksum(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = createReadStream(filePath);

    stream.on('data', (chunk) => {
      hash.update(chunk);
    });

    stream.on('end', () => {
      resolve(hash.digest('hex'));
    });

    stream.on('error', (error) => {
      reject(error);
    });
  });
}

/**
 * Estimate database backup size (approximate)
 * @returns {Promise<number>} Estimated backup size in bytes
 */
export async function estimateBackupSize() {
  try {
    const dbSize = await getDatabaseSize();

    // Custom format typically compresses to ~30-40% of original size
    // We use 50% as conservative estimate
    const estimatedSize = Math.floor(dbSize * 0.5);

    logger.debug('Database backup size estimated', {
      databaseSize: dbSize,
      estimatedBackupSize: estimatedSize,
    });

    return estimatedSize;
  } catch (error) {
    logger.error('Failed to estimate backup size', { error: error.message });
    // Return 0 if estimation fails
    return 0;
  }
}

export default {
  createDatabaseBackup,
  validateDatabaseDump,
  getDatabaseSize,
  calculateFileChecksum,
  estimateBackupSize,
};
