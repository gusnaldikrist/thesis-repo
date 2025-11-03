import prisma from '../config/database.js';
import { RESEARCH_METHOD_LABELS } from '../constants/researchMethods.js';

const isPrismaUnavailable = (error) =>
  typeof error?.message === 'string' && error.message.includes('@prisma/client is not installed');

const createSlug = (value) => {
  if (!value) {
    return '';
  }

  return String(value)
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
};

const sanitize = (value) => {
  if (value == null) {
    return null;
  }

  const stringValue = String(value).trim();
  if (!stringValue) {
    return null;
  }

  return stringValue.replace(/\r?\n/g, ' ');
};

const toRisPersonName = (name) => {
  if (!name) {
    return null;
  }

  const trimmed = name.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.includes(',')) {
    return trimmed;
  }

  const parts = trimmed.split(/\s+/);
  if (parts.length <= 1) {
    return trimmed;
  }

  const last = parts.pop();
  return `${last}, ${parts.join(' ')}`;
};

const ensureRisFormat = (name, role) => {
  if (!name) {
    return null;
  }

  const trimmed = name.trim();
  const risPattern = /^[^,]+,\s*[^,]+/;

  if (!risPattern.test(trimmed)) {
    const error = new Error(`${role} name is not in RIS format.`);
    error.code = 'INVALID_METADATA';
    error.field = role;
    throw error;
  }

  return trimmed;
};

const parseKeywords = (value) =>
  String(value || '')
    .split(',')
    .map((keyword) => keyword.trim())
    .filter(Boolean);

const formatDateForRis = (value) => {
  if (!value) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}/${month}/${day}`;
};

/**
 * Generate a RIS-formatted citation for a published thesis.
 * @param {number} thesisId - Identifier of the thesis to export.
 * @param {{ publicUrl?: string, baseUrl?: string, universityName?: string }} [options] - Overrides for generated links and metadata.
 * @returns {Promise<string>} Resolves with the RIS document encoded as a UTF-8 string with BOM.
 * @throws {Error & {code?: string}} Throws when input is invalid, the thesis is missing/not approved, or metadata fails validation.
 */
export const generateRIS = async (thesisId, options = {}) => {
  if (!thesisId) {
    const error = new Error('Thesis ID is required for RIS export.');
    error.code = 'INVALID_INPUT';
    throw error;
  }

  const { publicUrl: explicitPublicUrl, universityName } = options;

  try {
    const thesis = await prisma.thesis.findFirst({
      where: {
        id: thesisId,
        status: 'APPROVED'
      },
      include: {
        department: { include: { faculty: true } },
        advisor1: true,
        advisor2: true,
        examiner1: true,
        examiner2: true,
        examiner3: true
      }
    });

    if (!thesis) {
      const error = new Error('Thesis not found or not approved for export.');
      error.code = 'NOT_FOUND';
      throw error;
    }

    const requiredMissing = [];
    if (!sanitize(thesis.title)) {
      requiredMissing.push('title');
    }
    if (!sanitize(thesis.authorName)) {
      requiredMissing.push('authorName');
    }
    if (!thesis.graduationYear) {
      requiredMissing.push('graduationYear');
    }

    if (requiredMissing.length) {
      const error = new Error(`Missing required metadata: ${requiredMissing.join(', ')}`);
      error.code = 'INVALID_METADATA';
      error.fields = requiredMissing;
      throw error;
    }

    const baseUrl = options.baseUrl || '';
    const slug = createSlug(thesis.title) || thesis.id;
    const publicUrl = explicitPublicUrl || (baseUrl ? `${baseUrl}/thesis/${thesis.id}/${slug}` : null);
    const publisherParts = [
      thesis.department?.name,
      thesis.department?.faculty?.name,
      universityName || process.env.UNIVERSITY_NAME || 'University Thesis Repository'
    ]
      .filter(Boolean)
      .join(', ');

    const keywords = Array.from(
      new Set([
        ...parseKeywords(thesis.keywords),
        ...parseKeywords(thesis.keywordsEn)
      ])
    );

    const risLines = [
      'TY  - THES',
      `AU  - ${toRisPersonName(thesis.authorName)}`
    ];

    const advisor1Name = ensureRisFormat(thesis.advisor1?.name || '', 'advisor1');
    if (advisor1Name) {
      risLines.push(`A2  - ${advisor1Name}`);
    }

    const advisor2Name = thesis.advisor2?.name ? ensureRisFormat(thesis.advisor2.name, 'advisor2') : null;
    if (advisor2Name) {
      risLines.push(`A2  - ${advisor2Name}`);
    }

    ['examiner1', 'examiner2', 'examiner3'].forEach((field) => {
      const examiner = thesis[field];
      if (examiner?.name) {
        const formatted = ensureRisFormat(examiner.name, field);
        if (formatted) {
          risLines.push(`A3  - ${formatted}`);
        }
      }
    });

    risLines.push(`TI  - ${sanitize(thesis.title)}`);

    const titleEn = sanitize(thesis.titleEn);
    if (titleEn) {
      risLines.push(`T2  - ${titleEn}`);
    }

    const abstractId = sanitize(thesis.abstractId);
    if (abstractId) {
      risLines.push(`AB  - ${abstractId}`);
    }

    keywords.forEach((keyword) => {
      risLines.push(`KW  - ${keyword}`);
    });

    if (thesis.researchMethod) {
      const methodLabel = sanitize(RESEARCH_METHOD_LABELS[thesis.researchMethod] || thesis.researchMethod);
      if (methodLabel) {
        risLines.push(`KW  - Method: ${methodLabel}`);
      }
    }

    if (publisherParts) {
      risLines.push(`PB  - ${publisherParts}`);
    }

    risLines.push(`PY  - ${thesis.graduationYear}`);

    const defenseDate = formatDateForRis(thesis.defenseDate);
    if (defenseDate) {
      risLines.push(`DA  - ${defenseDate}`);
    }

    if (publicUrl) {
      risLines.push(`UR  - ${publicUrl}`);
    }

    risLines.push('ER  - ');

    const BOM = '\ufeff';
    return BOM + risLines.join('\r\n') + '\r\n';
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      const unavailableError = new Error('Prisma client is unavailable; RIS export cannot be generated.');
      unavailableError.code = 'SERVICE_UNAVAILABLE';
      throw unavailableError;
    }

    throw error;
  }
};

export default {
  generateRIS
};
