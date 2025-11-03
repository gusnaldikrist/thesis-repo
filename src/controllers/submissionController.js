import fs from 'fs';
import path from 'path';

import prisma from '../config/database.js';
import {
  calculateChecksum,
  deleteFile as deletePhysicalFile,
  ensureDiskSpace,
  getFileSize,
  moveFileToStorage,
  normalizeStoredPath,
  validatePDF
} from '../utils/fileHandler.js';
import { MAX_FILE_SIZE, MAX_TOTAL_UPLOAD_SIZE, isSupportedMimeType } from '../constants/thesisFiles.js';
import {
  RESEARCH_METHODS,
  RESEARCH_METHOD_VALUES,
  normalizeResearchMethod
} from '../constants/researchMethods.js';
import { validateThesis } from '../utils/validators.js';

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

const buildLecturerOptions = (lecturers = []) =>
  lecturers.map((lecturer) => ({
    id: lecturer.id,
    name: lecturer.name,
    department: lecturer.department?.name || 'Unassigned Department',
    label: lecturer.department?.name
      ? `${lecturer.name} – ${lecturer.department.name}`
      : lecturer.name
  }));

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

const buildValidationErrorMap = (details = []) => {
  const map = {};
  details.forEach((detail) => {
    const path = Array.isArray(detail?.path) ? detail.path[0] : detail?.path;
    const key = path || detail?.context?.label;
    if (key && !map[key]) {
      map[key] = detail?.message || 'Invalid value';
    }
  });
  return map;
};





const enforceMaxLength = (value, length) => {
  const sanitized = sanitize(value);
  if (!sanitized) {
    return '';
  }
  if (sanitized.length <= length) {
    return sanitized;
  }
  return sanitized.slice(0, length);
};

const parseGraduationYear = (value) => {
  const year = Number.parseInt(value, 10);
  if (Number.isNaN(year)) {
    return null;
  }
  return year;
};

const parseDate = (value) => {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed;
};

const buildGraduationYears = () => {
  const currentYear = new Date().getFullYear();
  const years = [];
  for (let year = currentYear - 2; year <= currentYear + 1; year += 1) {
    years.push(year);
  }
  return years;
};

