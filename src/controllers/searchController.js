import prisma from '../config/database.js';
import { optionalImport } from '../utils/moduleLoader.js';
import { buildCacheKey, getCache as getRemoteCache, setCache as setRemoteCache } from '../services/cacheService.js';
import { RESEARCH_METHODS, RESEARCH_METHOD_LABELS } from '../constants/researchMethods.js';
import { getMethodCacheVersion, bumpMethodCacheVersion } from '../services/methodCacheVersion.js';

const PAGE_SIZE = 10;
const DEFAULT_SORT = 'relevance';
const SORT_OPTIONS = new Set(['relevance', 'newest', 'oldest', 'title', 'views']);
const FALLBACK_METHOD_OPTIONS = RESEARCH_METHODS.map((method, index) => ({
  value: String(method.value || '').toUpperCase(),
  label: method.label || method.value,
  sortOrder: index,
}));
const METHOD_CACHE_TTL_MS = 5 * 60 * 1000;
let methodOptionsCacheEntry = { data: null, expiresAt: 0 };

export const invalidateMethodOptionsCache = () => {
  methodOptionsCacheEntry = { data: null, expiresAt: 0 };
  bumpMethodCacheVersion();
};

const buildSortOptions = (t) => {
  const translate = typeof t === 'function' ? t : (key, fallback) => fallback;
  return [
    { value: 'relevance', label: translate('search.sort.relevance', 'Relevance') },
    { value: 'newest', label: translate('search.sort.newest', 'Newest First') },
    { value: 'oldest', label: translate('search.sort.oldest', 'Oldest First') },
    { value: 'title', label: translate('search.sort.title', 'Title A-Z') },
    { value: 'views', label: translate('search.sort.views', 'Most Viewed') },
  ];
};

const buildMethodPayload = (optionsSource = FALLBACK_METHOD_OPTIONS) => {
  const normalized = (optionsSource || [])
    .map((option, index) => {
      if (!option) return null;
      const rawValue = option.value ?? option.code ?? '';
      const value = String(rawValue || '').toUpperCase();
      if (!value) return null;
      const label =
        option.label ??
        option.name ??
        option.nameEn ??
        option.name_en ??
        option.displayName ??
        (rawValue || value);
      const sortOrder = typeof option.sortOrder === 'number' ? option.sortOrder : index;
      return { value, label, sortOrder };
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (a.sortOrder !== b.sortOrder) {
        return a.sortOrder - b.sortOrder;
      }
      return a.label.localeCompare(b.label, undefined, { sensitivity: 'base' });
    });

  const options = normalized.map(({ sortOrder, ...rest }) => rest);
  const labels = options.reduce((accumulator, method) => {
    accumulator[method.value] = method.label;
    return accumulator;
  }, {});

  return {
    options,
    labels,
    valueSet: new Set(options.map((method) => method.value)),
  };
};

const getFallbackMethodPayload = () => buildMethodPayload(FALLBACK_METHOD_OPTIONS);

const getMethodOptionsPayload = async () => {
  const now = Date.now();
  if (methodOptionsCacheEntry.data && methodOptionsCacheEntry.expiresAt > now) {
    return methodOptionsCacheEntry.data;
  }

  try {
    const records = await prisma.researchMethod.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: {
        code: true,
        name: true,
        nameEn: true,
        sortOrder: true,
      },
    });

    const mappedOptions = records.map((record, index) => ({
      value: String(record.code || '').toUpperCase(),
      label: record.name || record.nameEn || record.code || `Method ${index + 1}`,
      sortOrder: typeof record.sortOrder === 'number' ? record.sortOrder : index,
    }));

    const payload = buildMethodPayload(mappedOptions.length ? mappedOptions : FALLBACK_METHOD_OPTIONS);
    methodOptionsCacheEntry.data = payload;
    methodOptionsCacheEntry.expiresAt = now + METHOD_CACHE_TTL_MS;
    return payload;
  } catch (error) {
    if (!isPrismaUnavailable(error)) {
      console.warn('[search] Failed to load research methods:', error.message);
    }
    const fallbackPayload = getFallbackMethodPayload();
    methodOptionsCacheEntry.data = fallbackPayload;
    methodOptionsCacheEntry.expiresAt = now + METHOD_CACHE_TTL_MS;
    return fallbackPayload;
  }
};

