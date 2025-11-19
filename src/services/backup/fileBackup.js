import archiver from 'archiver';
import { createWriteStream, createReadStream } from 'fs';
import fs from 'fs/promises';
import path from 'path';
import { pipeline } from 'stream/promises';
import { createGunzip } from 'zlib';
import tar from 'tar';
import crypto from 'crypto';
import {
  UPLOAD_DIR,
  ARCHIVE_COMPRESSION_LEVEL,
  EXCLUDE_PATTERNS,
} from '../../config/backup.js';
import logger from '../../utils/logger.js';

const { Extract } = tar;

/**
 * Create tar.gz archive of uploaded files
 * @param {string} sourceDir - Directory to archive (default: UPLOAD_DIR)
 * @param {string} outputPath - Path where archive will be saved
 * @param {Object} options - Archive options
 * @param {Function} options.onProgress - Progress callback (bytesProcessed, totalBytes)
 * @returns {Promise<Object>} Archive result with path and metadata
 */
export async function createFileArchive(sourceDir = UPLOAD_DIR, outputPath, options = {}) {
  const { onProgress } = options;

  logger.info('Starting file archive creation', { sourceDir, outputPath });

  try {
    // Validate source directory exists
    await fs.access(sourceDir);

    // Ensure output directory exists
    const outputDir = path.dirname(outputPath);
    await fs.mkdir(outputDir, { recursive: true });

    // Calculate total size first for progress tracking
    const totalSize = await calculateDirectorySize(sourceDir);

    // Create archive
    const startTime = Date.now();
    const result = await createTarGzArchive(sourceDir, outputPath, totalSize, onProgress);
    const duration = Date.now() - startTime;

    // Get final file stats
    const stats = await fs.stat(outputPath);

    // Calculate checksum
    const checksum = await calculateFileChecksum(outputPath);

    logger.info('File archive created successfully', {
      outputPath,
      originalSize: totalSize,
      compressedSize: stats.size,
      compressionRatio: ((1 - stats.size / totalSize) * 100).toFixed(2) + '%',
      duration,
      checksum,
    });

    return {
      success: true,
      path: outputPath,
      originalSize: totalSize,
      compressedSize: stats.size,
      filesCount: result.filesCount,
      checksum,
      duration,
    };
  } catch (error) {
    logger.error('File archive creation failed', {
      error: error.message,
      stack: error.stack,
      sourceDir,
      outputPath,
    });
    throw error;
  }
}

/**
 * Create tar.gz archive using archiver
 * @param {string} sourceDir - Source directory
 * @param {string} outputPath - Output file path
 * @param {number} totalSize - Total size for progress tracking
 * @param {Function} onProgress - Progress callback
 * @returns {Promise<Object>} Archive metadata
 */
function createTarGzArchive(sourceDir, outputPath, totalSize, onProgress) {
  return new Promise((resolve, reject) => {
    const output = createWriteStream(outputPath);
    const archive = archiver('tar', {
      gzip: true,
      gzipOptions: {
        level: ARCHIVE_COMPRESSION_LEVEL,
      },
    });

    let filesCount = 0;
    let bytesProcessed = 0;

    // Handle output stream events
    output.on('close', () => {
      resolve({
        filesCount,
        bytesArchived: archive.pointer(),
      });
    });

    output.on('error', (error) => {
      reject(error);
    });

    // Handle archive events
    archive.on('error', (error) => {
      reject(error);
    });

    archive.on('warning', (warning) => {
      if (warning.code === 'ENOENT') {
        logger.warn('Archive warning:', warning);
      } else {
        reject(warning);
      }
    });

    archive.on('entry', (entry) => {
      filesCount++;
      bytesProcessed += entry.stats.size;

      if (onProgress && totalSize > 0) {
        const progress = Math.min((bytesProcessed / totalSize) * 100, 100);
        onProgress(bytesProcessed, totalSize, progress);
      }
    });

    // Pipe archive to output
    archive.pipe(output);

    // Add files to archive with exclusion patterns
    archive.glob('**/*', {
      cwd: sourceDir,
      ignore: EXCLUDE_PATTERNS,
      dot: false, // Don't include hidden files
    });

    // Finalize archive
    archive.finalize();
  });
}

/**
 * Calculate total size of directory
 * @param {string} dirPath - Directory path
 * @returns {Promise<number>} Total size in bytes
 */
export async function calculateDirectorySize(dirPath) {
  let totalSize = 0;

  async function traverse(currentPath) {
    const entries = await fs.readdir(currentPath, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(currentPath, entry.name);

      // Skip excluded patterns
      const relativePath = path.relative(dirPath, fullPath);
      if (shouldExclude(relativePath)) {
        continue;
      }

      if (entry.isDirectory()) {
        await traverse(fullPath);
      } else if (entry.isFile()) {
        const stats = await fs.stat(fullPath);
        totalSize += stats.size;
      }
    }
  }

  await traverse(dirPath);
  return totalSize;
}

/**
 * Check if path should be excluded based on patterns
 * @param {string} relativePath - Relative path to check
 * @returns {boolean} True if should be excluded
 */
