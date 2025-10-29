import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

import prisma from '../config/database.js';

const FILE_DEFINITIONS = [
  { type: 'COVER', label: 'Cover', required: true, maxSize: 5 * 1024 * 1024, sequence: 1 },
  { type: 'CHAPTER_1', label: 'Chapter 1 (Introduction)', required: true, maxSize: 10 * 1024 * 1024, sequence: 2 },
  { type: 'CHAPTER_2', label: 'Chapter 2 (Literature Review)', required: true, maxSize: 10 * 1024 * 1024, sequence: 3 },
  { type: 'CHAPTER_3', label: 'Chapter 3 (Methodology)', required: true, maxSize: 10 * 1024 * 1024, sequence: 4 },
  { type: 'CHAPTER_4', label: 'Chapter 4 (Results & Discussion)', required: true, maxSize: 10 * 1024 * 1024, sequence: 5 },
  { type: 'CHAPTER_5', label: 'Chapter 5 (Conclusion)', required: true, maxSize: 10 * 1024 * 1024, sequence: 6 },
  { type: 'BIBLIOGRAPHY', label: 'Bibliography (Daftar Pustaka)', required: true, maxSize: 5 * 1024 * 1024, sequence: 7 },
  { type: 'APPENDIX', label: 'Appendix (Lampiran)', required: false, maxSize: 20 * 1024 * 1024, sequence: 8 },
  { type: 'OTHER', label: 'Other Supporting Documents', required: false, maxSize: 10 * 1024 * 1024, sequence: 9 }
];

const FILE_DEFINITION_MAP = FILE_DEFINITIONS.reduce((acc, definition) => {
  acc[definition.type] = definition;
  return acc;
}, {});

const isPrismaUnavailable = (error) =>
  typeof error?.message === 'string' && error.message.includes('@prisma/client is not installed');

const sanitize = (value) => (typeof value === 'string' ? value.trim() : '');

const calculateChecksum = (filePath) => {
  try {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    return new Promise((resolve, reject) => {
      stream.on('data', (chunk) => hash.update(chunk));
      stream.on('end', () => resolve(hash.digest('hex')));
      stream.on('error', reject);
    });
  } catch (error) {
    return Promise.resolve(null);
  }
};

const removePhysicalFile = async (filePath) => {
  if (!filePath) return;
  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    // Ignore missing files during cleanup
  }
};