let prismaNamespace = null;
try {
  const prismaModule = await optionalImport('@prisma/client');
  prismaNamespace = prismaModule?.Prisma ?? prismaModule?.default?.Prisma ?? null;
} catch (error) {
  prismaNamespace = null;
}

const prismaSql = prismaNamespace?.sql ?? null;
const prismaJoin = prismaNamespace?.join ?? null;
const prismaRaw = prismaNamespace?.raw ?? null;

const isPrismaUnavailable = (error) =>
  typeof error?.message === 'string' && error.message.includes('@prisma/client is not installed');

const parsePage = (value) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
};

const parseSort = (value) => {
  if (!value) return DEFAULT_SORT;
  return SORT_OPTIONS.has(value) ? value : DEFAULT_SORT;
};

const ensureArrayParam = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.map((item) => String(item)).filter(Boolean);
  }
  if (typeof value === 'string') {
    if (value.includes(',')) {
      return value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
    }
    return [value];
  }
  return [];
};

const parseYear = (value) => {
  if (!value) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : null;
};

const trimQuery = (value) => (typeof value === 'string' ? value.trim() : '');

const shouldUsePostgres = () => {
  if (process.env.SEARCH_ENABLE_TSEARCH !== 'true') {
    return false;
  }
  const provider = process.env.DATABASE_PROVIDER?.toLowerCase();
  if (provider) {
    if (provider.includes('postgres')) return true;
    if (provider.includes('mysql')) return false;
  }
  const url = process.env.DATABASE_URL?.toLowerCase();
  if (!url) return false;
  return url.startsWith('postgres');
};

const escapeRegExp = (term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const escapeHtml = (value) => {
  if (typeof value !== 'string') return '';
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

const buildSearchTerms = (query) => {
  if (!query) return [];
  const parts = query
    .split(/[\s]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 1);
  return Array.from(new Set(parts.map((part) => part.toLowerCase())));
};

const highlightText = (text, terms) => {
  if (!text) return '';
  const escaped = escapeHtml(text);
  if (!terms.length) return escaped;
  const pattern = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi');
  return escaped.replace(pattern, (match) => `<mark class="rounded bg-yellow-200 px-1 text-slate-900">${match}</mark>`);
};

const createSnippet = (text, terms) => {
  if (!text) return '';
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';

  if (!terms.length) {
    return clean.slice(0, 200) + (clean.length > 200 ? '…' : '');
  }

  const lower = clean.toLowerCase();
  let index = -1;
  for (const term of terms) {
    index = lower.indexOf(term);
    if (index !== -1) break;
  }

  if (index === -1) {
    return clean.slice(0, 200) + (clean.length > 200 ? '…' : '');
  }

  const start = Math.max(0, index - 80);
  const end = Math.min(clean.length, start + 220);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < clean.length ? '…' : '';
  return `${prefix}${clean.slice(start, end)}${suffix}`;
};

const formatNumber = (value) => {
  const numeric = Number(value) || 0;
  try {
    return numeric.toLocaleString('en-US');
  } catch (error) {
    return String(numeric);
  }
};

const formatDate = (value) => {
  if (!value) return null;
  try {
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));
  } catch (error) {
    return null;
  }
};

const buildKeywordTags = (primaryKeywords, secondaryKeywords, terms) => {
  const tags = [];
  const seen = new Set();

  const appendKeywords = (value) => {
    if (!value) return;
    value
      .split(',')
      .map((keyword) => keyword.trim())
      .filter(Boolean)
      .forEach((keyword) => {
        const key = keyword.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        tags.push({
          label: keyword,
          highlighted: highlightText(keyword, terms),
        });
      });
  };

  appendKeywords(primaryKeywords);
  appendKeywords(secondaryKeywords);

  return tags;
};

const joinConditionsWithAnd = (conditions) => {
  if (!conditions.length) {
    return prismaSql``;
  }

  if (prismaJoin && prismaRaw) {
    return prismaJoin(conditions, prismaRaw` AND `);
  }

  let combined = conditions[0];
  for (let index = 1; index < conditions.length; index += 1) {
    combined = prismaSql`${combined} AND ${conditions[index]}`;
  }
  return combined;
};

