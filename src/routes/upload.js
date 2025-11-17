import { Router } from '../utils/http.js';
import upload from '../config/multer.js';
import { requireAny } from '../middleware/role.js';
import { verifyToken as csrfVerify } from '../middleware/csrfProtection.js';
import { deleteFile as deleteThesisFile, uploadFile as uploadThesisFile } from '../controllers/submissionController.js';

const router = Router();

const singleFileUpload = upload.single('file');

const handleUpload = (req, res, next) => {
  singleFileUpload(req, res, (error) => {
    if (!error) {
      return next();
    }

    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(422).json({ success: false, message: 'File size exceeds the allowed limit.' });
    }

    if (error.code === 'UNSUPPORTED_TYPE') {
      return res.status(422).json({ success: false, message: 'Only PDF files are allowed.' });
    }

    return res.status(400).json({ success: false, message: error.message || 'Upload failed, please try again.' });
  });
};

router.post('/upload/thesis-file', requireAny, csrfVerify, handleUpload, uploadThesisFile);
router.delete('/upload/thesis-file/:id', requireAny, csrfVerify, deleteThesisFile);

export default router;
