import prisma from '../config/database.js';

const isPrismaUnavailable = (error) =>
  typeof error?.message === 'string' && error.message.includes('@prisma/client is not installed');

const sanitize = (value) => (typeof value === 'string' ? value.trim() : '');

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

  return { errors, defenseDate, graduationYear };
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
  authorName: user?.name || user?.username || ''
});

export const create = async (req, res, next) => {
  const renderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  const studentId = req.user?.id;

  if (!studentId) {
    return next(new Error('Student session is missing.'));
  }

  try {
    const [faculties, thesis] = await Promise.all([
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
        orderBy: { updatedAt: 'desc' }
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
      orderBy: { updatedAt: 'desc' }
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
  const { errors, defenseDate, graduationYear } = validateDraftPayload(req.body || {}, now.getFullYear(), stage);

  if (Object.keys(errors).length > 0) {
    return res.status(422).json({ success: false, errors });
  }

  const includeStep2 = stage >= 2;

  const data = {
    title: enforceMaxLength(req.body.title, 500),
    titleEn: enforceMaxLength(req.body.titleEn, 500) || null,
    authorName: req.user?.name || req.user?.username || '',
    studentId: sanitize(req.body.studentId),
    departmentId: sanitize(req.body.departmentId),
    graduationYear,
    defenseDate,
    abstractId: includeStep2 ? enforceMaxLength(req.body.abstractId, 2000) : null,
    abstractEn: includeStep2 ? enforceMaxLength(req.body.abstractEn, 2000) : null,
    keywords: includeStep2 ? enforceMaxLength(req.body.keywords, 500) : null,
    keywordsEn: includeStep2 ? enforceMaxLength(req.body.keywordsEn, 500) || null : null,
    status: 'DRAFT',
    submitterId: studentId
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

export default {
  create,
  getDraft,
  storeDraft
};