const decorateResults = (rows, terms, methodLabelMap = RESEARCH_METHOD_LABELS) =>
  rows.map((item) => {
    const snippet = createSnippet(
      item.abstractId || item.abstract_id || item.abstractEn || item.abstract_en || '',
      terms
    );
    const resolvedTitle = item.title ?? item.title_en ?? item.titleEn ?? '';
    const departmentName = item.departmentName ?? item.department_name ?? item.department?.name ?? null;
    const facultyName = item.facultyName ?? item.faculty_name ?? item.department?.faculty?.name ?? null;
    const methodValue =
      item.researchMethodCode ?? item.research_method ?? item.researchmethod ?? null;
    const methodLabel = methodValue ? methodLabelMap[methodValue] || methodValue : null;

    return {
      id: item.id,
      title: resolvedTitle,
      highlightedTitle: highlightText(resolvedTitle, terms),
      author:
        item.authorName ??
        item.author_name ??
        item.submitter?.name ??
        item.submitter?.username ??
        'Unknown Student',
      year: item.graduationYear ?? item.graduation_year ?? null,
      departmentName,
      facultyName,
      snippetHtml: highlightText(snippet, terms),
      keywords: buildKeywordTags(item.keywords ?? '', item.keywordsEn ?? item.keywords_en ?? '', terms),
      viewCountLabel: formatNumber(item.viewCount ?? item.view_count ?? 0),
      downloadCountLabel: formatNumber(item.downloadCount ?? item.download_count ?? 0),
      detailUrl: `/theses/${item.id}`,
      publishedLabel: formatDate(item.publishedAt ?? item.published_at ?? null),
      researchMethod: methodValue,
      researchMethodLabel: methodLabel,
    };
  });

const buildPagination = (currentPage, totalPages) => {
  if (totalPages <= 1) return [];
  const maxButtons = 7;
  const pages = [];
  let start = Math.max(1, currentPage - Math.floor(maxButtons / 2));
  let end = start + maxButtons - 1;
  if (end > totalPages) {
    end = totalPages;
    start = Math.max(1, end - maxButtons + 1);
  }
  for (let page = start; page <= end; page += 1) {
    pages.push(page);
  }
  return pages;
};

const buildActiveFilters = (
  faculties,
  facultyIds,
  departmentIds,
  year,
  methods = [],
  methodLabelMap = RESEARCH_METHOD_LABELS
) => {
  const active = [];
  const facultyMap = new Map();
  const departmentMap = new Map();

  faculties.forEach((faculty) => {
    facultyMap.set(faculty.id, faculty.name);
    faculty.departments?.forEach((department) => {
      departmentMap.set(department.id, { name: department.name, facultyName: faculty.name });
    });
  });

  facultyIds.forEach((id) => {
    if (facultyMap.has(id)) {
      active.push({ type: 'faculty', id, label: facultyMap.get(id) });
    }
  });

  departmentIds.forEach((id) => {
    if (departmentMap.has(id)) {
      const department = departmentMap.get(id);
      active.push({ type: 'department', id, label: `${department.name} (${department.facultyName})` });
    }
  });

  if (year) {
    active.push({ type: 'year', id: String(year), label: `Graduation Year ${year}` });
  }

  methods.forEach((value) => {
    if (!value) return;
    active.push({ type: 'method', id: value, label: `Method: ${methodLabelMap[value] || value}` });
  });

  return active;
};

const normalizeFaculties = (faculties) =>
  faculties.map((faculty) => ({
    id: faculty.id,
    name: faculty.name,
    departments: (faculty.departments || []).map((department) => ({
      id: department.id,
      name: department.name,
    })),
  }));

const normalizeYears = (groups) =>
  groups
    .filter((group) => typeof group.graduationYear === 'number' || typeof group.graduation_year === 'number')
    .map((group) => ({
      year: group.graduationYear ?? group.graduation_year,
      count: Number(group?._count?._all ?? group.count ?? 0),
    }))
    .sort((a, b) => b.year - a.year);

