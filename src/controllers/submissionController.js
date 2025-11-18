import fs from 'fs';
import path from 'path';

import prisma from '../config/database.js';
import {
  calculateChecksum,
  deleteFile as deletePhysicalFile,
  ensureDiskSpace,
  getFileSize,
  normalizeStoredPath,
  validatePDF
} from '../utils/fileHandler.js';
import { MAX_FILE_SIZE, MAX_TOTAL_UPLOAD_SIZE, isSupportedMimeType } from '../constants/thesisFiles.js';
import { sanitizeUrl } from '../utils/inputSanitizer.js';
import { buildCacheKey, deleteCache } from '../services/cacheService.js';

const isPrismaUnavailable = (error) =>
  typeof error?.message === 'string' && error.message.includes('@prisma/client is not installed');

const sanitize = (value) => (typeof value === 'string' ? value.trim() : '');

const slugify = (value) =>
  value
    .toString()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');

const toStoredFilename = async (directory, label, originalExt = '.pdf') => {
  const base = slugify(label) || 'dokumen';
  const ext = originalExt && originalExt.startsWith('.') ? originalExt.toLowerCase() : '.pdf';
  let attempt = 0;
  while (attempt < 50) {
    const suffix = attempt === 0 ? '' : `-${attempt}`;
    const candidate = `${base}${suffix}${ext}`;
    const candidatePath = path.join(directory, candidate);
    try {
      await fs.promises.access(candidatePath, fs.constants.F_OK);
      attempt += 1;
    } catch (error) {
      return { filename: candidate, absolutePath: candidatePath };
    }
  }
  // fallback unique timestamp
  const timestamped = `${base}-${Date.now()}${ext}`;
  return { filename: timestamped, absolutePath: path.join(directory, timestamped) };
};

const renameUploadedFile = async (file, label) => {
  if (!file?.path) {
    return file;
  }
  const directory = path.dirname(file.path);
  const originalExt = path.extname(file.originalname || file.filename || '') || '.pdf';
  try {
    const { filename, absolutePath } = await toStoredFilename(directory, label, originalExt);
    if (path.resolve(file.path) !== path.resolve(absolutePath)) {
      await fs.promises.rename(file.path, absolutePath);
    }
    file.path = absolutePath;
    file.filename = filename;
  } catch (error) {
    // fallback: keep original path/filename
  }
  return file;
};

const formatFileRecord = (file) => {
  if (!file) return null;
  const relativePath = file.filePath?.startsWith('public')
    ? `/${file.filePath.replace(/^public\/?/, '')}`
    : file.filePath;
  const isExternal = Boolean(file.isExternal);
  return {
    id: file.id,
    label: file.label,
    isExternal,
    externalUrl: file.externalUrl || null,
    accessLevel: (file.accessLevel || 'PUBLIC').toUpperCase(),
    embargoUntil: file.embargoUntil || null,
    embargoReason: file.embargoReason || null,
    fileType: file.fileType || 'OTHER',
    filename: file.filename,
    originalFilename: file.originalFilename,
    fileSize: file.fileSize ?? 0,
    mimeType: file.mimeType,
    url: isExternal ? file.externalUrl : relativePath,
    uploadedAt: file.updatedAt || file.createdAt,
    hasFile: !isExternal && Boolean(relativePath),
    sequenceOrder: file.sequenceOrder ?? 0
  };
};

const sumFileSizes = (files = []) =>
  files.reduce((total, file) => total + (file?.fileSize || 0), 0);

const computeNextSequenceOrder = (files = []) => {
  if (!files.length) {
    return 1;
  }
  const highest = files.reduce(
    (max, file) => (typeof file.sequenceOrder === 'number' && file.sequenceOrder > max ? file.sequenceOrder : max),
    0
  );
  return highest + 1;
};

const findThesisById = (thesisId) =>
  prisma.thesis.findUnique({
    where: { id: thesisId },
    include: { files: true, submitter: true }
  });

