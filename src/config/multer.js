import multer from 'multer';
import path from 'path';
import fs from 'fs';

const uploadsDir = path.resolve('public', 'uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const sanitizedOriginal = file.originalname.replace(/\s+/g, '-');
    cb(null, `${timestamp}-${sanitizedOriginal}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: Number(process.env.UPLOAD_MAX_SIZE) || 50 * 1024 * 1024
  }
});

export default upload;