const runPostgresSearch = async ({ query, facultyIds, departmentIds, year, yearFrom, yearTo, methods = [], sort, page, searchIn = 'all' }) => {
  if (!prismaSql || !prismaJoin) return null;
  if (!shouldUsePostgres()) return null;

  // Build search vector based on searchIn field
  let vectorFields;
  switch (searchIn) {
    case 'title':
      vectorFields = prismaSql`coalesce(t.title, '') || ' ' || coalesce(t.title_en, '')`;
      break;
    case 'abstract':
      vectorFields = prismaSql`coalesce(t.abstract_id, '') || ' ' || coalesce(t.abstract_en, '')`;
      break;
    case 'keywords':
      vectorFields = prismaSql`coalesce(t.keywords, '') || ' ' || coalesce(t.keywords_en, '')`;
      break;
    case 'author':
      vectorFields = prismaSql`coalesce(t.author_name, '') || ' ' ||
        coalesce(a1.display_name, '') || ' ' ||
        coalesce(a2.display_name, '') || ' ' ||
        coalesce(e1.display_name, '') || ' ' ||
        coalesce(e2.display_name, '') || ' ' ||
        coalesce(e3.display_name, '')`;
      break;
    case 'all':
    default:
      vectorFields = prismaSql`coalesce(t.title, '') || ' ' ||
        coalesce(t.title_en, '') || ' ' ||
        coalesce(t.abstract_id, '') || ' ' ||
        coalesce(t.abstract_en, '') || ' ' ||
        coalesce(t.keywords, '') || ' ' ||
        coalesce(t.keywords_en, '') || ' ' ||
        coalesce(t.author_name, '') || ' ' ||
        coalesce(d.name, '') || ' ' ||
        coalesce(f.name, '') || ' ' ||
        coalesce(a1.display_name, '') || ' ' ||
        coalesce(a2.display_name, '') || ' ' ||
        coalesce(e1.display_name, '') || ' ' ||
        coalesce(e2.display_name, '') || ' ' ||
        coalesce(e3.display_name, '')`;
      break;
  }

  const vector = prismaSql`to_tsvector('indonesian', ${vectorFields})`;
  const tsQuery = prismaSql`plainto_tsquery('indonesian', ${query})`;

  const conditions = [prismaSql`t.status = 'APPROVED'`, prismaSql`${vector} @@ ${tsQuery}`];

  if (facultyIds.length) {
    const facultyList = prismaJoin(facultyIds.map((id) => prismaSql`${id}`));
    conditions.push(prismaSql`f.id IN (${facultyList})`);
  }

  if (departmentIds.length) {
    const departmentList = prismaJoin(departmentIds.map((id) => prismaSql`${id}`));
    conditions.push(prismaSql`d.id IN (${departmentList})`);
  }

  if (methods.length) {
    const methodList = prismaJoin(methods.map((value) => prismaSql`${value}`));
    conditions.push(prismaSql`t.research_method_code IN (${methodList})`);
  }

  if (year !== null) {
    conditions.push(prismaSql`t.graduation_year = ${year}`);
  } else {
    if (yearFrom !== null && yearTo !== null) {
      conditions.push(prismaSql`t.published_at >= ${new Date(yearFrom, 0, 1).toISOString()} AND t.published_at <= ${new Date(yearTo, 11, 31, 23, 59, 59).toISOString()}`);
    } else if (yearFrom !== null) {
      conditions.push(prismaSql`t.published_at >= ${new Date(yearFrom, 0, 1).toISOString()}`);
    } else if (yearTo !== null) {
      conditions.push(prismaSql`t.published_at <= ${new Date(yearTo, 11, 31, 23, 59, 59).toISOString()}`);
    }
  }

  const whereClause = prismaSql`WHERE ${joinConditionsWithAnd(conditions)}`;

  const limit = PAGE_SIZE;
  const offset = (page - 1) * limit;

  let orderClause;
  switch (sort) {
    case 'newest':
      orderClause = prismaSql`ORDER BY t.published_at DESC NULLS LAST`;
      break;
    case 'oldest':
      orderClause = prismaSql`ORDER BY t.published_at ASC NULLS LAST`;
      break;
    case 'title':
      orderClause = prismaSql`ORDER BY t.title ASC`;
      break;
    case 'views':
      orderClause = prismaSql`ORDER BY t.view_count DESC, t.published_at DESC NULLS LAST`;
      break;
    case 'relevance':
    default:
      orderClause = prismaSql`ORDER BY rank DESC, t.published_at DESC NULLS LAST`;
      break;
  }

  const querySql = prismaSql`
    SELECT
      t.id,
      t.title,
      t.title_en,
      t.author_name,
      t.student_id,
      t.graduation_year,
      t.research_method_code,
      t.published_at,
      t.abstract_id,
      t.keywords,
      t.view_count,
      t.download_count,
      t.department_id,
      d.name AS department_name,
      f.name AS faculty_name,
      ts_rank(${vector}, ${tsQuery}) AS rank,
      COUNT(*) OVER() AS total_count
    FROM theses t
    LEFT JOIN departments d ON d.id = t.department_id
    LEFT JOIN faculties f ON f.id = d.faculty_id
    LEFT JOIN lecturers a1 ON a1.id = t.advisor1_id
    LEFT JOIN lecturers a2 ON a2.id = t.advisor2_id
    LEFT JOIN lecturers e1 ON e1.id = t.examiner1_id
    LEFT JOIN lecturers e2 ON e2.id = t.examiner2_id
    LEFT JOIN lecturers e3 ON e3.id = t.examiner3_id
    ${whereClause}
    ${orderClause}
    LIMIT ${limit}
    OFFSET ${offset}
  `;

  try {
    const rows = await prisma.$queryRaw(querySql);
    const totalCount = rows.length ? Number(rows[0]?.total_count ?? rows.length) : 0;

    return {
      totalCount,
      results: rows.map((row) => ({
        ...row,
        graduationYear: row.graduation_year,
        researchMethodCode: row.research_method_code,
        publishedAt: row.published_at,
        abstractId: row.abstract_id,
        departmentName: row.department_name,
        facultyName: row.faculty_name,
        viewCount: Number(row.view_count ?? 0),
        downloadCount: Number(row.download_count ?? 0),
      })),
    };
  } catch (error) {
    if (process.env.DEBUG_POSTGRES_SEARCH === 'true') {
      // eslint-disable-next-line no-console
      console.warn('[search] raw SQL error context:', {
        sql: querySql?.sql,
        params: querySql?.values,
        message: error?.message,
      });
    }
    throw error;
  }
};

