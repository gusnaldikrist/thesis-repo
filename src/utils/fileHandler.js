import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

import { tempUploadDir } from '../config/multer.js';

const PDF_SIGNATURE = Buffer.from('%PDF');

const FINAL_FILE_NAMES = {
  COVER: 'cover.pdf',
  CHAPTER_1: 'chapter_1.pdf',
  CHAPTER_2: 'chapter_2.pdf',
  CHAPTER_3: 'chapter_3.pdf',
  CHAPTER_4: 'chapter_4.pdf',
  CHAPTER_5: 'chapter_5.pdf',
  BIBLIOGRAPHY: 'bibliography.pdf',
  APPENDIX: 'appendix.pdf',
  OTHER: 'other.pdf'
};

export const sanitizeBasename = (value, fallback = 'file.pdf') => {
  if (!value) {
    return fallback;
  }
  const base = path.basename(value).replace(/[^a-zA-Z0-9_.-]+/g, '-');
  return base || fallback;
};

export const calculateChecksum = async (filePath) => {
  try {
    const hash = crypto.createHash('md5');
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

export const moveFileToStorage = async (tempPath, thesisId, fileType) => {
  if (!tempPath) {
    throw new Error('Missing source path.');
  }

  const uploadsBase = path.resolve('public', 'uploads', 'theses');
  const safeTempPath = path.resolve(tempPath);

  if (!safeTempPath.startsWith(uploadsBase)) {
    const error = new Error('Invalid temporary path.');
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

  const finalName = FINAL_FILE_NAMES[fileType] || `${fileType?.toLowerCase() || 'file'}.pdf`;
  const destination = path.join(finalDir, sanitizeBasename(finalName, `${fileType || 'file'}.pdf`));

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
