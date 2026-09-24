import fs from 'fs';
import path from 'path';

import prisma from '../config/database.js';
import { getThesisFileDefinition } from '../constants/thesisFiles.js';
import { RESEARCH_METHOD_LABELS } from '../constants/researchMethods.js';
import { generateBibTeX } from '../services/bibtexExporter.js';
import {
  logView,
  logFileView,
  logDownload,
  logMetadataExport
} from '../services/statsService.js';
import { buildCacheKey, withCache, setCache as setRemoteCache } from '../services/cacheService.js';
import { getBrandingSettings, getContactSettings } from '../services/systemSettingsService.js';

const THESIS_CACHE_TTL = 5 * 60;
const TOTAL_APPROVED_CACHE_KEY = buildCacheKey('thesis', 'approved', 'count');

const formatDate = (value, options = {}) => {
  if (!value) {
    return null;
  }

  try {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
      return null;
    }

    const formatter = new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      ...options
    });

    return formatter.format(date);
  } catch (error) {
    return null;
  }
};

const formatYear = (value) => {
  if (!value) {
    return null;
  }

  const year = Number(value);
  return Number.isFinite(year) ? year : null;
};

const toPublicPath = (filePath) => {
  if (!filePath) {
    return '';
  }

  const normalized = filePath.replace(/\\/g, '/');
  if (normalized.startsWith('public/')) {
    return `/${normalized.replace(/^public\//, '')}`;
  }
  if (normalized === 'public') {
    return '/';
  }

  return normalized.startsWith('/') ? normalized : `/${normalized}`;
};

export const createSlug = (value) => {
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

const safeNumber = (value, fallback = 0) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
};

const sumDownloadCount = (files) =>
  Array.isArray(files) ? files.reduce((total, file) => total + safeNumber(file?.downloadCount), 0) : 0;

const resolvePublicFilePath = (storedPath) => {
  if (!storedPath) {
    return null;
  }

  const relative = storedPath.startsWith('/') ? storedPath.slice(1) : storedPath;
  const absolute = path.resolve(relative);
  const publicDir = path.resolve('public');

  if (!absolute.startsWith(publicDir)) {
    const error = new Error('Invalid file path');
    error.code = 'INVALID_PATH';
    throw error;
  }

  return absolute;
};