const validateDraftPayload = (payload, currentYear, stage = 1) => {
  const errors = {};
  const title = sanitize(payload.title);
  const studentId = sanitize(payload.studentId);
  const departmentId = sanitize(payload.departmentId);
  const graduationYear = parseGraduationYear(payload.graduationYear);
  const abstractId = sanitize(payload.abstractId);
  const abstractEn = sanitize(payload.abstractEn);
  const keywords = sanitize(payload.keywords);
  const keywordsEn = sanitize(payload.keywordsEn);
  const advisor1Id = sanitize(payload.advisor1Id);
  const advisor2Id = sanitize(payload.advisor2Id);
  const examiner1Id = sanitize(payload.examiner1Id);
  const examiner2Id = sanitize(payload.examiner2Id);
  const examiner3Id = sanitize(payload.examiner3Id);
  const researchMethod = normalizeResearchMethod(payload.researchMethod);

  if (!title) {
    errors.title = 'Title is required.';
  } else if (title.length > 500) {
    errors.title = 'Title must be 500 characters or fewer.';
  }

  if (payload.titleEn && sanitize(payload.titleEn).length > 500) {
    errors.titleEn = 'English title must be 500 characters or fewer.';
  }

  if (!studentId) {
    errors.studentId = 'Student ID is required.';
  } else if (!/^\d+$/.test(studentId)) {
    errors.studentId = 'Student ID must contain only digits.';
  }

  if (!departmentId) {
    errors.departmentId = 'Department is required.';
  }

  if (graduationYear === null) {
    errors.graduationYear = 'Graduation year is required.';
  } else if (graduationYear < currentYear - 2 || graduationYear > currentYear + 1) {
    errors.graduationYear = 'Graduation year must be within the allowed range.';
  }

  if (!researchMethod) {
    errors.researchMethod = 'Research method is required.';
  }

  if (stage >= 2) {
    if (abstractId && (abstractId.length < 500 || abstractId.length > 2000)) {
      errors.abstractId = 'Indonesian abstract must be between 500 and 2000 characters.';
    }

    if (abstractEn && (abstractEn.length < 500 || abstractEn.length > 2000)) {
      errors.abstractEn = 'English abstract must be between 500 and 2000 characters.';
    }

    if (!keywords) {
      errors.keywords = 'Keywords are required.';
    }
  }

  if (keywordsEn && keywordsEn.length > 500) {
    errors.keywordsEn = 'English keywords must be 500 characters or fewer.';
  }

  const defenseDate = payload.defenseDate ? parseDate(payload.defenseDate) : null;
  if (payload.defenseDate && !defenseDate) {
    errors.defenseDate = 'Defense date must be a valid date.';
  }

  if (stage >= 3) {
    if (!advisor1Id) {
      errors.advisor1Id = 'Main advisor is required.';
    }

    const selections = [advisor1Id, advisor2Id, examiner1Id, examiner2Id, examiner3Id].filter(Boolean);
    if (selections.length > 0) {
      const seen = new Set();
      const duplicates = new Set();
      selections.forEach((value) => {
        if (seen.has(value)) {
          duplicates.add(value);
        }
        seen.add(value);
      });
      if (duplicates.size > 0) {
        errors.lecturerAssignments = 'Each advisor and examiner must be unique.';
      }
    }
  }

  return {
    errors,
    defenseDate,
    graduationYear,
    researchMethod,
    advisor1Id: advisor1Id || null,
    advisor2Id: advisor2Id || null,
    examiner1Id: examiner1Id || null,
    examiner2Id: examiner2Id || null,
    examiner3Id: examiner3Id || null
  };
};

const buildThesisData = (payload, user, stage, computed = {}) => {
  const includeStep2 = stage >= 2;
  const includeStep3 = stage >= 3;

  return {
    title: enforceMaxLength(payload.title, 500),
    titleEn: enforceMaxLength(payload.titleEn, 500) || null,
    authorName: user?.name || user?.username || '',
    studentId: sanitize(payload.studentId),
    departmentId: sanitize(payload.departmentId),
    graduationYear: computed.graduationYear,
    defenseDate: computed.defenseDate,
    abstractId: includeStep2 ? enforceMaxLength(payload.abstractId, 2000) : null,
    abstractEn: includeStep2 ? enforceMaxLength(payload.abstractEn, 2000) : null,
    keywords: includeStep2 ? enforceMaxLength(payload.keywords, 500) : null,
    keywordsEn: includeStep2 ? enforceMaxLength(payload.keywordsEn, 500) || null : null,
    researchMethod: computed.researchMethod || null,
    advisor1Id: includeStep3 ? computed.advisor1Id : null,
    advisor2Id: includeStep3 ? computed.advisor2Id : null,
    examiner1Id: includeStep3 ? computed.examiner1Id : null,
    examiner2Id: includeStep3 ? computed.examiner2Id : null,
    examiner3Id: includeStep3 ? computed.examiner3Id : null,
    submitterId: user?.id || null
  };
};

const mapDepartmentGroups = (faculties = []) =>
  faculties.map((faculty) => ({
    id: faculty.id,
    name: faculty.name,
    departments: Array.isArray(faculty.departments)
      ? faculty.departments.map((department) => ({
        id: department.id,
        name: department.name
      }))
      : []
  }));

const serializeFiles = (files = []) =>
  files
    .map((file) => formatFileRecord(file))
    .filter(Boolean)
    .sort((a, b) => (a.sequenceOrder || 0) - (b.sequenceOrder || 0));