const formatFileRecord = (file) => {
  if (!file) return null;
  const relativePath = file.filePath?.startsWith('public')
    ? `/${file.filePath.replace(/^public\/?/, '')}`
    : file.filePath;
  return {
    id: file.id,
    fileType: file.fileType,
    filename: file.filename,
    originalFilename: file.originalFilename,
    fileSize: file.fileSize,
    mimeType: file.mimeType,
    url: relativePath,
    uploadedAt: file.updatedAt || file.createdAt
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

const buildFileRequirements = () =>
  FILE_DEFINITIONS.map((definition) => ({
    type: definition.type,
    label: definition.label,
    required: definition.required,
    maxSize: definition.maxSize,
    sequence: definition.sequence
  }));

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

  if (stage >= 2) {
    if (!abstractId) {
      errors.abstractId = 'Indonesian abstract is required.';
    } else if (abstractId.length < 500 || abstractId.length > 2000) {
      errors.abstractId = 'Indonesian abstract must be between 500 and 2000 characters.';
    }

    if (!abstractEn) {
      errors.abstractEn = 'English abstract is required.';
    } else if (abstractEn.length < 500 || abstractEn.length > 2000) {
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

const serializeFiles = (files = []) => {
  const fileMap = {};
  files.forEach((file) => {
    if (!file?.fileType) return;
    const definition = FILE_DEFINITION_MAP[file.fileType];
    fileMap[file.fileType] = {
      ...(formatFileRecord(file) || {}),
      required: definition?.required ?? false,
      label: definition?.label ?? file.fileType
    };
  });
  return fileMap;
};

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

const normalizeStoredPath = (absolutePath) => {
  if (!absolutePath) return '';
  const relative = path.relative(process.cwd(), absolutePath);
  return relative.split(path.sep).join('/');
};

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

  const currentAbsolutePath = path.resolve(file.filePath);
  const exists = await ensureFileOnDisk(currentAbsolutePath);
  if (!exists) {
    const definition = FILE_DEFINITION_MAP[file.fileType];
    const label = definition?.label || file.fileType;
    const error = new Error(`Missing source file for ${label}`);
    error.code = 'FILE_MISSING';
    error.fileType = file.fileType;
    return Promise.reject(error);
  }

  const permanentDir = path.resolve('public', 'uploads', 'theses', String(thesisId));
  await fs.promises.mkdir(permanentDir, { recursive: true });

  const destinationPath = path.join(permanentDir, path.basename(file.filePath));

  if (currentAbsolutePath !== destinationPath) {
    try {
      await fs.promises.unlink(destinationPath);
    } catch (error) {
      // ignore when destination does not exist
    }
    await fs.promises.rename(currentAbsolutePath, destinationPath);
  }

  const checksum = await calculateChecksum(destinationPath);

  return {
    filePath: normalizeStoredPath(destinationPath),
    checksum
  };
};

export const uploadFile = async (req, res) => {
  const studentId = req.user?.id;
  if (!studentId) {
    if (req.file?.path) {
      await removePhysicalFile(req.file.path);
    }
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  const fileType = String(req.params?.fileType || '').toUpperCase();
  const definition = FILE_DEFINITION_MAP[fileType];
  if (!definition) {
    if (req.file?.path) {
      await removePhysicalFile(req.file.path);
    }
    return res.status(400).json({ success: false, message: 'Unsupported file type.' });
  }

  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No file uploaded.' });
  }

  if (definition.maxSize && req.file.size > definition.maxSize) {
    await removePhysicalFile(req.file.path);
    return res
      .status(422)
      .json({ success: false, message: `File exceeds the maximum size of ${Math.round(definition.maxSize / (1024 * 1024))} MB.` });
  }

  const isPdf =
    req.file.mimetype === 'application/pdf' || req.file.mimetype === 'application/x-pdf' || req.file.originalname?.toLowerCase().endsWith('.pdf');
  if (!isPdf) {
    await removePhysicalFile(req.file.path);
    return res.status(422).json({ success: false, message: 'Only PDF files are allowed.' });
  }

  try {
    const thesis = await findStudentThesis(studentId);
    if (!thesis) {
      await removePhysicalFile(req.file.path);
      return res.status(409).json({
        success: false,
        message: 'Please complete the earlier steps and save your draft before uploading files.'
      });
    }

    if (thesis.status !== 'DRAFT') {
      await removePhysicalFile(req.file.path);
      return res.status(423).json({
        success: false,
        message: 'Submission is locked because it has already been submitted.'
      });
    }

    const normalizedPath = normalizeStoredPath(req.file.path);
    const checksum = await calculateChecksum(req.file.path);

    const payload = {
      filename: req.file.filename,
      originalFilename: req.file.originalname,
      filePath: normalizedPath,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      checksum,
      fileType,
      sequenceOrder: definition.sequence,
      thesisId: thesis.id
    };

    const existing = thesis.files?.find((file) => file.fileType === fileType);
    let storedFile;
    if (existing) {
      const previousPath = existing.filePath;
      storedFile = await prisma.thesisFile.update({
        where: { id: existing.id },
        data: payload
      });
      if (previousPath) {
        await removePhysicalFile(path.resolve(previousPath));
      }
    } else {
      storedFile = await prisma.thesisFile.create({
        data: payload
      });
    }

    return res.json({ success: true, file: formatFileRecord(storedFile) });
  } catch (error) {
    if (req.file?.path) {
      await removePhysicalFile(req.file.path);
    }

    if (isPrismaUnavailable(error)) {
      return res.status(503).json({
        success: false,
        message: 'Database client is unavailable in this environment.'
      });
    }

    return res.status(500).json({ success: false, message: 'Failed to upload file.' });
  }
};

export const deleteFile = async (req, res) => {
  const studentId = req.user?.id;
  if (!studentId) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  const fileType = String(req.params?.fileType || '').toUpperCase();
  const definition = FILE_DEFINITION_MAP[fileType];
  if (!definition) {
    return res.status(400).json({ success: false, message: 'Unsupported file type.' });
  }

  try {
    const thesis = await findStudentThesis(studentId);
    if (!thesis) {
      return res.status(404).json({ success: false, message: 'Draft not found.' });
    }

    const existing = thesis.files?.find((file) => file.fileType === fileType);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'File not found.' });
    }

    await prisma.thesisFile.delete({ where: { id: existing.id } });
    await removePhysicalFile(path.resolve(existing.filePath));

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
        fileRequirements: buildFileRequirements(),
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
          fileRequirements: buildFileRequirements(),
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
  } = validateDraftPayload(req.body || {}, now.getFullYear(), 5);

  if (Object.keys(errors).length > 0) {
    return res.status(422).json({
      success: false,
      message: 'Please review the highlighted fields before continuing.',
      errors,
      redirectStep: 1
    });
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

    const data = buildThesisData(req.body, req.user, 5, {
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

    const requiredDefinitions = FILE_DEFINITIONS.filter((definition) => definition.required);
    const missingFiles = requiredDefinitions.filter(
      (definition) => !thesis.files?.some((file) => file.fileType === definition.type)
    );

    if (missingFiles.length > 0) {
      const fileErrors = {};
      missingFiles.forEach((definition) => {
        fileErrors[definition.type] = `${definition.label} is required.`;
      });

      return res.status(422).json({
        success: false,
        message: 'Please upload all required files before submitting.',
        fileErrors,
        redirectStep: 4
      });
    }

    const fileUpdates = [];
    for (const file of thesis.files) {
      try {
        const movement = await moveFileToPermanentStorage(file, thesis.id);
        if (movement) {
          fileUpdates.push({
            id: file.id,
            data: {
              filePath: movement.filePath,
              checksum: movement.checksum,
              accessLevel: 'PUBLIC',
              sequenceOrder: FILE_DEFINITION_MAP[file.fileType]?.sequence || file.sequenceOrder || 0
            }
          });
        }
      } catch (fileError) {
        if (fileError?.code === 'FILE_MISSING') {
          return res.status(422).json({
            success: false,
            message: 'One or more uploaded files are no longer available. Please re-upload them before submitting.',
            fileErrors: {
              [fileError.fileType]: 'File not found. Please upload the file again.'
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