const sanitizeFilename = (value, fallback = 'thesis.pdf') => {
  if (!value) {
    return fallback;
  }

  return String(value)
    .replace(/[\r\n\t\\/]+/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/"/g, '')
    .trim()
    .slice(0, 180) || fallback;
};

const renderErrorResponse = (res, { statusCode = 403, title, message }) => {
  if (typeof res.render === 'function') {
    const template =
      statusCode === 404 ? 'errors/404' : statusCode === 403 ? 'errors/403' : 'errors/500';

    return res.status(statusCode).render(template, {
      statusCode,
      title: title || (statusCode === 404 ? 'Not Found' : 'Access Denied'),
      message: message || 'You do not have permission to access this resource.'
    });
  }

  return res
    .status(statusCode)
    .send(message || title || 'You do not have permission to access this resource.');
};

const buildPublicFile = (file, options = {}) => {
  const { thesisId, currentUser } = options;
  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN';
  const definition = getThesisFileDefinition(file.fileType) || {};
  const embargoUntilDate = file.embargoUntil ? new Date(file.embargoUntil) : null;
  const embargoUntilLabel = embargoUntilDate ? formatDate(embargoUntilDate) : null;
  const embargoActive =
    file.accessLevel === 'EMBARGOED' && embargoUntilDate ? embargoUntilDate > new Date() : false;

  const normalizedLevel = (file.accessLevel || 'PUBLIC').toUpperCase();
  const accessMeta = (() => {
    if (normalizedLevel === 'PUBLIC') {
      return {
        status: 'PUBLIC',
        label: 'Open Access',
        message: 'Available for download',
        canDownload: true
      };
    }

    if (normalizedLevel === 'EMBARGOED') {
      if (embargoActive) {
        return {
          status: 'EMBARGOED_ACTIVE',
          label: 'Embargoed',
          message: embargoUntilLabel ? `Embargoed until ${embargoUntilLabel}` : 'Currently embargoed',
          canDownload: false
        };
      }

      return {
        status: 'EMBARGOED_EXPIRED',
        label: 'Embargo expired',
        message: 'Embargo period has ended; download available',
        canDownload: true
      };
    }

    return {
      status: 'RESTRICTED',
      label: 'Restricted',
      message: 'Access restricted to administrators',
      canDownload: false
    };
  })();

  const url = toPublicPath(file.filePath);
  const adminOverrideDownload = isAdmin && normalizedLevel === 'RESTRICTED';
  const previewAllowed =
    accessMeta.status === 'PUBLIC' ||
    accessMeta.status === 'EMBARGOED_EXPIRED' ||
    (normalizedLevel === 'RESTRICTED' && adminOverrideDownload);

  // Determine download URL based on file type
  const isExternal = Boolean(file.isExternal);
  const downloadUrl = isExternal
    ? file.externalUrl  // External files: use direct URL
    : thesisId
      ? `/thesis/${thesisId}/files/${file.id}/download`  // Internal files: use download route
      : url;

  return {
    id: file.id,
    fileType: file.fileType,
    label: file.label || definition.label || file.fileType,
    required: Boolean(definition.required),
    filename: file.filename,
    size: safeNumber(file.fileSize),
    sizeLabel: (() => {
      const bytes = Number(file.fileSize);
      if (!Number.isFinite(bytes) || bytes <= 0) {
        return '0 B';
      }

      const units = ['B', 'KB', 'MB', 'GB'];
      let size = bytes;
      let unitIndex = 0;

      while (size >= 1024 && unitIndex < units.length - 1) {
        size /= 1024;
        unitIndex += 1;
      }

      return `${size.toFixed(size >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
    })(),
    accessLevel: normalizedLevel,
    embargoUntil: embargoUntilLabel,
    embargoUntilRaw: embargoUntilDate ? embargoUntilDate.toISOString() : null,
    embargoReason: file.embargoReason || null,
    embargoUntilLabel: embargoUntilLabel,
    downloadCount: safeNumber(file.downloadCount),
    publicAccess: accessMeta,
    publicDownloadAvailable: Boolean(accessMeta?.canDownload || adminOverrideDownload),
    publicPreviewAvailable: Boolean(previewAllowed),
    adminDownloadOverride: adminOverrideDownload,
    isExternal,
    externalUrl: file.externalUrl || null,
    url,
    downloadUrl,
    previewUrl: thesisId && previewAllowed && !isExternal ? `/thesis/${thesisId}/files/${file.id}/preview` : null
  };
};

const parseKeywords = (value) =>
  String(value || '')
    .split(',')
    .map((keyword) => keyword.trim())
    .filter(Boolean);

const buildCommittee = (thesis) => {
  const result = [];

  if (thesis.advisor1) {
    result.push({
      role: 'thesis.detail.committee.mainAdvisor',
      roleId: 'advisor1',
      name: thesis.advisor1.displayName || thesis.advisor1.name,
      department: thesis.advisor1.department?.name || null
    });
  }

  if (thesis.advisor2) {
    result.push({
      role: 'thesis.detail.committee.coAdvisor',
      roleId: 'advisor2',
      name: thesis.advisor2.displayName || thesis.advisor2.name,
      department: thesis.advisor2.department?.name || null
    });
  }

  ['examiner1', 'examiner2', 'examiner3'].forEach((field, index) => {
    if (thesis[field]) {
      result.push({
        role: `thesis.detail.committee.examiner${index + 1}`,
        roleId: field,
        name: thesis[field].displayName || thesis[field].name,
        department: thesis[field].department?.name || null
      });
    }
  });

  return result;
};

const formatAuthorNameForCitation = (fullName) => {
  if (!fullName) return '';
  const trimmed = fullName.trim();

  // If already in "Last, First" format, convert to "Last, F. M."
  if (trimmed.includes(',')) {
    const parts = trimmed.split(',').map(p => p.trim());
    const lastName = parts[0];
    const firstName = parts[1] || '';

    // Split first name by spaces and get initials
    const firstNameParts = firstName.split(/\s+/).filter(Boolean);
    const initials = firstNameParts.map(n => n.charAt(0).toUpperCase() + '.').join(' ');

    return initials ? `${lastName}, ${initials}` : lastName;
  }

  // Split by spaces
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return trimmed;

  // Last word is last name, rest are first/middle names
  const lastName = parts[parts.length - 1];
  const initials = parts.slice(0, -1).map(n => n.charAt(0).toUpperCase() + '.').join(' ');

  return `${lastName}, ${initials}`;
};

const toSentenceCase = (text) => {
  if (!text) return '';

  // Remove quotes if present
  let cleaned = text.replace(/^["']|["']$/g, '');

  // Remove space before colon
  cleaned = cleaned.replace(/\s+:/g, ':');

  // Convert to sentence case (first letter uppercase, rest lowercase)
  // But preserve acronyms like TNI, SSM
  const result = cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();

  // Re-capitalize common acronyms
  return result
    .replace(/\btni\b/gi, 'TNI')
    .replace(/\bssm\b/gi, 'SSM')
    .replace(/\bad\b/gi, 'AD');
};

const buildCitation = async (thesis, canonicalUrl, existingBranding = null) => {
  const year = formatYear(thesis.graduationYear) || new Date().getFullYear();
  // Preserve original title case from admin input
  const title = thesis.title || 'Untitled Thesis';

  // Format authors: student + advisors
  const authors = [];
  if (thesis.authorName) {
    authors.push(formatAuthorNameForCitation(thesis.authorName));
  }
  if (thesis.advisor1?.name) {
    authors.push(formatAuthorNameForCitation(thesis.advisor1.name));
  }
  if (thesis.advisor2?.name) {
    authors.push(formatAuthorNameForCitation(thesis.advisor2.name));
  }

  // Join authors with comma and ampersand for last author
  let authorsString = '';
  if (authors.length === 1) {
    authorsString = authors[0];
  } else if (authors.length === 2) {
    authorsString = `${authors[0]}, & ${authors[1]}`;
  } else if (authors.length > 2) {
    const lastAuthor = authors[authors.length - 1];
    const otherAuthors = authors.slice(0, -1).join(', ');
    authorsString = `${otherAuthors}, & ${lastAuthor}`;
  }

  // Get university name used for citation (separate from system identity)
  let universityName = 'Universitas Suaka';
  try {
    const branding = existingBranding || (await getBrandingSettings());
    universityName =
      branding.citationUniversityName || branding.universityName || universityName;
  } catch (error) {
    // If branding service fails, keep the in-memory default value
  }

  return `${authorsString} (${year}). <em>${title}</em> [Undergraduate thesis, ${universityName}]. ${canonicalUrl}`;
};

export const buildMeta = (thesis, canonicalUrl, options = {}) => {
  const { baseUrl, branding } = options;
  const base = baseUrl || (canonicalUrl ? (() => {
    try {
      return new URL(canonicalUrl).origin;
    } catch (e) {
      return '';
    }
  })() : '');

  const descriptionSource = thesis.abstractId || thesis.abstractEn || thesis.title || '';
  const description = descriptionSource ? descriptionSource.replace(/\s+/g, ' ').trim().slice(0, 180) : null;
  const keywords = parseKeywords(thesis.keywords);

  const institutionName = branding?.universityName?.trim() || branding?.citationUniversityName?.trim() || 'Universitas Suaka';
  const defaultLogoUrl = base ? `${base}/images/placeholder-cover.svg` : '/images/placeholder-cover.svg';
  const institutionLogoUrl = branding?.logoUrl
    ? (branding.logoUrl.startsWith('http') ? branding.logoUrl : (base ? `${base}${branding.logoUrl}` : branding.logoUrl))
    : defaultLogoUrl;

  const coverFile = Array.isArray(thesis.files)
    ? thesis.files.find((f) => {
        if (f.fileType !== 'COVER') return false;
        const access = (f.accessLevel || 'PUBLIC').toUpperCase();
        if (access === 'PUBLIC') return true;
        if (access === 'EMBARGOED' && f.embargoUntil && new Date(f.embargoUntil) <= new Date()) {
          return true;
        }
        return false;
      })
    : null;

  let ogImageUrl;
  if (coverFile) {
    if (coverFile.isExternal && coverFile.externalUrl) {
      ogImageUrl = coverFile.externalUrl;
    } else if (coverFile.filePath) {
      const publicPath = toPublicPath(coverFile.filePath);
      ogImageUrl = base ? `${base}${publicPath}` : publicPath;
    } else {
      ogImageUrl = institutionLogoUrl;
    }
  } else {
    ogImageUrl = institutionLogoUrl;
  }

  const openGraph = {
    title: thesis.title,
    description,
    type: 'article',
    url: canonicalUrl,
    image: ogImageUrl,
    site_name: branding?.universityName || 'SUAKA: Sistem Unggah-Akses Karya Akademik',
    'article:published_time': thesis.publishedAt ? new Date(thesis.publishedAt).toISOString() : undefined,
    'article:author': thesis.authorName || undefined
  };

  const twitter = {
    card: 'summary_large_image',
    title: thesis.title,
    description,
    image: ogImageUrl
  };

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Thesis',
    name: thesis.title,
    headline: thesis.title,
    url: canonicalUrl,
    image: ogImageUrl,
    inLanguage: ['id', thesis.abstractEn ? 'en' : null].filter(Boolean),
    datePublished: thesis.publishedAt ? new Date(thesis.publishedAt).toISOString() : undefined,
    author: thesis.authorName
      ? {
          '@type': 'Person',
          name: thesis.authorName
        }
      : undefined,
    keywords: keywords,
    abstract: thesis.abstractId || undefined,
    publisher: {
      '@type': 'CollegeOrUniversity',
      name: institutionName,
      logo: {
        '@type': 'ImageObject',
        url: institutionLogoUrl
      }
    }
  };

  return {
    title: thesis.title,
    description: description || undefined,
    keywords,
    canonical: canonicalUrl,
    image: ogImageUrl,
    openGraph,
    twitter,
    structuredData: JSON.stringify(structuredData, null, 2)
  };
};

const getBaseUrl = (req) => {
  const host = (typeof req.get === 'function' && req.get('host')) || req.headers?.host || 'localhost:3000';
  const protocol =
    req.protocol ||
    (typeof req.get === 'function' && req.get('x-forwarded-proto')) ||
    req.headers?.['x-forwarded-proto'] ||
    'http';

  return `${protocol}://${host}`;
};

const buildShareLinks = (url, thesis) => {
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(thesis.title || 'Thesis');
  const whatsappText = encodeURIComponent(`${thesis.title} - ${url}`);

  return {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    twitter: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`,
    whatsapp: `https://wa.me/?text=${whatsappText}`,
    email: `mailto:?subject=${encodedTitle}&body=${encodedUrl}`,
    copy: url
  };
};

const formatThesis = async (thesis, options = {}) => {
  const { baseUrl, currentUser } = options;
  let branding = options.branding || null;
  if (!branding) {
    try {
      branding = await getBrandingSettings();
    } catch (brandingError) {
      // ignore
    }
  }
  const slug = createSlug(thesis.title) || thesis.id;
  const canonicalUrl = baseUrl ? `${baseUrl}/thesis/${thesis.id}/${slug}` : `/thesis/${thesis.id}/${slug}`;

  const files = Array.isArray(thesis.files)
    ? thesis.files.map((file) => buildPublicFile(file, { thesisId: thesis.id, currentUser }))
    : [];
  let mostDownloadedFileId = null;
  let highestDownloadCount = -1;

  files.forEach((file) => {
    if (typeof file.downloadCount === 'number' && file.downloadCount > highestDownloadCount) {
      highestDownloadCount = file.downloadCount;
      mostDownloadedFileId = file.id;
    }
  });
  const keywords = parseKeywords(thesis.keywords).map((keyword) => ({
    label: keyword,
    href: `/search?q=${encodeURIComponent(keyword)}`
  }));
  const keywordsEn = parseKeywords(thesis.keywordsEn).map((keyword) => ({
    label: keyword,
    href: `/search?q=${encodeURIComponent(keyword)}`
  }));

  const committee = buildCommittee(thesis);
  const downloadCount = safeNumber(
    typeof thesis.downloadCount === 'number' ? thesis.downloadCount : sumDownloadCount(thesis.files)
  );

  // Build citation asynchronously
  const citation = await buildCitation(thesis, canonicalUrl, branding);

  return {
    thesis: {
      id: thesis.id,
      slug,
      title: thesis.title,
      titleEn: thesis.titleEn || null,
      authorName: thesis.authorName || thesis.submitter?.name || null,
      studentId: thesis.studentId || null,
      graduationYear: thesis.graduationYear || null,
      departmentId: thesis.department?.id || null,
      departmentName: thesis.department?.name || null,
      facultyId: thesis.department?.faculty?.id || null,
      facultyName: thesis.department?.faculty?.name || null,
      researchMethod: thesis.researchMethodCode || null,
      researchMethodLabel: thesis.researchMethodCode
        ? RESEARCH_METHOD_LABELS[thesis.researchMethodCode] || thesis.researchMethodCode
        : null,
      defenseDateLabel: formatDate(thesis.defenseDate),
      publishedAtLabel: formatDate(thesis.publishedAt),
      abstractId: thesis.abstractId || null,
      abstractEn: thesis.abstractEn || null,
      keywords,
      keywordsEn,
      files,
      committee,
      viewCount: safeNumber(thesis.viewCount),
      downloadCount,
      mostDownloadedFileId,
      canonicalUrl,
      shareLinks: buildShareLinks(canonicalUrl, thesis),
      citation,
      exportBibtexUrl: `/thesis/${thesis.id}/export/bibtex`
    },
    meta: buildMeta(thesis, canonicalUrl, { baseUrl, branding })
  };
};

export const show = async (req, res, next) => {
  const thesisId = req.params?.id;

  if (!thesisId) {
    return next();
  }

  try {
    const thesisCacheKey = buildCacheKey('thesis', thesisId);
    const thesisRaw = await withCache(
      thesisCacheKey,
      THESIS_CACHE_TTL,
      async () => {
        if (typeof prisma?.thesis?.findFirst !== 'function') {
          const unavailable = new Error('@prisma/client is not installed');
          unavailable.code = 'PRISMA_UNAVAILABLE';
          throw unavailable;
        }

        return prisma.thesis.findFirst({
          where: {
            id: thesisId,
            status: 'APPROVED'
          },
          select: {
            id: true,
            title: true,
            titleEn: true,
            authorName: true,
            studentId: true,
            graduationYear: true,
            defenseDate: true,
            publishedAt: true,
            abstractId: true,
            abstractEn: true,
            keywords: true,
            keywordsEn: true,
            researchMethodCode: true,
            viewCount: true,
            downloadCount: true,
            department: {
              select: {
                id: true,
                name: true,
                faculty: {
                  select: {
                    id: true,
                    name: true
                  }
                }
              }
            },
            submitter: {
              select: {
                id: true,
                name: true
              }
            },
            advisor1: {
              select: {
                id: true,
                name: true,
                displayName: true,
                department: { select: { id: true, name: true } }
              }
            },
            advisor2: {
              select: {
                id: true,
                name: true,
                displayName: true,
                department: { select: { id: true, name: true } }
              }
            },
            examiner1: {
              select: {
                id: true,
                name: true,
                displayName: true,
                department: { select: { id: true, name: true } }
              }
            },
            examiner2: {
              select: {
                id: true,
                name: true,
                displayName: true,
                department: { select: { id: true, name: true } }
              }
            },
            examiner3: {
              select: {
                id: true,
                name: true,
                displayName: true,
                department: { select: { id: true, name: true } }
              }
            },
            files: {
              orderBy: { sequenceOrder: 'asc' },
              select: {
                id: true,
                thesisId: true,
                fileType: true,
                label: true,
                filename: true,
                originalFilename: true,
                filePath: true,
                fileSize: true,
                mimeType: true,
                accessLevel: true,
                embargoUntil: true,
                embargoReason: true,
                downloadCount: true,
                sequenceOrder: true,
                isExternal: true,
                externalUrl: true
              }
            }
          }
        });
      },
      { skipNull: true }
    );

    if (!thesisRaw) {
      return res.status(404).render('errors/404', {
        title: 'Thesis Not Found',
        message: "The requested thesis couldn't be found or isn't published yet.",
        statusCode: 404
      });
    }

    const isAlternativeThesesRoute = Boolean(
      (req.originalUrl && req.originalUrl.startsWith('/theses/')) ||
      (req.path && req.path.startsWith('/theses/')) ||
      (req.baseUrl && req.baseUrl.startsWith('/theses'))
    );

    const canonicalSlug = createSlug(thesisRaw.title) || thesisRaw.id;

    if (isAlternativeThesesRoute || (req.params?.slug && req.params.slug !== canonicalSlug)) {
      return res.redirect(301, `/thesis/${thesisRaw.id}/${canonicalSlug}`);
    }

    const thesis = structuredClone(thesisRaw);

    const baseUrl = getBaseUrl(req);
    let branding = null;
    try {
      branding = await getBrandingSettings();
    } catch (brandingError) {
      // ignore
    }
    const { thesis: formattedThesis, meta } = await formatThesis(thesis, { baseUrl, currentUser: req.user, branding });

    try {
      const updatedCount = await logView(thesis.id, req);
      if (typeof updatedCount === 'number') {
        formattedThesis.viewCount = updatedCount;
        const updatedRaw = {
          ...thesisRaw,
          viewCount: updatedCount,
        };
        if (Array.isArray(thesisRaw?.files)) {
          updatedRaw.files = thesisRaw.files.map((file) => ({ ...file }));
        }
        await setRemoteCache(thesisCacheKey, updatedRaw, THESIS_CACHE_TTL);
      }
    } catch (logError) {
      console.warn('Failed to record thesis view event', logError);
    }

    try {
      const totalApproved = await withCache(
        TOTAL_APPROVED_CACHE_KEY,
        THESIS_CACHE_TTL,
        async () => {
          if (typeof prisma?.thesis?.count !== 'function') {
            const unavailable = new Error('@prisma/client is not installed');
            unavailable.code = 'PRISMA_UNAVAILABLE';
            throw unavailable;
          }
          return prisma.thesis.count({
            where: { status: 'APPROVED' }
          });
        }
      );

      if (typeof totalApproved === 'number') {
        if (res.locals.publicStats) {
          res.locals.publicStats.totalTheses = totalApproved;
        } else {
          res.locals.publicStats = { totalTheses: totalApproved };
        }
      }
    } catch (countError) {
      console.warn('Failed to refresh public thesis count', countError);
    }

    // Get contact settings for embargo notice
    let contact = null;
    try {
      contact = await getContactSettings();
    } catch (contactError) {
      // eslint-disable-next-line no-console
      console.warn('Failed to load contact settings', contactError);
    }

    return res.renderWithLayout('public/thesis-detail', {
      title: formattedThesis.title,
      thesis: formattedThesis,
      meta,
      contact
    });
  } catch (error) {
    return next(error);
  }
};

export const exportBibtex = async (req, res, next) => {
  const thesisId = req.params?.id;

  if (!thesisId) {
    return res.status(404).send('Thesis not found');
  }

  try {
    const baseUrl = getBaseUrl(req);

    let universityNameForCitation = null;
    try {
      const branding = await getBrandingSettings();
      universityNameForCitation =
        branding.citationUniversityName || branding.universityName || null;
    } catch (brandingError) {
      universityNameForCitation = null;
    }

    const bibtexContent = await generateBibTeX(thesisId, {
      baseUrl,
      universityName: universityNameForCitation
    });

    if (!bibtexContent) {
      return res.status(503).send('BibTeX export is currently unavailable.');
    }

    const buffer = Buffer.from(bibtexContent, 'utf8');
    const filename = `thesis_${thesisId}.bib`;

    res.set({
      'Content-Type': 'application/x-bibtex; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length
    });

    res.send(buffer);

    Promise.resolve(logMetadataExport(thesisId, req)).catch((logError) => {
      console.warn('Failed to log BibTeX export event', logError);
    });

    return null;
  } catch (error) {
    if (error.code === 'NOT_FOUND') {
      return res.status(404).send('Thesis not found');
    }

    if (error.code === 'INVALID_METADATA') {
      return res.status(422).send(error.message || 'Required thesis metadata is incomplete.');
    }

    if (error.code === 'SERVICE_UNAVAILABLE') {
      return res
        .status(503)
        .send('Database client is unavailable; BibTeX export cannot be generated at this time.');
    }

    return next(error);
  }
};

const shouldLogPreview = (req) => {
  const rangeHeader = req.headers?.range;
  if (!rangeHeader) {
    return true;
  }

  return /^bytes=0-/i.test(rangeHeader);
};

export const download = async (req, res, next) => {
  const thesisId = req.params?.id;
  const fileId = req.params?.fileId;

  if (!thesisId || !fileId) {
    return renderErrorResponse(res, {
      statusCode: 404,
      title: 'File Not Found',
      message: 'The requested file could not be located.'
    });
  }

  if (typeof prisma?.thesisFile?.findFirst !== 'function') {
    return renderErrorResponse(res, {
      statusCode: 503,
      title: 'Service Unavailable',
      message: 'Database client is unavailable; downloads are temporarily disabled.'
    });
  }

  try {
    const file = await prisma.thesisFile.findFirst({
      where: { id: fileId, thesisId },
      include: {
        thesis: {
          select: {
            id: true,
            status: true
          }
        }
      }
    });

    if (!file || !file.thesis) {
      return renderErrorResponse(res, {
        statusCode: 404,
        title: 'File Not Found',
        message: 'The requested file could not be located.'
      });
    }

    if (file.thesis.status !== 'APPROVED') {
      return renderErrorResponse(res, {
        statusCode: 404,
        title: 'File Not Found',
        message: 'The requested file could not be located.'
      });
    }

    const isAdmin = req.user?.role === 'ADMIN' || req.user?.role === 'SUPER_ADMIN';
    const embargoUntilDate = file.embargoUntil ? new Date(file.embargoUntil) : null;
    const embargoActive =
      file.accessLevel === 'EMBARGOED' && embargoUntilDate ? embargoUntilDate > new Date() : false;

    if (file.accessLevel === 'RESTRICTED' && !isAdmin) {
      return renderErrorResponse(res, {
        statusCode: 403,
        title: 'Access Restricted',
        message: 'Access to this file is restricted.'
      });
    }

    if (embargoActive) {
      const embargoLabel = embargoUntilDate ? formatDate(embargoUntilDate) : null;
      const reason = file.embargoReason ? ` Reason: ${file.embargoReason}` : '';
      return renderErrorResponse(res, {
        statusCode: 403,
        title: 'File Embargoed',
        message: `This file is embargoed${embargoLabel ? ` until ${embargoLabel}` : ''}.${reason}`.trim()
      });
    }

    if (!['PUBLIC', 'EMBARGOED', 'RESTRICTED'].includes(file.accessLevel)) {
      return renderErrorResponse(res, {
        statusCode: 403,
        title: 'Access Restricted',
        message: 'Downloads are not available for this file.'
      });
    }

    let absolutePath;
    try {
      absolutePath = resolvePublicFilePath(file.filePath);
    } catch (pathError) {
      if (pathError.code === 'INVALID_PATH') {
        return renderErrorResponse(res, {
          statusCode: 404,
          title: 'File Not Found',
          message: 'The requested file could not be located.'
        });
      }
      throw pathError;
    }

    if (!absolutePath) {
      return renderErrorResponse(res, {
        statusCode: 404,
        title: 'File Not Found',
        message: 'The requested file could not be located.'
      });
    }

    let fileStats;
    try {
      fileStats = await fs.promises.stat(absolutePath);
    } catch (statError) {
      if (statError.code === 'ENOENT') {
        return renderErrorResponse(res, {
          statusCode: 404,
          title: 'File Not Found',
          message: 'The requested file could not be located.'
        });
      }
      throw statError;
    }

    const filename = sanitizeFilename(
      file.originalFilename || file.filename || `${file.fileType || 'thesis-file'}.pdf`
    );

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': fileStats.size
    });

    const stream = fs.createReadStream(absolutePath);

    const logDownloadOnce = () => {
      res.removeListener('finish', logDownloadOnce);
      if (res.statusCode >= 200 && res.statusCode < 400) {
        Promise.resolve(logDownload(thesisId, fileId, req)).catch((logError) => {
          console.warn('Failed to log download event', logError);
        });
      }
    };

    res.on('finish', logDownloadOnce);
    res.on('close', () => {
      stream.destroy();
    });
    stream.on('error', (streamError) => {
      res.removeListener('finish', logDownloadOnce);
      if (!res.headersSent) {
        res.status(500).send('Error downloading file');
      }
      next(streamError);
    });

    stream.pipe(res);
    return null;
  } catch (error) {

    if (error.code === 'INVALID_PATH') {
      return renderErrorResponse(res, {
        statusCode: 404,
        title: 'File Not Found',
        message: 'The requested file could not be located.'
      });
    }

    return next(error);
  }
};

export const preview = async (req, res, next) => {
  const thesisId = req.params?.id;
  const fileId = req.params?.fileId;

  if (!thesisId || !fileId) {
    return res.status(404).send('File not found');
  }

  try {
    const thesis = await prisma.thesis.findFirst({
      where: {
        id: thesisId,
        status: 'APPROVED'
      },
      include: {
        files: true
      }
    });

    if (!thesis) {
      return res.status(404).send('Thesis not found');
    }

    const file = thesis.files.find((item) => item.id === fileId);

    if (!file) {
      return res.status(404).send('File not found');
    }

    const now = new Date();
    const embargoActive =
      file.accessLevel === 'EMBARGOED' && file.embargoUntil
        ? new Date(file.embargoUntil) > now
        : false;

    const isAdmin = req.user?.role === 'ADMIN' || req.user?.role === 'SUPER_ADMIN';
    if (file.accessLevel === 'RESTRICTED' && !isAdmin) {
      return res.status(403).send('Access restricted to administrators.');
    }

    if (embargoActive) {
      return res.status(403).send('File is embargoed and unavailable for preview.');
    }

    if (file.accessLevel !== 'PUBLIC' && file.accessLevel !== 'EMBARGOED' && file.accessLevel !== 'RESTRICTED') {
      return res.status(403).send('File preview is not available.');
    }

    const absolutePath = resolvePublicFilePath(file.filePath);

    if (!absolutePath) {
      return res.status(404).send('File not found');
    }

    let fileStats;
    try {
      fileStats = await fs.promises.stat(absolutePath);
    } catch (statError) {
      if (statError.code === 'ENOENT') {
        return res.status(404).send('File not found');
      }
      throw statError;
    }

    if (shouldLogPreview(req)) {
      Promise.resolve(logFileView(thesisId, fileId, req)).catch((error) => {
        console.warn('Failed to log preview event', error);
      });
    }

    const range = req.headers?.range;
    const filename = encodeURIComponent(file.filename || `${file.fileType || 'file'}.pdf`);
    const streamHeaders = {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${filename}"`,
      'Accept-Ranges': 'bytes'
    };

    if (range) {
      const matches = /^bytes=(\d+)-(\d*)$/i.exec(range);
      if (!matches) {
        return res.status(416).send('Invalid range');
      }

      const start = Number(matches[1]);
      let end = matches[2] ? Number(matches[2]) : fileStats.size - 1;

      if (Number.isNaN(start) || Number.isNaN(end) || start >= fileStats.size) {
        return res.status(416).send('Requested range not satisfiable');
      }

      if (end >= fileStats.size) {
        end = fileStats.size - 1;
      }

      const chunkSize = end - start + 1;
      res.status(206);
      res.set({
        ...streamHeaders,
        'Content-Length': chunkSize,
        'Content-Range': `bytes ${start}-${end}/${fileStats.size}`
      });

      const stream = fs.createReadStream(absolutePath, { start, end });
      stream.on('error', next);
      return stream.pipe(res);
    }

    res.set({
      ...streamHeaders,
      'Content-Length': fileStats.size
    });

    const stream = fs.createReadStream(absolutePath);
    stream.on('error', next);
    return stream.pipe(res);
  } catch (error) {

    if (error.code === 'INVALID_PATH') {
      return res.status(404).send('File not found');
    }

    return next(error);
  }
};

export default {
  show,
  preview,
  download,
  exportBibtex,
  buildMeta
};