const runPrismaSearch = async ({ query, facultyIds, departmentIds, year, yearFrom, yearTo, methods = [], sort, page, searchIn = 'all' }) => {
  const filters = {
    status: 'APPROVED',
  };

  if (facultyIds.length) {
    filters.department = {
      ...(filters.department || {}),
      facultyId: facultyIds.length === 1 ? facultyIds[0] : { in: facultyIds },
    };
  }

  if (departmentIds.length) {
    filters.departmentId = departmentIds.length === 1 ? departmentIds[0] : { in: departmentIds };
  }

  if (methods.length) {
    filters.researchMethodCode = methods.length === 1 ? methods[0] : { in: methods };
  }

  if (year !== null) {
    filters.graduationYear = year;
  } else {
    if (yearFrom !== null && yearTo !== null) {
      filters.publishedAt = {
        gte: new Date(yearFrom, 0, 1),
        lte: new Date(yearTo, 11, 31, 23, 59, 59)
      };
    } else if (yearFrom !== null) {
      filters.publishedAt = {
        gte: new Date(yearFrom, 0, 1)
      };
    } else if (yearTo !== null) {
      filters.publishedAt = {
        lte: new Date(yearTo, 11, 31, 23, 59, 59)
      };
    }
  }

  if (query) {
    const textMatch = { contains: query, mode: 'insensitive' };

    // Build OR conditions based on searchIn field
    switch (searchIn) {
      case 'title':
        filters.OR = [
          { title: textMatch },
          { titleEn: textMatch },
        ];
        break;
      case 'abstract':
        filters.OR = [
          { abstractId: textMatch },
          { abstractEn: textMatch },
        ];
        break;
      case 'keywords':
        filters.OR = [
          { keywords: textMatch },
          { keywordsEn: textMatch },
        ];
        break;
      case 'author':
        filters.OR = [
          { authorName: textMatch },
          { studentId: textMatch },
          { advisor1: { is: { displayName: textMatch } } },
          { advisor2: { is: { displayName: textMatch } } },
          { examiner1: { is: { displayName: textMatch } } },
          { examiner2: { is: { displayName: textMatch } } },
          { examiner3: { is: { displayName: textMatch } } },
        ];
        break;
      case 'all':
      default:
        filters.OR = [
          { title: textMatch },
          { titleEn: textMatch },
          { abstractId: textMatch },
          { abstractEn: textMatch },
          { keywords: textMatch },
          { keywordsEn: textMatch },
          { authorName: textMatch },
          { studentId: textMatch },
          { advisor1: { is: { displayName: textMatch } } },
          { advisor2: { is: { displayName: textMatch } } },
          { examiner1: { is: { displayName: textMatch } } },
          { examiner2: { is: { displayName: textMatch } } },
          { examiner3: { is: { displayName: textMatch } } },
          { department: { is: { name: textMatch } } },
          { department: { is: { faculty: { is: { name: textMatch } } } } },
          { submitter: { is: { name: textMatch } } },
        ];
        break;
    }
  }

  let orderBy;
  switch (sort) {
    case 'newest':
      orderBy = [{ publishedAt: 'desc' }];
      break;
    case 'oldest':
      orderBy = [{ publishedAt: 'asc' }];
      break;
    case 'title':
      orderBy = [{ title: 'asc' }];
      break;
    case 'views':
      orderBy = [{ viewCount: 'desc' }, { publishedAt: 'desc' }];
      break;
    case 'relevance':
    default:
      orderBy = query ? [{ publishedAt: 'desc' }] : [{ publishedAt: 'desc' }];
      break;
  }

  const limit = PAGE_SIZE;
  const skip = (page - 1) * limit;

  const [totalCount, theses] = await Promise.all([
    prisma.thesis.count({ where: filters }),
    prisma.thesis.findMany({
      where: filters,
      include: {
        department: {
          include: {
            faculty: true,
          },
        },
        submitter: {
          select: {
            name: true,
            username: true,
          },
        },
      },
      orderBy,
      take: limit,
      skip,
    }),
  ]);

  return {
    totalCount,
    results: theses.map((thesis) => ({
      id: thesis.id,
      title: thesis.title,
      titleEn: thesis.titleEn,
      authorName: thesis.authorName,
      studentId: thesis.studentId,
      graduationYear: thesis.graduationYear,
      researchMethodCode: thesis.researchMethodCode,
      publishedAt: thesis.publishedAt,
      abstractId: thesis.abstractId,
      keywords: thesis.keywords,
      viewCount: thesis.viewCount,
      downloadCount: thesis.downloadCount,
      departmentName: thesis.department?.name ?? null,
      facultyName: thesis.department?.faculty?.name ?? null,
      submitter: thesis.submitter,
    })),
  };
};

