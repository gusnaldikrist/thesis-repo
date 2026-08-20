import prisma from '../config/database.js';

const createSlug = (value) => {
  if (!value) return '';
  return String(value)
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
};

const sanitize = (value) => {
  if (value == null) return null;
  const stringValue = String(value).trim();
  return stringValue ? stringValue.replace(/\r?\n/g, ' ') : null;
};

const toBibtexPersonName = (name) => {
  if (!name) return null;
  const trimmed = name.trim();
  if (!trimmed || trimmed.includes(',')) return trimmed || null;
  const parts = trimmed.split(/\s+/);
  if (parts.length <= 1) return trimmed;
  const last = parts.pop();
  return `${last}, ${parts.join(' ')}`;
};

const escapeBibtex = (value) => {
  if (!value) return '';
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

const generateCitationKey = (authorName, year, title) => {
  const cleanAuthor = (authorName || 'Unknown')
    .split(/\s+/)
    .pop()
    .replace(/[^a-zA-Z]/g, '');

  const firstWord = (title || '')
    .split(/\s+/)[0]
    .replace(/[^a-zA-Z]/g, '')
    .slice(0, 20);

  return `${cleanAuthor}${year}${firstWord}`;
};

const parseKeywords = (value) => {
  const keywords = String(value || '')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);
  return keywords.length > 0 ? keywords.join(', ') : null;
};

export const generateBibTeX = async (thesisId, options = {}) => {
  if (!thesisId) {
    const error = new Error('Thesis ID is required for BibTeX export.');
    error.code = 'INVALID_INPUT';
    throw error;
  }

  const { publicUrl: explicitPublicUrl, universityName } = options;

  const thesis = await prisma.thesis.findFirst({
    where: { id: thesisId, status: 'APPROVED' },
    include: {
      advisor1: true,
      advisor2: true,
      department: { include: { faculty: true } }
    }
  });

  if (!thesis) {
    const error = new Error('Thesis not found or not approved for export.');
    error.code = 'NOT_FOUND';
    throw error;
  }

  const requiredMissing = [];
  if (!sanitize(thesis.title)) requiredMissing.push('title');
  if (!sanitize(thesis.authorName)) requiredMissing.push('authorName');
  if (!thesis.graduationYear) requiredMissing.push('graduationYear');

  if (requiredMissing.length) {
    const error = new Error(`Missing required metadata: ${requiredMissing.join(', ')}`);
    error.code = 'INVALID_METADATA';
    error.fields = requiredMissing;
    throw error;
  }

  const citationKey = generateCitationKey(thesis.authorName, thesis.graduationYear, thesis.title);
  const authors = [];
  const authorName = toBibtexPersonName(thesis.authorName);
  if (authorName) authors.push(authorName);

  const advisor1Name = toBibtexPersonName(thesis.advisor1?.name || '');
  if (advisor1Name) authors.push(advisor1Name);

  const advisor2Name = toBibtexPersonName(thesis.advisor2?.name || '');
  if (advisor2Name) authors.push(advisor2Name);

  const authorsString = authors.join(' and ');
  const baseUrl = options.baseUrl || '';
  const slug = createSlug(thesis.title) || thesis.id;
  const publicUrl = explicitPublicUrl || (baseUrl ? `${baseUrl}/thesis/${thesis.id}/${slug}` : null);
  const universityNameValue = universityName || 'SUAKA: Sistem Unggah-Akses Karya Akademik';

  const bibtexLines = [
    `@phdthesis{${citationKey},`,
    `  author = {${escapeBibtex(authorsString)}},`,
    `  title = {{${escapeBibtex(thesis.title)}}},`,
  ];

  const abstract = sanitize(thesis.abstractId || thesis.abstractEn);
  if (abstract) {
    bibtexLines.push(`  abstract = {${escapeBibtex(abstract)}},`);
  }

  const keywords = parseKeywords(thesis.keywords);
  if (keywords) {
    bibtexLines.push(`  keywords = {${escapeBibtex(keywords)}},`);
  }

  bibtexLines.push(`  school = {${escapeBibtex(universityNameValue)}},`);
  bibtexLines.push(`  type = {Undergraduate Thesis},`);

  if (publicUrl) {
    bibtexLines.push(`  url = {${publicUrl}},`);
  }

  bibtexLines.push(`  year = {${thesis.graduationYear}}`);
  bibtexLines.push(`}`);

  return bibtexLines.join('\n') + '\n';
};

export default {
  generateBibTeX
};
