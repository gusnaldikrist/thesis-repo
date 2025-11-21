import prisma from '../config/database.js';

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

/**
 * Convert name to BibTeX format: "Last, First Middle"
 * If already in "Last, First" format, return as-is
 * Otherwise convert "First Middle Last" to "Last, First Middle"
 */
const toBibtexPersonName = (name) => {
  if (!name) {
    return null;
  }

  const trimmed = name.trim();
  if (!trimmed) {
    return null;
  }

  // Already in "Last, First" format
  if (trimmed.includes(',')) {
    return trimmed;
  }

  // Convert "First Middle Last" to "Last, First Middle"
  const parts = trimmed.split(/\s+/);
  if (parts.length <= 1) {
    return trimmed;
  }

  const last = parts.pop();
  return `${last}, ${parts.join(' ')}`;
};

/**
 * Escape special BibTeX characters
 * BibTeX special characters: & % $ # _ { } ~ ^ \
 */
const escapeBibtex = (value) => {
  if (!value) {
    return '';
  }

  return String(value)
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/&/g, '\\&')
    .replace(/%/g, '\\%')
    .replace(/\$/g, '\\$')
    .replace(/#/g, '\\#')
    .replace(/_/g, '\\_')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}');
};

/**
 * Generate BibTeX citation key from author and year
 * Format: LastName+Year+FirstWord (e.g., Smith2024Construction)
 */
const generateCitationKey = (authorName, year, title) => {
  const cleanAuthor = (authorName || 'Unknown')
    .split(/\s+/)
    .pop() // Get last name
    .replace(/[^a-zA-Z]/g, '');

  const firstWord = (title || '')
    .split(/\s+/)[0]
    .replace(/[^a-zA-Z]/g, '')
    .slice(0, 20);

  return `${cleanAuthor}${year}${firstWord}`;
};

/**
 * Parse keywords string to comma-separated format for BibTeX
 */
const parseKeywords = (value) => {
  const keywords = String(value || '')
    .split(',')
    .map((keyword) => keyword.trim())
    .filter(Boolean);

  return keywords.length > 0 ? keywords.join(', ') : null;
};

/**
 * Generate a BibTeX-formatted citation for a published thesis.
 * @param {string} thesisId - Identifier of the thesis to export.
 * @param {{ publicUrl?: string, baseUrl?: string, universityName?: string, city?: string }} [options] - Overrides for generated links and metadata.
 * @returns {Promise<string>} Resolves with the BibTeX document as a UTF-8 string.
 * @throws {Error & {code?: string}} Throws when input is invalid, the thesis is missing/not approved, or metadata fails validation.
 */
export const generateBibTeX = async (thesisId, options = {}) => {
  if (!thesisId) {
    const error = new Error('Thesis ID is required for BibTeX export.');
    error.code = 'INVALID_INPUT';
    throw error;
  }

  const { publicUrl: explicitPublicUrl, universityName, city } = options;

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

    // Build citation key
    const citationKey = generateCitationKey(thesis.authorName, thesis.graduationYear, thesis.title);

    // Build authors list (student + advisors)
    const authors = [];
    const authorName = toBibtexPersonName(thesis.authorName);
    if (authorName) {
      authors.push(authorName);
    }

    const advisor1Name = toBibtexPersonName(thesis.advisor1?.name || '');
    if (advisor1Name) {
      authors.push(advisor1Name);
    }

    const advisor2Name = toBibtexPersonName(thesis.advisor2?.name || '');
    if (advisor2Name) {
      authors.push(advisor2Name);
    }

    // Join authors with " and " separator (BibTeX format)
    const authorsString = authors.join(' and ');

    // Build URL
    const baseUrl = options.baseUrl || '';
    const slug = createSlug(thesis.title) || thesis.id;
    const publicUrl = explicitPublicUrl || (baseUrl ? `${baseUrl}/thesis/${thesis.id}/${slug}` : null);

    // Build university name – prefer explicit value passed from controller/settings
    const universityNameValue = universityName || 'SUAKA: Sistem Unggah-Akses Karya Akademik';

    // Build BibTeX entry
    const bibtexLines = [];
    bibtexLines.push(`@phdthesis{${citationKey},`);

    // Author (required)
    bibtexLines.push(`  author = {${escapeBibtex(authorsString)}},`);

    // Title (required) - use double braces to preserve capitalization
    bibtexLines.push(`  title = {{${escapeBibtex(thesis.title)}}},`);

    // Abstract (preferred Indonesian version, fallback to English)
    const abstract = sanitize(thesis.abstractId || thesis.abstractEn);
    if (abstract) {
      bibtexLines.push(`  abstract = {${escapeBibtex(abstract)}},`);
    }

    // Keywords (preferred Indonesian version)
    const keywords = parseKeywords(thesis.keywords);
    if (keywords) {
      bibtexLines.push(`  keywords = {${escapeBibtex(keywords)}},`);
    }

    // School (required for thesis)
    bibtexLines.push(`  school = {${escapeBibtex(universityNameValue)}},`);

    // Type
    bibtexLines.push(`  type = {Undergraduate Thesis},`);

    // URL
    if (publicUrl) {
      bibtexLines.push(`  url = {${publicUrl}},`);
    }

    // Year (required)
    bibtexLines.push(`  year = {${thesis.graduationYear}}`);

    // Close the entry (no comma on last line)
    bibtexLines.push(`}`);

    return bibtexLines.join('\n') + '\n';
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      const unavailableError = new Error('Prisma client is unavailable; BibTeX export cannot be generated.');
      unavailableError.code = 'SERVICE_UNAVAILABLE';
      throw unavailableError;
    }

    throw error;
  }
};

export default {
  generateBibTeX
};