const search = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  const t = typeof req.t === 'function' ? req.t.bind(req) : (key, fallback) => fallback || key;
  const query = trimQuery(req.query.q ?? '');
  const page = parsePage(req.query.page);
  const sort = parseSort(req.query.sort);
  const facultyIds = ensureArrayParam(req.query.faculty);
  const departmentIds = ensureArrayParam(req.query.department);
  const requestedMethodValues = Array.from(
    new Set(ensureArrayParam(req.query.method).map((value) => String(value).toUpperCase()))
  );
  const year = parseYear(req.query.year);
  const yearFrom = parseYear(req.query.yearFrom);
  const yearTo = parseYear(req.query.yearTo);
  const searchIn = req.query.searchIn && ['all', 'title', 'abstract', 'keywords', 'author'].includes(req.query.searchIn)
    ? req.query.searchIn
    : 'all';
  const locale = typeof req.getLocale === 'function' ? req.getLocale() : 'en';
  res.locals.searchQuery = query;

  const terms = buildSearchTerms(query);

  let methodOptionsPayload = getFallbackMethodPayload();
  let methodOptions = methodOptionsPayload.options;
  let methodLabelMap = methodOptionsPayload.labels;
  let methodValueSet = methodOptionsPayload.valueSet;
  let methodFilters = requestedMethodValues.filter((value) => methodValueSet.has(value));

  const shouldSearch = true;

  try {
    methodOptionsPayload = await getMethodOptionsPayload();
    methodOptions = methodOptionsPayload.options;
    methodLabelMap = methodOptionsPayload.labels;
    methodValueSet = methodOptionsPayload.valueSet;
    methodFilters = requestedMethodValues.filter((value) => methodValueSet.has(value));

    const methodCacheVersion = getMethodCacheVersion();

    const cacheKey = buildCacheKey(
      'search',
      locale,
      query || 'all',
      facultyIds.length ? [...facultyIds].sort().join('-') : 'all-faculties',
      departmentIds.length ? [...departmentIds].sort().join('-') : 'all-departments',
      methodFilters.length ? [...methodFilters].sort().join('-') : 'all-methods',
      year ?? yearFrom ?? yearTo ?? 'all-years',
      yearFrom ?? 'no-from',
      yearTo ?? 'no-to',
      searchIn,
      sort,
      page,
      `methods-v${methodCacheVersion}`
    );

    const cachedPayload = await getRemoteCache(cacheKey);
    if (cachedPayload) {
      return layoutRenderer('public/search', cachedPayload);
    }

    const [facultiesRaw, yearGroups] = await Promise.all([
      prisma.faculty.findMany({
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          departments: {
            orderBy: { name: 'asc' },
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
      prisma.thesis.groupBy({
        by: ['graduationYear'],
        where: { status: 'APPROVED', graduationYear: { not: null } },
        _count: { _all: true },
      }),
    ]);

    const faculties = normalizeFaculties(facultiesRaw);
    const years = normalizeYears(yearGroups);

    let searchResult = { results: [], totalCount: 0 };
    let usedPostgres = false;

    // Use PostgreSQL full-text search only if there's a search query
    if (query) {
      try {
        const postgresResult = await runPostgresSearch({
          query,
          facultyIds,
          departmentIds,
          year,
          yearFrom,
          yearTo,
          methods: methodFilters,
          sort,
          page,
          searchIn,
        });
        if (postgresResult) {
          searchResult = postgresResult;
          usedPostgres = true;
        }
      } catch (error) {
        if (!isPrismaUnavailable(error)) {
          // fall back to Prisma search for any runtime errors in raw query
          console.warn('[search] Falling back to Prisma search due to error:', error.message);
        } else {
          throw error;
        }
      }
    }

    // Use regular Prisma query for browsing (no search text) or as fallback
    if (!usedPostgres) {
      const prismaResult = await runPrismaSearch({
        query,
        facultyIds,
        departmentIds,
        year,
        yearFrom,
        yearTo,
        methods: methodFilters,
        sort,
        page,
        searchIn,
      });
      searchResult = prismaResult;
    }

    const decorated = decorateResults(searchResult.results, terms, methodLabelMap);
    const totalPages = searchResult.totalCount ? Math.ceil(searchResult.totalCount / PAGE_SIZE) : 0;
    const pagination = buildPagination(page, totalPages);
    const start = searchResult.totalCount ? (page - 1) * PAGE_SIZE + 1 : 0;
    const end = searchResult.totalCount ? Math.min(page * PAGE_SIZE, searchResult.totalCount) : 0;
    const activeFilters = buildActiveFilters(
      faculties,
      facultyIds,
      departmentIds,
      year,
      methodFilters,
      methodLabelMap
    );

    const payload = {
      title: query ? `${t('search.title', 'Search Theses')}: ${query}` : t('search.title', 'Search Theses'),
      query,
      sort,
      sortOptions: buildSortOptions(t),
      faculties,
      years,
      methodOptions,
      results: decorated,
      totalCount: searchResult.totalCount,
      page,
      pagination,
      totalPages,
      start,
      end,
      terms,
      activeFilters,
      pageSize: PAGE_SIZE,
      searchPerformed: shouldSearch,
      usedPostgres,
      facultyIds,
      departmentIds,
      selectedMethods: methodFilters,
      year,
      yearFrom,
      yearTo,
      searchIn,
    };

    await setRemoteCache(cacheKey, payload, 2 * 60);

    return layoutRenderer('public/search', payload);
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return layoutRenderer('public/search', {
        title: t('search.title', 'Search Theses'),
        query,
        sort,
        sortOptions: buildSortOptions(t),
        faculties: [],
        years: [],
        methodOptions,
        results: [],
        totalCount: 0,
        page,
        pagination: [],
        totalPages: 0,
        start: 0,
        end: 0,
        terms,
        activeFilters: [],
        pageSize: PAGE_SIZE,
        searchPerformed: shouldSearch,
        offline: true,
        facultyIds,
        departmentIds,
        selectedMethods: methodFilters,
        year,
        yearFrom,
        yearTo,
        searchIn,
      });
    }

    return next(error);
  }
};

export default {
  search,
};