function shouldExclude(relativePath) {
  return EXCLUDE_PATTERNS.some(pattern => {
    // Convert glob pattern to regex (simplified)
    const regexPattern = pattern
      .replace(/\*\*/g, '.*')
      .replace(/\*/g, '[^/]*')
      .replace(/\?/g, '.');

    const regex = new RegExp(regexPattern);
    return regex.test(relativePath);
  });
}

/**
 * Validate archive integrity
 * @param {string} archivePath - Path to archive file
 * @returns {Promise<Object>} Validation result
 */
export async function validateArchive(archivePath) {
  logger.info('Validating archive', { archivePath });

  try {
    // Check file exists and is not empty
    const stats = await fs.stat(archivePath);

    if (stats.size === 0) {
      throw new Error('Archive file is empty');
    }

    // Try to list archive contents (dry-run extraction)
    const contents = await listArchiveContents(archivePath);

    // Calculate checksum
    const checksum = await calculateFileChecksum(archivePath);

    logger.info('Archive validation successful', {
      archivePath,
      size: stats.size,
      filesCount: contents.length,
      checksum,
    });

    return {
      valid: true,
      size: stats.size,
      filesCount: contents.length,
      checksum,
    };
  } catch (error) {
    logger.error('Archive validation failed', {
      error: error.message,
      archivePath,
    });

    return {
      valid: false,
      error: error.message,
    };
  }
}

/**
 * List contents of tar.gz archive
 * @param {string} archivePath - Path to archive
 * @returns {Promise<Array<string>>} List of file paths in archive
 */
export async function listArchiveContents(archivePath) {
  return new Promise((resolve, reject) => {
    const files = [];
    const extract = new Extract({
      strip: 0,
      onentry: (entry) => {
        files.push(entry.path);
        entry.resume(); // Skip extraction, just list
      },
    });

    const gunzip = createGunzip();
    const fileStream = createReadStream(archivePath);

    fileStream
      .pipe(gunzip)
      .pipe(extract)
      .on('finish', () => {
        resolve(files);
      })
      .on('error', (error) => {
        reject(error);
      });

    fileStream.on('error', (error) => {
      reject(error);
    });

    gunzip.on('error', (error) => {
      reject(error);
    });
  });
}

/**
 * Extract tar.gz archive to destination
 * @param {string} archivePath - Path to archive file
 * @param {string} destinationDir - Directory to extract to
 * @param {Object} options - Extraction options
 * @param {Array<string>} options.selective - Only extract these paths
 * @param {Function} options.onProgress - Progress callback
 * @returns {Promise<Object>} Extraction result
 */
export async function extractArchive(archivePath, destinationDir, options = {}) {
  const { selective, onProgress } = options;

  logger.info('Extracting archive', { archivePath, destinationDir, selective });

  try {
    // Ensure destination directory exists
    await fs.mkdir(destinationDir, { recursive: true });

    // Get total files for progress
    const allFiles = await listArchiveContents(archivePath);
    const filesToExtract = selective || allFiles;
    let extractedCount = 0;

    // Extract archive
    await new Promise((resolve, reject) => {
      const extract = new Extract({
        cwd: destinationDir,
        strip: 0,
        filter: (path) => {
          // If selective extraction, only extract matching paths
          if (selective && !selective.includes(path)) {
            return false;
          }
          return true;
        },
        onentry: (entry) => {
          extractedCount++;

          if (onProgress) {
            const progress = (extractedCount / filesToExtract.length) * 100;
            onProgress(extractedCount, filesToExtract.length, progress);
          }
        },
      });

      const gunzip = createGunzip();
      const fileStream = createReadStream(archivePath);

      fileStream
        .pipe(gunzip)
        .pipe(extract)
        .on('finish', () => {
          resolve();
        })
        .on('error', (error) => {
          reject(error);
        });

      fileStream.on('error', (error) => {
        reject(error);
      });

      gunzip.on('error', (error) => {
        reject(error);
      });
    });

    logger.info('Archive extraction completed', {
      archivePath,
      destinationDir,
      extractedCount,
    });

    return {
      success: true,
      extractedCount,
      destinationDir,
    };
  } catch (error) {
    logger.error('Archive extraction failed', {
      error: error.message,
      stack: error.stack,
      archivePath,
      destinationDir,
    });
    throw error;
  }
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
 * Estimate compressed archive size
 * @param {string} sourceDir - Directory to archive
 * @returns {Promise<number>} Estimated compressed size in bytes
 */
export async function estimateArchiveSize(sourceDir = UPLOAD_DIR) {
  try {
    const originalSize = await calculateDirectorySize(sourceDir);

    // Typical compression ratio for gzip level 6 is ~30-40%
    // We use 40% as conservative estimate
    const estimatedSize = Math.floor(originalSize * 0.4);

    logger.debug('Archive size estimated', {
      originalSize,
      estimatedCompressedSize: estimatedSize,
    });

    return estimatedSize;
  } catch (error) {
    logger.error('Failed to estimate archive size', { error: error.message });
    return 0;
  }
}

export default {
  createFileArchive,
  calculateDirectorySize,
  validateArchive,
  listArchiveContents,
  extractArchive,
  calculateFileChecksum,
  estimateArchiveSize,
};