export const uploadFile = async (req, res) => {
  const userId = req.user?.id;
  if (!userId) {
    if (req.file?.path) {
      await deletePhysicalFile(req.file.path).catch(() => {});
    }
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  const sourceType = String(req.body?.sourceType || 'FILE').toUpperCase();
  const fileType = 'OTHER';
  let label = sanitize(req.body?.label);
  const externalUrl = sanitize(req.body?.externalUrl);
  const fileId = sanitize(req.body?.fileId);

  const rawAccessLevel = sanitize(req.body?.accessLevel)?.toUpperCase();
  const accessLevel = rawAccessLevel === 'RESTRICTED' ? 'RESTRICTED' : 'PUBLIC';
  let embargoUntil = null;
  if (accessLevel === 'RESTRICTED' && req.body?.embargoUntil) {
    const parsed = new Date(req.body.embargoUntil);
    if (Number.isNaN(parsed.getTime())) {
      if (req.file?.path) {
        await deletePhysicalFile(req.file.path).catch(() => {});
      }
      return res.status(422).json({ success: false, message: 'Tanggal embargo tidak valid.' });
    }
    embargoUntil = parsed;
  }
  const embargoReason = accessLevel === 'RESTRICTED' ? sanitize(req.body?.embargoReason) : null;

  if (!label) {
    if (req.file?.path) {
      await deletePhysicalFile(req.file.path).catch(() => {});
    }
    return res.status(422).json({ success: false, message: 'Label is required.' });
  }

  const thesisId = String(req.body?.thesisId || '').trim();
  if (!thesisId) {
    if (req.file?.path) {
      await deletePhysicalFile(req.file.path).catch(() => {});
    }
    return res.status(400).json({ success: false, message: 'Thesis ID is required.' });
  }

  try {
    const thesis = await findThesisById(thesisId);
    if (!thesis) {
      if (req.file?.path) {
        await deletePhysicalFile(req.file.path).catch(() => {});
      }
      return res.status(404).json({ success: false, message: 'Thesis not found.' });
    }

    const existing = fileId ? thesis.files?.find((file) => file.id === fileId) : null;

    if (sourceType === 'LINK') {
      if (!externalUrl) {
        return res.status(422).json({ success: false, message: 'Link URL is required.' });
      }

      // Sanitize and validate URL to prevent SSRF attacks
      const urlValidation = sanitizeUrl(externalUrl);
      if (!urlValidation.valid) {
        return res.status(422).json({ success: false, message: urlValidation.error });
      }

      let storedFile;
      if (existing) {
        storedFile = await prisma.thesisFile.update({
          where: { id: existing.id },
          data: {
            label,
            isExternal: true,
            externalUrl: urlValidation.url, // Use sanitized URL
            filename: null,
            originalFilename: null,
            filePath: null,
            fileSize: null,
            mimeType: null,
            checksum: null,
            fileType,
            accessLevel,
            embargoUntil,
            embargoReason: embargoReason || null,
            sequenceOrder: existing?.sequenceOrder ?? 0
          }
        });
      } else {
        storedFile = await prisma.thesisFile.create({
          data: {
            thesisId: thesis.id,
            label,
            isExternal: true,
            externalUrl: urlValidation.url, // Use sanitized URL
            fileType,
            accessLevel,
            embargoUntil,
            embargoReason: embargoReason || null,
            sequenceOrder: existing?.sequenceOrder ?? computeNextSequenceOrder(thesis.files || [])
          }
        });
      }

      return res.json({ success: true, file: formatFileRecord(storedFile) });
    }

    if (!req.file && !existing) {
      return res.status(400).json({ success: false, message: 'No file uploaded.' });
    }

    let fileSize = 0;
    if (req.file) {
      fileSize = req.file.size || (await getFileSize(req.file.path));

      if (fileSize > MAX_FILE_SIZE) {
        await deletePhysicalFile(req.file.path).catch(() => {});
        return res.status(422).json({ success: false, message: 'File exceeds the 50 MB limit.' });
      }

      if (!isSupportedMimeType(req.file.mimetype)) {
        await deletePhysicalFile(req.file.path).catch(() => {});
        return res.status(422).json({ success: false, message: 'Only PDF files are allowed.' });
      }

      const hasSpace = await ensureDiskSpace(fileSize * 2 || fileSize + 1024 * 1024);
      if (!hasSpace) {
        await deletePhysicalFile(req.file.path).catch(() => {});
        return res.status(507).json({ success: false, message: 'Insufficient storage space available for this upload.' });
      }

      const totalSize = sumFileSizes(thesis.files || []) - (existing?.fileSize || 0) + fileSize;
      if (totalSize > MAX_TOTAL_UPLOAD_SIZE) {
        await deletePhysicalFile(req.file.path).catch(() => {});
        return res.status(422).json({ success: false, message: 'Total upload size exceeds the allowed limit.' });
      }

      const isValidPdf = await validatePDF(req.file.path);
      if (!isValidPdf) {
        await deletePhysicalFile(req.file.path).catch(() => {});
        return res.status(422).json({ success: false, message: 'Only PDF files are allowed.' });
      }

      await fs.promises.chmod(req.file.path, 0o640).catch(() => {});
      await renameUploadedFile(req.file, label);
    }

    let storedFile;
    if (existing) {
      const previousPath = existing.filePath ? path.resolve(existing.filePath) : null;

      storedFile = await prisma.thesisFile.update({
        where: { id: existing.id },
        data: {
          label,
          isExternal: false,
          externalUrl: null,
          fileType,
          ...(req.file
            ? {
                filename: req.file.filename,
                originalFilename: req.file.originalname,
                filePath: normalizeStoredPath(req.file.path),
                fileSize,
                mimeType: req.file.mimetype,
                checksum: await calculateChecksum(req.file.path)
              }
            : {}),
          accessLevel,
          embargoUntil,
          embargoReason: embargoReason || null,
          sequenceOrder: existing?.sequenceOrder ?? 0
        }
      });

      if (req.file && previousPath && previousPath !== storedFile.filePath) {
        await deletePhysicalFile(previousPath).catch(() => {});
      }
    } else {
      storedFile = await prisma.thesisFile.create({
        data: {
          thesisId: thesis.id,
          label,
          isExternal: false,
          externalUrl: null,
          fileType,
          filename: req.file?.filename || null,
          originalFilename: req.file?.originalname || null,
          filePath: req.file ? normalizeStoredPath(req.file.path) : null,
          fileSize: req.file ? fileSize : null,
          mimeType: req.file ? req.file.mimetype : null,
          checksum: req.file ? await calculateChecksum(req.file.path) : null,
          accessLevel,
          embargoUntil,
          embargoReason: embargoReason || null,
          sequenceOrder: existing?.sequenceOrder ?? computeNextSequenceOrder(thesis.files || [])
        }
      });
    }

    // Invalidate cache for this thesis so changes appear immediately on public view
    try {
      const thesisCacheKey = buildCacheKey('thesis', thesisId);
      await deleteCache(thesisCacheKey);
    } catch (cacheError) {
      // Cache invalidation failure shouldn't block the upload
      // eslint-disable-next-line no-console
      console.warn('Failed to invalidate thesis cache after file upload:', cacheError);
    }

    return res.json({ success: true, file: formatFileRecord(storedFile) });
  } catch (error) {
    if (req.file?.path) {
      await deletePhysicalFile(req.file.path).catch(() => {});
    }

    if (isPrismaUnavailable(error)) {
      return res.status(503).json({ success: false, message: 'Database client is unavailable in this environment.' });
    }

    return res.status(500).json({ success: false, message: 'Failed to save file entry.' });
  }
};

export const deleteFile = async (req, res) => {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  const fileId = String(req.params?.id || req.params?.filename || '').trim();
  if (!fileId) {
    return res.status(400).json({ success: false, message: 'File identifier is required.' });
  }

  const thesisId = String(req.query?.thesisId || req.body?.thesisId || '').trim();
  if (!thesisId) {
    return res.status(400).json({ success: false, message: 'Thesis ID is required.' });
  }

  try {
    const thesis = await findThesisById(thesisId);
    if (!thesis) {
      return res.status(404).json({ success: false, message: 'Thesis not found.' });
    }

    const existing = thesis.files?.find((file) => file.id === fileId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'File not found.' });
    }

    await prisma.thesisFile.delete({ where: { id: existing.id } });

    if (!existing.isExternal && existing.filePath) {
      await deletePhysicalFile(path.resolve(existing.filePath)).catch(() => {});
    }

    // Invalidate cache for this thesis so changes appear immediately on public view
    try {
      const thesisCacheKey = buildCacheKey('thesis', thesisId);
      await deleteCache(thesisCacheKey);
    } catch (cacheError) {
      // Cache invalidation failure shouldn't block the deletion
      // eslint-disable-next-line no-console
      console.warn('Failed to invalidate thesis cache after file deletion:', cacheError);
    }

    return res.json({ success: true });
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return res.status(503).json({
        success: false,
        message: 'Database client is unavailable in this environment.'
      });
    }

    return res.status(500).json({ success: false, message: 'Failed to delete file.' });
  }
};

export default {
  uploadFile,
  deleteFile
};
