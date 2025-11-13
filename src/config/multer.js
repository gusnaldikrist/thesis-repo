import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

import { optionalDefaultImport } from '../utils/moduleLoader.js';

const multer = await optionalDefaultImport('multer', () => import('../utils/stubs/multer.js'));

const TEMP_UPLOAD_DIR = path.resolve('public', 'uploads', 'theses', 'temp');

if (!fs.existsSync(TEMP_UPLOAD_DIR)) {
  fs.mkdirSync(TEMP_UPLOAD_DIR, { recursive: true, mode: 0o750 });
}

const sanitizeFilename = (value) => {
  if (!value) {
    return 'upload.pdf';
  }
  const base = path.basename(value).replace(/[^a-zA-Z0-9_.-]+/g, '-');
  return base || 'upload.pdf';
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, TEMP_UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const random = crypto.randomBytes(8).toString('hex');
    const sanitizedOriginal = sanitizeFilename(file.originalname);
    cb(null, `${timestamp}-${random}-${sanitizedOriginal}`);
  }
});

const allowedMimeTypes = new Set(['application/pdf', 'application/x-pdf']);

const fileFilter = (req, file, cb) => {
  const mimeAllowed = allowedMimeTypes.has(file.mimetype);
  const extensionAllowed = typeof file.originalname === 'string' && file.originalname.toLowerCase().endsWith('.pdf');

  if (!mimeAllowed && !extensionAllowed) {
    const error = new Error('Only PDF files are allowed.');
    error.code = 'UNSUPPORTED_TYPE';
    return cb(error);
  }

  return cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    // Absolute upper-bound: appendix allows 20MB, so keep a safe global limit
    fileSize: 20 * 1024 * 1024
  }
});

export const tempUploadDir = TEMP_UPLOAD_DIR;

export default upload;
