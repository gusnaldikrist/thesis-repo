import path from 'path';
import { spawn, execSync } from 'child_process';
import fs from 'fs/promises';
import { createReadStream } from 'fs';
import os from 'os';
import { parseDatabaseUrl, DB_DUMP_TIMEOUT } from '../../config/backup.js';
import prisma from '../../config/database.js';
import logger from '../../utils/logger.js';

/**
 * Restore database from PostgreSQL dump file
 * @param {string} dumpFilePath - Path to dump file
 * @param {Object} options - Restore options
 * @param {boolean} options.clean - Drop database objects before restore
 * @param {boolean} options.dataOnly - Restore only data, skip schema
 * @param {boolean} options.schemaOnly - Restore only schema, skip data
 * @param {boolean} options.createDatabase - Create database if not exists
 * @param {Function} options.onProgress - Progress callback
 * @returns {Promise<Object>} Restore result
 */
export async function restoreDatabase(dumpFilePath, options = {}) {
  const {
    clean = false,
    dataOnly = false,
    schemaOnly = false,
    createDatabase = false,
    onProgress,
  } = options;

  logger.info('Starting database restore', {
    dumpFilePath,
    options: { clean, dataOnly, schemaOnly },
  });

  try {
    // Pre-restore validation
    if (onProgress) onProgress('Validating dump file', 1, 5);
    await validateDumpFile(dumpFilePath);

    // Check database connectivity
    if (onProgress) onProgress('Checking database connectivity', 2, 5);
    await checkDatabaseConnectivity();

    // Get database info before restore
    if (onProgress) onProgress('Gathering pre-restore information', 3, 5);
    const preRestoreInfo = await getDatabaseInfo();

    // Execute restore
    if (onProgress) onProgress('Restoring database', 4, 5);
    const startTime = Date.now();

    await executePgRestore(dumpFilePath, {
      clean,
      dataOnly,
      schemaOnly,
      createDatabase,
      onProgress: (message) => {
        if (onProgress) onProgress(message, 4, 5);
      },
    });

    const duration = Date.now() - startTime;

    // Post-restore validation
    if (onProgress) onProgress('Verifying restore', 5, 5);
    const postRestoreInfo = await getDatabaseInfo();

    const verification = {
      tablesRestored: postRestoreInfo.tableCount - preRestoreInfo.tableCount,
      recordsRestored: postRestoreInfo.recordCount - preRestoreInfo.recordCount,
      preRestore: preRestoreInfo,
      postRestore: postRestoreInfo,
    };

    logger.info('Database restore completed successfully', {
      dumpFilePath,
      duration,
      verification,
    });

    return {
      success: true,
      duration,
      verification,
    };
  } catch (error) {
    logger.error('Database restore failed', {
      error: error.message,
      stack: error.stack,
      dumpFilePath,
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
    execSync('docker --version', { stdio: 'ignore' });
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
 * Check if pg_restore is available in PATH
 * @returns {boolean}
 */
function isPgRestoreAvailable() {
  try {
    execSync(os.platform() === 'win32' ? 'where pg_restore' : 'which pg_restore', { stdio: 'ignore' });
    return true;
  } catch (error) {
    return false;
  }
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
 * Detect if WSL is available on Windows
 * @returns {boolean}
 */
function detectWsl() {
  if (os.platform() !== 'win32') return false;
  try {
    execSync('wsl which pg_restore', { stdio: 'ignore' });
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Convert Windows path to WSL path (/mnt/<drive>/...)
 * @param {string} windowsPath
 * @returns {string}
 */
function toWslPath(windowsPath) {
  const resolved = path.resolve(windowsPath);
  return resolved
    .replace(/^([A-Za-z]):[\\/]?/, (m, d) => `/mnt/${d.toLowerCase()}/`)
    .split(path.sep)
    .join('/');
}

/**
 * Execute pg_restore command (either locally, via Docker, or via WSL)
 * @param {string} dumpFilePath - Path to dump file
 * @param {Object} options - Restore options
 * @returns {Promise<void>}
 */
function executePgRestore(dumpFilePath, options) {
  const { clean, dataOnly, schemaOnly, createDatabase, onProgress } = options;

  return new Promise((resolve, reject) => {
    const dbConfig = parseDatabaseUrl();

    // Build pg_restore arguments
    const args = [
      '-h', dbConfig.host,
      '-p', dbConfig.port,
      '-U', dbConfig.username,
      '-d', dbConfig.database,
      '-v', // Verbose
      '--no-owner',
      '--no-privileges',
    ];

    if (clean) {
      args.push('--clean'); // Drop objects before recreating
      args.push('--if-exists'); // Safely drop only if objects exist
    }

    if (dataOnly) {
      args.push('--data-only');
    }

    if (schemaOnly) {
      args.push('--schema-only');
    }

    if (createDatabase) {
      args.push('--create');
    }

    // Disable triggers during restore for faster operation
    args.push('--disable-triggers');

    args.push(dumpFilePath);

    // Detect execution method
    const dockerContainer = detectDockerContainer();
    const pgRestoreAvailable = isPgRestoreAvailable();
    const wslAvailable = !pgRestoreAvailable && !dockerContainer && detectWsl();

    let command, commandArgs, env;

    if (!pgRestoreAvailable && dockerContainer) {
      // Use Docker exec
      logger.info('Using Docker container for pg_restore', { container: dockerContainer });

      // For Docker, we need to copy the dump file into container or use volume mount
      // Simplify: use docker exec with file that needs to be accessible inside container
      const hostIndex = args.indexOf('-h');
      const portIndex = args.indexOf('-p');

      const dockerArgs = args.filter(arg =>
        arg !== '-h' && arg !== args[hostIndex + 1] &&
        arg !== '-p' && arg !== args[portIndex + 1]
      );

      // Replace host/port with container's localhost
      const pgRestoreArgs = [
        '-h', 'localhost',
        '-p', '5432',
        ...dockerArgs.filter(arg => arg !== dumpFilePath)
      ];

      // We need to copy dump file to container first
      // For now, we'll use stdin approach
      command = 'docker';
      commandArgs = ['exec', '-i', dockerContainer, 'pg_restore', ...pgRestoreArgs];
      env = {
        ...process.env,
        PGPASSWORD: dbConfig.password,
      };

      logger.debug('Executing pg_restore via Docker', {
        container: dockerContainer,
        args: pgRestoreArgs
      });
    } else if (wslAvailable) {
      const wslDumpPath = toWslPath(dumpFilePath);
      const host = dbConfig.host === 'localhost' ? '127.0.0.1' : dbConfig.host;
      const flags = [
        '-h', host,
        '-p', dbConfig.port,
        '-U', dbConfig.username,
        '-d', dbConfig.database,
        '-v',
        '--no-owner',
        '--no-privileges',
        '--disable-triggers',
      ];
      if (clean) {
        flags.push('--clean');
        flags.push('--if-exists');
      }
      if (dataOnly) flags.push('--data-only');
      if (schemaOnly) flags.push('--schema-only');
      if (createDatabase) flags.push('--create');

      const fullCmd = `PGPASSWORD="${dbConfig.password}" pg_restore ${flags.join(' ')} "${wslDumpPath}"`;
      logger.info('Executing pg_restore via WSL fallback', { host, port: dbConfig.port, database: dbConfig.database });
      command = 'wsl';
      commandArgs = ['bash', '-c', fullCmd];
      env = process.env;
    } else if (pgRestoreAvailable) {
      // Use local pg_restore
      command = 'pg_restore';
      commandArgs = args;
      env = {
        ...process.env,
        PGPASSWORD: dbConfig.password,
      };

      logger.debug('Executing local pg_restore', { args: args.filter(a => a !== dbConfig.password) });
    } else {
      reject(new Error('pg_restore command not found and Docker container not detected. Please install PostgreSQL client tools or ensure Docker container is running.'));
      return;
    }

    const pgRestore = spawn(command, commandArgs, {
      env,
      stdio: !pgRestoreAvailable && dockerContainer ? ['pipe', 'pipe', 'pipe'] : ['ignore', 'pipe', 'pipe'],
    });

    // If using Docker, pipe the dump file to stdin
    if (!pgRestoreAvailable && dockerContainer) {
      const readStream = createReadStream(dumpFilePath);
      readStream.pipe(pgRestore.stdin);

      readStream.on('error', (error) => {
        logger.error('Error reading dump file', { error: error.message });
        pgRestore.kill('SIGTERM');
        reject(error);
      });
    }

    let stdout = '';
    let stderr = '';

    pgRestore.stdout.on('data', (data) => {
      const message = data.toString().trim();
      stdout += message + '\n';
      logger.debug('pg_restore stdout:', message);

      if (onProgress && message) {
        onProgress(`Restoring: ${message.substring(0, 50)}...`);
      }
    });

    pgRestore.stderr.on('data', (data) => {
      const message = data.toString().trim();
      stderr += message + '\n';
      // pg_restore sends progress to stderr
      logger.debug('pg_restore stderr:', message);

      if (onProgress && message.includes('processing')) {
        onProgress(`Processing: ${message.substring(0, 50)}...`);
      }
    });

    // Set timeout
    const timeout = setTimeout(() => {
      pgRestore.kill('SIGTERM');
      reject(new Error(`Database restore timeout after ${DB_DUMP_TIMEOUT}ms`));
    }, DB_DUMP_TIMEOUT);

    pgRestore.on('error', (error) => {
      clearTimeout(timeout);

      if (error.code === 'ENOENT') {
        reject(new Error('pg_restore command not found. Please install PostgreSQL client tools.'));
      } else {
        reject(error);
      }
    });

    pgRestore.on('close', (code) => {
      clearTimeout(timeout);

      if (code === 0) {
        resolve();
      } else {
        // Check if it's a warning or non-fatal ignored error
        // Note: in PostgreSQL 11+, pg_restore exits with code 1 if non-fatal errors were ignored
        if (
          stderr.includes('errors ignored on restore') ||
          (stderr.includes('WARNING') && !stderr.includes('FATAL') && !stderr.includes('could not execute query'))
        ) {
          logger.warn('pg_restore completed with warnings or ignored errors', { stderr });
          resolve();
        } else {
          const errorMessage = stderr || stdout || `pg_restore exited with code ${code}`;
          reject(new Error(`Database restore failed: ${errorMessage}`));
        }
      }
    });
  });
}

/**
 * Validate dump file before restore
 * @param {string} dumpFilePath - Path to dump file
 * @returns {Promise<void>}
 */
async function validateDumpFile(dumpFilePath) {
  try {
    // Check file exists
    const stats = await fs.stat(dumpFilePath);

    if (stats.size === 0) {
      throw new Error('Dump file is empty');
    }

    // Check if file is readable
    await fs.access(dumpFilePath, fs.constants.R_OK);

    // Read first few bytes to validate format
    const buffer = Buffer.alloc(5);
    const fileHandle = await fs.open(dumpFilePath, 'r');

    try {
      await fileHandle.read(buffer, 0, 5, 0);

      // Check for PostgreSQL custom format magic bytes
      const magicBytes = buffer.toString('ascii', 0, 5);

      if (magicBytes !== 'PGDMP') {
        throw new Error('Invalid PostgreSQL dump file format. Expected custom format.');
      }
    } finally {
      await fileHandle.close();
    }

    logger.info('Dump file validation successful', {
      dumpFilePath,
      size: stats.size,
    });
  } catch (error) {
    logger.error('Dump file validation failed', {
      error: error.message,
      dumpFilePath,
    });
    throw new Error(`Dump file validation failed: ${error.message}`);
  }
}

/**
 * Check database connectivity
 * @returns {Promise<void>}
 */
async function checkDatabaseConnectivity() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    logger.info('Database connectivity check successful');
  } catch (error) {
    logger.error('Database connectivity check failed', { error: error.message });
    throw new Error(`Database connectivity check failed: ${error.message}`);
  }
}

/**
 * Get database information (table count, record count)
 * @returns {Promise<Object>} Database info
 */
async function getDatabaseInfo() {
  try {
    const tableRes = await prisma.$queryRaw`
      SELECT COUNT(*)::text as count FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    `;
    const recordRes = await prisma.$queryRaw`
      SELECT COALESCE(SUM(n_live_tup), 0)::text as count FROM pg_stat_user_tables
    `;
    return {
      tableCount: parseInt(tableRes[0]?.count, 10) || 0,
      recordCount: parseInt(recordRes[0]?.count, 10) || 0,
    };
  } catch (error) {
    logger.error('Failed to get database info via Prisma', { error: error.message });
    throw error;
  }
}

/**
 * Create a database snapshot (quick backup before restore)
 * @param {string} snapshotPath - Path where snapshot will be saved
 * @returns {Promise<Object>} Snapshot info
 */
export async function createRestorePoint(snapshotPath) {
  logger.info('Creating restore point', { snapshotPath });

  try {
    const dbConfig = parseDatabaseUrl();
    const dockerContainer = detectDockerContainer();
    const pgDumpAvailable = isPgDumpAvailable();
    const wslAvailable = !pgDumpAvailable && !dockerContainer && detectWsl();

    let command, args, env;

    if (dockerContainer && !pgDumpAvailable) {
      // Use docker exec for pg_dump
      logger.debug('Using docker exec for restore point pg_dump', { container: dockerContainer });

      command = 'docker';
      args = [
        'exec',
        dockerContainer,
        'sh', '-c',
        `PGPASSWORD="${dbConfig.password}" pg_dump -h ${dbConfig.host} -p ${dbConfig.port} -U ${dbConfig.username} -d ${dbConfig.database} -F c > /tmp/restore-point.dump`,
      ];
      env = process.env;
    } else if (wslAvailable) {
      const wslSnapshotPath = toWslPath(snapshotPath);
      const host = dbConfig.host === 'localhost' ? '127.0.0.1' : dbConfig.host;
      const fullCmd = `PGPASSWORD="${dbConfig.password}" pg_dump -h ${host} -p ${dbConfig.port} -U ${dbConfig.username} -d ${dbConfig.database} -F c -b -f "${wslSnapshotPath}"`;
      logger.info('Creating restore point via WSL fallback', { host, port: dbConfig.port, database: dbConfig.database });
      command = 'wsl';
      args = ['bash', '-c', fullCmd];
      env = process.env;
    } else if (pgDumpAvailable) {
      // Use local pg_dump
      command = 'pg_dump';
      args = [
        '-h', dbConfig.host,
        '-p', dbConfig.port,
        '-U', dbConfig.username,
        '-d', dbConfig.database,
        '-F', 'c', // Custom format
        '-f', snapshotPath,
      ];
      env = {
        ...process.env,
        PGPASSWORD: dbConfig.password,
      };
    } else {
      throw new Error('pg_dump command not found and Docker container not detected.');
    }

    const pgDump = spawn(command, args, {
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    await new Promise((resolve, reject) => {
      let stderr = '';

      pgDump.on('error', (error) => {
        reject(error);
      });

      pgDump.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      const timeout = setTimeout(() => {
        pgDump.kill('SIGTERM');
        reject(new Error('Restore point creation timeout'));
      }, 5 * 60 * 1000); // 5 minutes

      pgDump.on('close', (code) => {
        clearTimeout(timeout);

        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`Restore point creation failed: ${stderr}`));
        }
      });
    });

    // If using Docker, copy the dump file from container to host
    if (dockerContainer && !isPgDumpAvailable()) {
      logger.debug('Copying restore point from container to host');
      execSync(`docker cp ${dockerContainer}:/tmp/restore-point.dump "${snapshotPath}"`, { stdio: 'ignore' });
    }

    const stats = await fs.stat(snapshotPath);

    logger.info('Restore point created successfully', {
      snapshotPath,
      size: stats.size,
    });

    return {
      success: true,
      path: snapshotPath,
      size: stats.size,
    };
  } catch (error) {
    logger.error('Failed to create restore point', {
      error: error.message,
      snapshotPath,
    });
    throw error;
  }
}

/**
 * Rollback to restore point
 * @param {string} snapshotPath - Path to restore point
 * @returns {Promise<void>}
 */
export async function rollbackToRestorePoint(snapshotPath) {
  logger.info('Rolling back to restore point', { snapshotPath });

  try {
    // Restore from snapshot with clean option
    await restoreDatabase(snapshotPath, {
      clean: true,
      onProgress: (message, step, total) => {
        logger.info(`Rollback progress [${step}/${total}]: ${message}`);
      },
    });

    logger.info('Rollback completed successfully');
  } catch (error) {
    logger.error('Rollback failed', {
      error: error.message,
      snapshotPath,
    });
    throw error;
  }
}

/**
 * Test restore without actually modifying database (dry-run)
 * @param {string} dumpFilePath - Path to dump file
 * @returns {Promise<Object>} Dry-run result with estimated impact
 */
export async function dryRunRestore(dumpFilePath) {
  logger.info('Starting dry-run restore', { dumpFilePath });

  try {
    // Validate dump file
    await validateDumpFile(dumpFilePath);

    // Get current database state
    const currentInfo = await getDatabaseInfo();

    // List objects in dump file
    const dumpContents = await listDumpContents(dumpFilePath);

    logger.info('Dry-run restore completed', {
      dumpFilePath,
      currentState: currentInfo,
      dumpContents,
    });

    return {
      success: true,
      currentState: currentInfo,
      dumpContents,
      estimatedChanges: {
        tablesAffected: dumpContents.tables.length,
        sequencesAffected: dumpContents.sequences.length,
        indexesAffected: dumpContents.indexes.length,
      },
    };
  } catch (error) {
    logger.error('Dry-run restore failed', {
      error: error.message,
      dumpFilePath,
    });
    throw error;
  }
}

/**
 * List contents of dump file
 * @param {string} dumpFilePath - Path to dump file
 * @returns {Promise<Object>} Dump contents
 */
async function listDumpContents(dumpFilePath) {
  const dbConfig = parseDatabaseUrl();
  const dockerContainer = detectDockerContainer();
  const pgRestoreAvailable = isPgRestoreAvailable();
  const wslAvailable = !pgRestoreAvailable && !dockerContainer && detectWsl();

  return new Promise((resolve, reject) => {
    let command, args, env, childProcess;

    if (dockerContainer && !pgRestoreAvailable) {
      // Use docker exec with stdin for pg_restore --list
      logger.debug('Using docker exec for pg_restore --list', { container: dockerContainer });

      command = 'docker';
      args = [
        'exec',
        '-i',
        dockerContainer,
        'sh', '-c',
        `PGPASSWORD="${dbConfig.password}" pg_restore -h ${dbConfig.host} -p ${dbConfig.port} -U ${dbConfig.username} --list`,
      ];
      env = process.env;

      // Spawn with stdin pipe to pass the dump file content
      childProcess = spawn(command, args, {
        env,
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      // Pipe the dump file to stdin
      const fileStream = createReadStream(dumpFilePath);
      fileStream.pipe(childProcess.stdin);

    } else if (wslAvailable) {
      const wslDumpPath = toWslPath(dumpFilePath);
      const host = dbConfig.host === 'localhost' ? '127.0.0.1' : dbConfig.host;
      const fullCmd = `PGPASSWORD="${dbConfig.password}" pg_restore -h ${host} -p ${dbConfig.port} -U ${dbConfig.username} -d ${dbConfig.database} --list "${wslDumpPath}"`;
      logger.info('Listing dump contents via WSL fallback', { host, port: dbConfig.port });

      command = 'wsl';
      args = ['bash', '-c', fullCmd];
      env = process.env;

      childProcess = spawn(command, args, {
        env,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } else if (pgRestoreAvailable) {
      // Use local pg_restore
      command = 'pg_restore';
      args = [
        '-h', dbConfig.host,
        '-p', dbConfig.port,
        '-U', dbConfig.username,
        '-d', dbConfig.database,
        '--list',
        dumpFilePath,
      ];
      env = {
        ...process.env,
        PGPASSWORD: dbConfig.password,
      };

      childProcess = spawn(command, args, {
        env,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } else {
      reject(new Error('pg_restore command not found and Docker container not detected. Please install PostgreSQL client tools or ensure Docker container is running.'));
      return;
    }

    const pgRestore = childProcess;

    pgRestore.on('error', (error) => {
      reject(error);
    });

    let stdout = '';
    let stderr = '';

    pgRestore.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    pgRestore.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    pgRestore.on('close', (code) => {
      if (code === 0 || stdout.length > 0) {
        // Parse output
        const lines = stdout.split('\n');
        const tables = [];
        const sequences = [];
        const indexes = [];

        for (const line of lines) {
          if (line.includes('TABLE')) tables.push(line.trim());
          if (line.includes('SEQUENCE')) sequences.push(line.trim());
          if (line.includes('INDEX')) indexes.push(line.trim());
        }

        resolve({ tables, sequences, indexes });
      } else {
        reject(new Error(`Failed to list dump contents: ${stderr}`));
      }
    });
  });
}

/**
 * Verify database integrity after restore
 * @returns {Promise<Object>} Verification result
 */
export async function verifyDatabaseIntegrity() {
  logger.info('Verifying database integrity');
  try {
    const rows = await prisma.$queryRaw`
      SELECT
        conrelid::regclass::text AS table_name,
        conname::text AS constraint_name,
        pg_get_constraintdef(oid)::text AS constraint_definition
      FROM pg_constraint
      WHERE contype = 'f'
        AND convalidated = false
    `;

    const violations = Array.isArray(rows)
      ? rows.map((r) => `${r.table_name}: ${r.constraint_name} (${r.constraint_definition})`)
      : [];

    return {
      valid: violations.length === 0,
      violations
    };
  } catch (error) {
    logger.error('Failed to verify database integrity via Prisma', { error: error.message });
    throw error;
  }
}

export default {
  restoreDatabase,
  createRestorePoint,
  rollbackToRestorePoint,
  dryRunRestore,
  verifyDatabaseIntegrity,
};