const serializeDraft = (thesis, user) => ({
  id: thesis?.id || null,
  title: thesis?.title || '',
  titleEn: thesis?.titleEn || '',
  studentId: thesis?.studentId || '',
  departmentId: thesis?.departmentId || '',
  graduationYear: thesis?.graduationYear ? String(thesis.graduationYear) : '',
  defenseDate: thesis?.defenseDate ? thesis.defenseDate.toISOString().slice(0, 10) : '',
  abstractId: thesis?.abstractId || '',
  abstractEn: thesis?.abstractEn || '',
  keywords: thesis?.keywords || '',
  keywordsEn: thesis?.keywordsEn || '',
  researchMethod: thesis?.researchMethod || '',
  advisor1Id: thesis?.advisor1Id || '',
  advisor2Id: thesis?.advisor2Id || '',
  examiner1Id: thesis?.examiner1Id || '',
  examiner2Id: thesis?.examiner2Id || '',
  examiner3Id: thesis?.examiner3Id || '',
  files: serializeFiles(thesis?.files || []),
  authorName: user?.name || user?.username || ''
});

const findStudentThesis = (studentId) =>
  prisma.thesis.findFirst({
    where: { submitterId: studentId },
    orderBy: { updatedAt: 'desc' },
    include: { files: true }
  });

const findThesisById = (thesisId) =>
  prisma.thesis.findUnique({
    where: { id: thesisId },
    include: { files: true, submitter: true }
  });

const ensureFileOnDisk = async (absolutePath) => {
  try {
    await fs.promises.access(absolutePath, fs.constants.F_OK);
    return true;
  } catch (error) {
    return false;
  }
};

const moveFileToPermanentStorage = async (file, thesisId) => {
  if (!file?.filePath) {
    return null;
  }

  const absolutePath = path.resolve(file.filePath);
  const exists = await ensureFileOnDisk(absolutePath);
  if (!exists) {
    const label = file.label || file.originalFilename || file.filename || 'Document';
    const error = new Error(`Missing source file for ${label}`);
    error.code = 'FILE_MISSING';
    error.fileId = file.id;
    return Promise.reject(error);
  }

  const targetName =
    file.filename ||
    file.originalFilename ||
    `${file.label || 'document'}-${file.id || Date.now()}.pdf`.replace(/[^a-zA-Z0-9_.-]+/g, '-');

  const stored = await moveFileToStorage(absolutePath, thesisId, targetName);
  return {
    filePath: stored.filePath,
    checksum: stored.checksum,
    filename: stored.filename
  };
};

