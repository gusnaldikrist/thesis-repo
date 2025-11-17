import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

import { tempUploadDir } from '../config/multer.js';
import { sanitizeFilename } from './inputSanitizer.js';

const PDF_SIGNATURE = Buffer.from('%PDF');

export const sanitizeBasename = (value, fallback = 'file.pdf') => {
  if (!value) {
    return fallback;
  }
  // Use centralized filename sanitization for better security
  const sanitized = sanitizeFilename(value);
  return sanitized || fallback;
};

export const calculateChecksum = async (filePath) => {
  try {
    // Use SHA-256 instead of MD5 for better security
    // SHA-256 is cryptographically stronger and resistant to collision attacks
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    return await new Promise((resolve, reject) => {
      stream.on('data', (chunk) => hash.update(chunk));
      stream.on('end', () => resolve(hash.digest('hex')));
      stream.on('error', reject);
    });
  } catch (error) {
    return null;
  }
};

export const getFileSize = async (filePath) => {
  try {
    const stats = await fs.promises.stat(filePath);
    return stats.size;
  } catch (error) {
    return 0;
  }
};

export const validatePDF = async (filePath) => {
  try {
    const handle = await fs.promises.open(filePath, 'r');
    const buffer = Buffer.alloc(PDF_SIGNATURE.length);
    await handle.read(buffer, 0, PDF_SIGNATURE.length, 0);
    await handle.close();
    return buffer.equals(PDF_SIGNATURE);
  } catch (error) {
    return false;
  }
};

export const deleteFile = async (filePath) => {
  if (!filePath) {
    return;
  }
  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
};

const ensureDirectory = async (dir) => {
  await fs.promises.mkdir(dir, { recursive: true, mode: 0o750 });
};

export const moveFileToStorage = async (tempPath, thesisId, targetName) => {
  if (!tempPath) {
    throw new Error('Missing source path.');
  }

  const uploadsBase = path.resolve('public', 'uploads', 'theses');
  const safeTempPath = path.resolve(tempPath);

  // Security: Prevent path traversal attacks
  // Ensure the resolved path is within uploads directory and doesn't contain .. segments
  if (!safeTempPath.startsWith(uploadsBase)) {
    const error = new Error('Invalid temporary path.');
    error.code = 'INVALID_PATH';
    throw error;
  }

  // Additional check: ensure no .. segments in the relative path
  const relativePath = path.relative(uploadsBase, safeTempPath);
  if (relativePath.startsWith('..') || relativePath.includes('..')) {
    const error = new Error('Path traversal attempt detected.');
    error.code = 'INVALID_PATH';
    throw error;
  }

  const exists = await fs.promises
    .access(safeTempPath, fs.constants.F_OK)
    .then(() => true)
    .catch(() => false);

  if (!exists) {
    const error = new Error('Source file not found.');
    error.code = 'FILE_MISSING';
    throw error;
  }

  const finalDir = path.resolve('public', 'uploads', 'theses', String(thesisId));
  await ensureDirectory(finalDir);

  const fallbackName = `thesis-${thesisId}-${Date.now()}.pdf`;
  const finalName = sanitizeBasename(
    targetName?.toLowerCase().endsWith('.pdf') ? targetName : `${targetName || fallbackName}.pdf`,
    fallbackName
  );
  const destination = path.join(finalDir, finalName);

  await deleteFile(destination).catch(() => {});
  await fs.promises.rename(safeTempPath, destination);
  await fs.promises.chmod(destination, 0o640).catch(() => {});

  const checksum = await calculateChecksum(destination);

  return {
    filePath: path.relative(process.cwd(), destination).split(path.sep).join('/'),
    checksum,
    filename: path.basename(destination)
  };
};

export const ensureDiskSpace = async (requiredBytes = 0) => {
  try {
    const stats = await fs.promises.statfs(tempUploadDir);
    if (!stats || typeof stats.bavail !== 'number' || typeof stats.bsize !== 'number') {
      return true;
    }
    const available = stats.bavail * stats.bsize;
    return available > requiredBytes;
  } catch (error) {
    return true;
  }
};

export const normalizeStoredPath = (absolutePath) => {
  if (!absolutePath) {
    return '';
  }
  const relative = path.relative(process.cwd(), absolutePath);
  return relative.split(path.sep).join('/');
};

export const getTempUploadDir = () => tempUploadDir;