export const uploadFile = async (req, res) => {
  const userId = req.user?.id;
  const userRole = req.user?.role;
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

  try {
    let thesis;

    if (userRole === 'ADMIN') {
      const thesisId = String(req.body?.thesisId || '').trim();
      if (!thesisId) {
        if (req.file?.path) {
          await deletePhysicalFile(req.file.path).catch(() => {});
        }
        return res.status(400).json({ success: false, message: 'Target thesis ID is required.' });
      }

      thesis = await findThesisById(thesisId);
      if (!thesis) {
        if (req.file?.path) {
          await deletePhysicalFile(req.file.path).catch(() => {});
        }
        return res.status(404).json({ success: false, message: 'Target thesis could not be found.' });
      }
    } else {
      thesis = await findStudentThesis(userId);
      if (!thesis) {
        if (req.file?.path) {
          await deletePhysicalFile(req.file.path).catch(() => {});
        }
        return res.status(409).json({
          success: false,
          message: 'Please complete the earlier steps and save your draft before uploading files.'
        });
      }

      if (thesis.status !== 'DRAFT') {
        if (req.file?.path) {
          await deletePhysicalFile(req.file.path).catch(() => {});
        }
        return res.status(423).json({
          success: false,
          message: 'Submission is locked because it has already been submitted.'
        });
      }
    }

    const existing = fileId ? thesis.files?.find((file) => file.id === fileId) : null;

    if (sourceType === 'LINK') {
      if (!externalUrl) {
        return res.status(422).json({ success: false, message: 'Link URL is required.' });
      }

      try {
        const parsed = new URL(externalUrl);
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          return res.status(422).json({ success: false, message: 'Only HTTP/HTTPS links are supported.' });
        }
      } catch (error) {
        return res.status(422).json({ success: false, message: 'Please provide a valid URL.' });
      }

      let storedFile;
      if (existing) {
        storedFile = await prisma.thesisFile.update({
          where: { id: existing.id },
          data: {
            label,
            isExternal: true,
            externalUrl,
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
            externalUrl,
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
  const userRole = req.user?.role;
  if (!userId) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  const fileId = String(req.params?.id || req.params?.filename || '').trim();
  if (!fileId) {
    return res.status(400).json({ success: false, message: 'File identifier is required.' });
  }

  try {
    let thesis;

    if (userRole === 'ADMIN') {
      const thesisId = String(req.query?.thesisId || req.body?.thesisId || '').trim();
      if (!thesisId) {
        return res.status(400).json({ success: false, message: 'Target thesis ID is required.' });
      }

      thesis = await findThesisById(thesisId);
      if (!thesis) {
        return res.status(404).json({ success: false, message: 'Thesis not found.' });
      }
    } else {
      thesis = await findStudentThesis(userId);
      if (!thesis) {
        return res.status(404).json({ success: false, message: 'Draft not found.' });
      }

      if (thesis.status !== 'DRAFT') {
        return res.status(423).json({
          success: false,
          message: 'Submission is locked because it has already been submitted.'
        });
      }
    }

    const existing = thesis.files?.find((file) => file.id === fileId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'File not found.' });
    }

    await prisma.thesisFile.delete({ where: { id: existing.id } });

    if (!existing.isExternal && existing.filePath) {
      await deletePhysicalFile(path.resolve(existing.filePath)).catch(() => {});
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
export const create = async (req, res, next) => {
  const renderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  const studentId = req.user?.id;

  if (!studentId) {
    return next(new Error('Student session is missing.'));
  }

  try {
    const [faculties, thesis, lecturers] = await Promise.all([
      prisma.faculty.findMany({
        where: { isActive: true },
        include: {
          departments: {
            where: { isActive: true },
            orderBy: { name: 'asc' }
          }
        },
        orderBy: { name: 'asc' }
      }),
      prisma.thesis.findFirst({
        where: { submitterId: studentId },
        orderBy: { updatedAt: 'desc' },
        include: { files: true }
      }),
      prisma.lecturer.findMany({
        where: { isActive: true },
        include: { department: true },
        orderBy: { name: 'asc' }
      })
    ]);

    const submissionLocked = Boolean(thesis && thesis.status !== 'DRAFT');
    const hasThesis = Boolean(thesis);

    return renderer(
      'student/submit',
      {
        title: 'Submit Thesis',
        studentName: req.user?.name || req.user?.username || 'Student',
        hasSubmittedThesis: hasThesis,
        submissionLocked,
        draft: serializeDraft(thesis, req.user),
        departmentGroups: mapDepartmentGroups(faculties),
        graduationYears: buildGraduationYears(),
        lecturers: buildLecturerOptions(lecturers),
        fileConfig: { maxFileSize: MAX_FILE_SIZE, maxTotalSize: MAX_TOTAL_UPLOAD_SIZE },
        researchMethods: RESEARCH_METHODS,
        steps: [
          { id: 1, label: 'Basic Information' },
          { id: 2, label: 'Abstract & Keywords' },
          { id: 3, label: 'Advisors & Examiners' },
          { id: 4, label: 'File Uploads' },
          { id: 5, label: 'Review & Submit' }
        ]
      },
      'layouts/student'
    );
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return renderer(
        'student/submit',
        {
          title: 'Submit Thesis',
        studentName: req.user?.name || req.user?.username || 'Student',
        hasSubmittedThesis: false,
        submissionLocked: false,
        draft: serializeDraft(null, req.user),
        departmentGroups: [],
        graduationYears: buildGraduationYears(),
        lecturers: [],
        fileConfig: { maxFileSize: MAX_FILE_SIZE, maxTotalSize: MAX_TOTAL_UPLOAD_SIZE },
        researchMethods: RESEARCH_METHODS,
        steps: [
            { id: 1, label: 'Basic Information' },
            { id: 2, label: 'Abstract & Keywords' },
            { id: 3, label: 'Advisors & Examiners' },
            { id: 4, label: 'File Uploads' },
            { id: 5, label: 'Review & Submit' }
          ]
        },
        'layouts/student'
      );
    }

    return next(error);
  }
};

export const getDraft = async (req, res) => {
  const studentId = req.user?.id;
  if (!studentId) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  try {
    const thesis = await prisma.thesis.findFirst({
      where: { submitterId: studentId },
      orderBy: { updatedAt: 'desc' },
      include: { files: true }
    });

    return res.json({
      success: true,
      data: serializeDraft(thesis, req.user),
      status: thesis?.status || 'DRAFT',
      submissionLocked: Boolean(thesis && thesis.status !== 'DRAFT')
    });
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return res.json({
        success: true,
        data: serializeDraft(null, req.user),
        status: 'DRAFT',
        submissionLocked: false
      });
    }

    return res.status(500).json({ success: false, message: 'Failed to load draft data.' });
  }
};

export const storeDraft = async (req, res) => {
  const studentId = req.user?.id;
  if (!studentId) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  const now = new Date();
  const stageValue = Number.parseInt(req.body?.stage, 10);
  const stage = Number.isNaN(stageValue) ? 1 : Math.min(Math.max(stageValue, 1), 5);
  const {
    errors,
    defenseDate,
    graduationYear,
    advisor1Id,
    advisor2Id,
    examiner1Id,
    examiner2Id,
    examiner3Id
  } = validateDraftPayload(req.body || {}, now.getFullYear(), stage);

  if (Object.keys(errors).length > 0) {
    return res.status(422).json({ success: false, errors });
  }

  const data = {
    ...buildThesisData(req.body, req.user, stage, {
      defenseDate,
      graduationYear,
      advisor1Id,
      advisor2Id,
      examiner1Id,
      examiner2Id,
      examiner3Id
    }),
    status: 'DRAFT'
  };

  try {
    const existing = await prisma.thesis.findFirst({
      where: { submitterId: studentId },
      orderBy: { updatedAt: 'desc' }
    });

    if (existing && existing.status !== 'DRAFT') {
      return res.status(423).json({
        success: false,
        message: 'Submission is locked because it has already been submitted.'
      });
    }

    if (existing) {
      await prisma.thesis.update({
        where: { id: existing.id },
        data
      });
    } else {
      await prisma.thesis.create({
        data
      });
    }

    return res.json({ success: true });
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return res.status(503).json({
        success: false,
        message: 'Database client is unavailable in this environment.'
      });
    }

    return res.status(500).json({ success: false, message: 'Failed to save draft.' });
  }
};

export const submit = async (req, res) => {
  const studentId = req.user?.id;
  if (!studentId) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  const intent = String(req.body?.intent || '').toLowerCase() === 'submit' ? 'submit' : 'draft';
  const payload = req.validated
    ? { ...(req.body || {}), ...(req.validated || {}) }
    : { ...(req.body || {}) };
  const now = new Date();
  const {
    errors,
    defenseDate,
    graduationYear,
    advisor1Id,
    advisor2Id,
    examiner1Id,
    examiner2Id,
    examiner3Id
  } = validateDraftPayload(payload, now.getFullYear(), 5);

  if (Object.keys(errors).length > 0) {
    return res.status(422).json({
      success: false,
      message: 'Please review the highlighted fields before continuing.',
      errors,
      redirectStep: 1
    });
  }

  if (intent === 'submit') {
    try {
      validateThesis({ ...payload, intent: 'submit' });
    } catch (validationError) {
      if (validationError?.name === 'ValidationError') {
        const fieldErrors = buildValidationErrorMap(validationError.details);
        return res.status(422).json({
          success: false,
          message: 'Please review the highlighted fields before continuing.',
          errors: fieldErrors,
          redirectStep: 1
        });
      }

      throw validationError;
    }
  }

  try {
    const thesis = await prisma.thesis.findFirst({
      where: { submitterId: studentId },
      orderBy: { updatedAt: 'desc' },
      include: { files: true }
    });

    if (!thesis && intent === 'submit') {
      return res.status(409).json({
        success: false,
        message: 'Save your draft before submitting for review.',
        redirectStep: 1
      });
    }

    if (thesis && thesis.status !== 'DRAFT') {
      return res.status(423).json({
        success: false,
        message: 'Submission is locked because it has already been submitted.'
      });
    }

    const data = buildThesisData(payload, req.user, 5, {
      defenseDate,
      graduationYear,
      advisor1Id,
      advisor2Id,
      examiner1Id,
      examiner2Id,
      examiner3Id
    });

    if (!thesis) {
      await prisma.thesis.create({
        data: {
          ...data,
          status: 'DRAFT'
        }
      });

      if (req.session) {
        req.session.flash = {
          success: 'Draft saved successfully.'
        };
      }

      return res.json({ success: true, redirect: '/student/dashboard' });
    }

    if (intent === 'draft') {
      await prisma.thesis.update({
        where: { id: thesis.id },
        data: {
          ...data,
          status: 'DRAFT',
          submittedAt: null,
          reviewedAt: null,
          reviewedBy: null
        }
      });

      if (req.session) {
        req.session.flash = {
          success: 'Draft saved successfully.'
        };
      }

      return res.json({ success: true, redirect: '/student/dashboard' });
    }

    const fileUpdates = [];
    for (const file of thesis.files || []) {
      if (file.isExternal) {
        continue;
      }

      try {
        const movement = await moveFileToPermanentStorage(file, thesis.id);
        if (movement) {
          fileUpdates.push({
            id: file.id,
            data: {
              filePath: movement.filePath,
              checksum: movement.checksum,
              filename: movement.filename || file.filename,
              accessLevel: 'PUBLIC',
              sequenceOrder: file.sequenceOrder || 0
            }
          });
        }
      } catch (fileError) {
        if (fileError?.code === 'FILE_MISSING') {
          return res.status(422).json({
            success: false,
            message: 'One or more uploaded files are no longer available. Please re-upload them before submitting.',
            fileErrors: {
              [file.id]: 'File not found. Please upload the file again.'
            },
            redirectStep: 4
          });
        }

        throw fileError;
      }
    }

    await prisma.$transaction(async (transaction) => {
      await transaction.thesis.update({
        where: { id: thesis.id },
        data: {
          ...data,
          status: 'PENDING',
          submittedAt: now,
          reviewedAt: null,
          reviewedBy: null
        }
      });

      await Promise.all(
        fileUpdates.map((update) =>
          transaction.thesisFile.update({
            where: { id: update.id },
            data: update.data
          })
        )
      );
    });

    if (req.session) {
      if (req.session.thesisUploads && req.user?.id) {
        delete req.session.thesisUploads[String(req.user.id)];
      }
      req.session.flash = {
        success: 'Your thesis has been submitted for review.'
      };
    }

    return res.json({ success: true, redirect: '/student/dashboard' });
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return res.status(503).json({
        success: false,
        message: 'Database client is unavailable in this environment.'
      });
    }

    return res.status(500).json({ success: false, message: 'Failed to submit thesis.' });
  }
};

export default {
  create,
  getDraft,
  storeDraft,
  uploadFile,
  deleteFile,
  submit
};
