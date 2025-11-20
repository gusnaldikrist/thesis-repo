import prisma from '../config/database.js';
import { buildCacheKey, getCache as getRemoteCache, setCache as setRemoteCache } from '../services/cacheService.js';
import { RESEARCH_METHODS, RESEARCH_METHOD_LABELS } from '../constants/researchMethods.js';
import { getContactSettings } from '../services/contactService.js';
import { getAboutSettings } from '../services/aboutService.js';
import { getMethodCacheVersion } from '../services/methodCacheVersion.js';

const isPrismaUnavailable = (error) =>
  typeof error?.message === 'string' && error.message.includes('@prisma/client is not installed');

const CACHE_TTL_MS = 5 * 60 * 1000;
const REMOTE_HOME_TTL = 5 * 60;
const REMOTE_COLLECTION_TTL = 60 * 60;
const REMOTE_DETAIL_TTL = 10 * 60;
const REMOTE_YEAR_DETAIL_TTL = 5 * 60;

const caches = {
  faculties: { data: null, expiresAt: 0 },
  years: { data: null, expiresAt: 0 },
  methods: { data: null, expiresAt: 0 },
  facultyDetails: new Map(),
  yearDetails: new Map()
};

export const invalidateMethodBrowseCache = () => {
  caches.methods.data = null;
  caches.methods.expiresAt = 0;
};

export const browseIndex = (req, res) => res.redirect('/browse/faculties');

export const browseRecent = (req, res) => res.redirect('/search?sort=newest');

export const browsePopular = (req, res) => res.redirect('/search?sort=views');

export const contactPage = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  try {
    const contact = await getContactSettings();

    return layoutRenderer('public/contact', {
      title: 'Contact',
      contact,
      offline: false
    });
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return layoutRenderer('public/contact', {
        title: 'Contact',
        contact: null,
        offline: true
      });
    }

    return next(error);
  }
};

export const aboutPage = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  try {
    const about = await getAboutSettings();

    return layoutRenderer('public/about', {
      title: 'About',
      about,
      offline: false
    });
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return layoutRenderer('public/about', {
        title: 'About',
        about: null,
        offline: true
      });
    }

    return next(error);
  }
};

const getCachedValue = (entry) => {
  if (!entry) return null;
  if (entry.expiresAt && entry.expiresAt > Date.now()) {
    return entry.data;
  }
  return null;
};

const setCachedValue = (entry, data) => {
  if (!entry) return;
  entry.data = data;
  entry.expiresAt = Date.now() + CACHE_TTL_MS;
};

const mapMethodCounts = (groups = [], methodRecords = []) => {
  const countMap = new Map();
  groups.forEach((group) => {
    const value = group.researchMethodCode ?? group.research_method;
    if (!value) return;
    const count = Number(group?._count?._all ?? group.count ?? 0);
    countMap.set(value, count);
  });

  const sourceMethods =
    Array.isArray(methodRecords) && methodRecords.length > 0
      ? methodRecords
      : RESEARCH_METHODS;

  return sourceMethods
    .filter((method) => method.isActive !== false)
    .map((method, index) => {
      const value = method.code ?? method.value;
      return {
        value,
        label: method.name ?? method.label ?? value,
        nameEn: method.nameEn ?? method.labelEn,
        count: countMap.get(value) ?? 0,
        sortOrder: typeof method.sortOrder === 'number' ? method.sortOrder : index
      };
    })
    .sort((a, b) => {
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      if (a.sortOrder !== b.sortOrder) {
        return a.sortOrder - b.sortOrder;
      }
      return a.label.localeCompare(b.label);
    });
};
const getCachedDetail = (map, key) => {
  if (!map || !map.has(key)) return null;
  const entry = map.get(key);
  if (entry.expiresAt > Date.now()) {
    return entry.data;
  }
  map.delete(key);
  return null;
};

const setCachedDetail = (map, key, data) => {
  if (!map) return;
  map.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
};

const safeNumber = (value) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
};

const formatNumber = (value) => {
  const numeric = safeNumber(value);
  try {
    return numeric.toLocaleString('en-US');
  } catch (error) {
    return String(numeric);
  }
};

const formatDate = (value) => {
  if (!value) return null;
  try {
    const formatted = new Intl.DateTimeFormat('en-US', {
      month: 'long',
      day: '2-digit',
      year: 'numeric'
    }).format(new Date(value));
    return formatted.replace(',', '');
  } catch (error) {
    return null;
  }
};

const mapDepartmentCounts = (groups) => {
  const map = new Map();
  groups
    .filter((group) => group?.departmentId)
    .forEach((group) => {
      const departmentId = group.departmentId;
      const count = safeNumber(group?._count?._all);
      map.set(departmentId, count);
    });
  return map;
};

const buildFacultyCards = (faculties, departmentCountMap) => {
  return faculties.map((faculty) => {
    const thesisCount = Array.isArray(faculty.departments)
      ? faculty.departments.reduce((total, dept) => total + (departmentCountMap.get(dept.id) || 0), 0)
      : 0;

    return {
      id: faculty.id,
      name: faculty.name,
      nameEn: faculty.nameEn || null,
      code: faculty.code || null,
      thesisCount,
      thesisCountLabel: formatNumber(thesisCount),
      departmentCount: Array.isArray(faculty.departments) ? faculty.departments.length : 0,
      href: `/browse/faculties/${faculty.id}`
    };
  });
};

const buildYearTimeline = (groups) => {
  return groups
    .filter((group) => typeof group.graduationYear === 'number')
    .map((group) => ({
      year: group.graduationYear,
      thesisCount: safeNumber(group?._count?._all),
      thesisCountLabel: formatNumber(group?._count?._all)
    }));
};

const YEAR_PAGE_SIZE = 20;

const normalizeYearSort = (value) => {
  const allowed = new Set(['published_desc', 'title_asc', 'views_desc', 'author_asc']);
  if (!value || !allowed.has(value)) {
    return 'published_desc';
  }
  return value;
};

const buildYearOrderBy = (sort) => {
  switch (sort) {
    case 'title_asc':
      return [{ title: 'asc' }, { publishedAt: 'desc' }];
    case 'views_desc':
      return [{ viewCount: 'desc' }, { publishedAt: 'desc' }];
    case 'author_asc':
      return [{ authorName: 'asc' }, { title: 'asc' }];
    case 'published_desc':
    default:
      return [{ publishedAt: 'desc' }, { title: 'asc' }];
  }
};

const buildFacultyBreakdown = (departments, departmentCountMap) => {
  const facultyMap = new Map();

  departments.forEach((department) => {
    const thesisCount = departmentCountMap.get(department.id) || 0;
    const facultyId = department.faculty?.id;

    if (!facultyId) {
      return;
    }

    if (!facultyMap.has(facultyId)) {
      facultyMap.set(facultyId, {
        id: facultyId,
        name: department.faculty.name,
        thesisCount: 0
      });
    }

    const summary = facultyMap.get(facultyId);
    summary.thesisCount += thesisCount;
  });

  return Array.from(facultyMap.values())
    .map((summary) => ({
      ...summary,
      thesisCountLabel: formatNumber(summary.thesisCount)
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
};

const buildThesisCard = (thesis) => {
  const authorName = thesis.authorName || thesis.submitter?.name || thesis.submitter?.username || 'Unknown Student';
  const supervisors = [
    thesis.advisor1?.displayName || thesis.advisor1?.name,
    thesis.advisor2?.displayName || thesis.advisor2?.name
  ].filter(Boolean);
  const supervisorLabel = supervisors.length ? supervisors.join(' & ') : 'Belum ditentukan';
  const summary = truncateText(thesis.abstractId || thesis.abstractEn, 180);

  return {
    id: thesis.id,
    title: thesis.title,
    titleEn: thesis.titleEn || null,
    author: authorName,
    department: thesis.department?.name || null,
    year: thesis.graduationYear || '—',
    viewCount: safeNumber(thesis.viewCount),
    viewCountLabel: formatNumber(thesis.viewCount),
    downloadCount: safeNumber(thesis.downloadCount),
    downloadCountLabel: formatNumber(thesis.downloadCount),
    detailUrl: `/theses/${thesis.id}`,
    summary,
    supervisorLabel
  };
};

const buildDepartmentSummary = (department, thesisCount) => ({
  id: department.id,
  name: department.name,
  nameEn: department.nameEn || null,
  thesisCount,
  thesisCountLabel: formatNumber(thesisCount),
  href: `/browse/departments/${department.id}`
});

const truncateText = (value, length = 220) => {
  if (!value) return '';
  const clean = String(value).replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= length) return clean;
  return `${clean.slice(0, length)}…`;
};

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const parseIdentifier = (value) => {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  return null;
};

const parseYearFilter = (value) => {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : null;
};

const normalizeSort = (value) => {
  const allowed = new Set(['year_desc', 'year_asc', 'title_asc', 'views_desc']);
  if (!value || !allowed.has(value)) {
    return 'year_desc';
  }
  return value;
};

const buildDepartmentResult = (thesis) => {
  const keywords = [];
  const pushKeywords = (value) => {
    if (!value) return;
    value
      .split(',')
      .map((keyword) => keyword.trim())
      .filter(Boolean)
      .forEach((keyword) => {
        if (!keywords.includes(keyword)) {
          keywords.push(keyword);
        }
      });
  };

  pushKeywords(thesis.keywords);
  pushKeywords(thesis.keywordsEn);

  return {
    id: thesis.id,
    title: thesis.title,
    detailUrl: `/theses/${thesis.id}`,
    author: thesis.authorName || thesis.submitter?.name || thesis.submitter?.username || 'Unknown Student',
    year: thesis.graduationYear || null,
    departmentName: thesis.department?.name || null,
    facultyName: thesis.department?.faculty?.name || null,
    viewCountLabel: formatNumber(thesis.viewCount),
    downloadCountLabel: formatNumber(thesis.downloadCount),
    snippet: truncateText(thesis.abstractId || thesis.abstractEn),
    keywords,
    publishedLabel: formatDate(thesis.publishedAt)
  };
};

export const index = async (req, res, next) => {
  console.log('🏠 Homepage accessed');
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  const locale = typeof req.getLocale === 'function' ? req.getLocale() : 'en';
  const methodCacheVersion = getMethodCacheVersion();
  const cacheKey = buildCacheKey('public', 'home', locale, `methods-v${methodCacheVersion}`);
  console.log('🔑 Cache key:', cacheKey);

  try {
    console.log('📊 Fetching data from database...');
    const cachedPayload = await getRemoteCache(cacheKey);
    if (cachedPayload) {
      if (res.locals.publicStats) {
        res.locals.publicStats.totalTheses = cachedPayload.stats?.totalTheses ?? 0;
      } else {
        res.locals.publicStats = { totalTheses: cachedPayload.stats?.totalTheses ?? 0 };
      }

      return layoutRenderer('public/index', cachedPayload);
    }

    const [
      totalThesesCount,
      statsAggregate,
      facultiesRaw,
      departmentGroups,
      recentThesesRaw,
      mostViewedRaw,
      methodGroups,
      yearGroups,
      researchMethods
    ] = await Promise.all([
      prisma.thesis.count({
        where: { status: 'APPROVED' }
      }),
      prisma.thesis.aggregate({
        where: {
          status: 'APPROVED'
        },
        _sum: {
          viewCount: true,
          downloadCount: true
        }
      }),
      prisma.faculty.findMany({
        orderBy: { name: 'asc' },
        include: {
          departments: {
            select: {
              id: true,
              name: true
            }
          }
        }
      }),
      prisma.thesis.groupBy({
        by: ['departmentId'],
        where: {
          status: 'APPROVED'
        },
        _count: { _all: true }
      }),
      prisma.thesis.findMany({
        where: { status: 'APPROVED' },
        include: {
          submitter: {
            select: {
              name: true,
              username: true
            }
          },
          department: {
            select: {
              name: true
            }
          },
          advisor1: {
            select: {
              name: true,
              displayName: true
            }
          },
          advisor2: {
            select: {
              name: true,
              displayName: true
            }
          },
          files: {
            select: {
              id: true,
              fileType: true,
              filePath: true,
              isExternal: true,
              accessLevel: true,
              embargoUntil: true,
              embargoReason: true,
              sequenceOrder: true
            },
            orderBy: { sequenceOrder: 'asc' }
          }
        },
        orderBy: { publishedAt: 'desc' },
        take: 6
      }),
      prisma.thesis.findMany({
        where: { status: 'APPROVED' },
        include: {
          submitter: {
            select: {
              name: true,
              username: true
            }
          },
          department: {
            select: {
              name: true
            }
          },
          advisor1: {
            select: {
              name: true,
              displayName: true
            }
          },
          advisor2: {
            select: {
              name: true,
              displayName: true
            }
          },
          files: {
            select: {
              id: true,
              fileType: true,
              filePath: true,
              isExternal: true,
              accessLevel: true,
              embargoUntil: true,
              embargoReason: true,
              sequenceOrder: true
            },
            orderBy: { sequenceOrder: 'asc' }
          }
        },
        orderBy: [
          { viewCount: 'desc' },
          { publishedAt: 'desc' }
        ],
        take: 6
      }),
      prisma.thesis.groupBy({
        by: ['researchMethodCode'],
        where: {
          status: 'APPROVED',
          researchMethodCode: { not: null }
        },
        _count: { _all: true }
      }),
      prisma.thesis.groupBy({
        by: ['graduationYear'],
        where: {
          status: 'APPROVED'
        },
        _count: { _all: true },
        orderBy: {
          graduationYear: 'desc'
        },
        take: 6
      }),
      prisma.researchMethod.findMany({
        where: {
          isActive: true
        },
        orderBy: [
          { sortOrder: 'asc' },
          { name: 'asc' }
        ],
        select: {
          code: true,
          name: true,
          nameEn: true,
          sortOrder: true,
          isActive: true
        }
      })
    ]);

    const departmentCountMap = mapDepartmentCounts(departmentGroups);
    const faculties = buildFacultyCards(facultiesRaw, departmentCountMap);
    setCachedValue(caches.faculties, faculties);
    const browseYears = buildYearTimeline(yearGroups);
    const recentTheses = recentThesesRaw.map(buildThesisCard);
    const mostViewedTheses = mostViewedRaw.map(buildThesisCard);
    const methodCounts = mapMethodCounts(methodGroups, researchMethods);
    setCachedValue(caches.methods, methodCounts);
    const methodHighlights = methodCounts.slice(0, 4);

    // Count total departments from all faculties
    const totalDepartments = facultiesRaw.reduce((sum, faculty) => {
      return sum + (faculty.departments ? faculty.departments.length : 0);
    }, 0);

    const stats = {
      totalTheses: totalThesesCount,
      totalThesesLabel: formatNumber(totalThesesCount),
      facultyCount: facultiesRaw.length,
      facultyCountLabel: formatNumber(facultiesRaw.length),
      departmentCount: totalDepartments,
      departmentCountLabel: formatNumber(totalDepartments)
    };

    const payload = {
      title: 'PUSAKA',
      stats,
      faculties,
      browseYears,
      methodHighlights,
      recentTheses,
      mostViewedTheses,
      offline: false,
      meta: {}
    };

    if (res.locals.publicStats) {
      res.locals.publicStats.totalTheses = stats.totalTheses;
    } else {
      res.locals.publicStats = { totalTheses: stats.totalTheses };
    }

    await setRemoteCache(cacheKey, payload, REMOTE_HOME_TTL);

    return layoutRenderer('public/index', payload);
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      const stats = {
        totalTheses: 0,
        totalThesesLabel: '0',
        facultyCount: 0,
        facultyCountLabel: '0',
        departmentCount: 0,
        departmentCountLabel: '0'
      };

      if (res.locals.publicStats) {
        res.locals.publicStats.totalTheses = stats.totalTheses;
      } else {
        res.locals.publicStats = { totalTheses: stats.totalTheses };
      }

      return layoutRenderer('public/index', {
        title: 'PUSAKA',
        stats,
        faculties: [],
        browseYears: [],
        methodHighlights: [],
        recentTheses: [],
        mostViewedTheses: [],
        offline: true
      });
    }

    return next(error);
  }
};

export const browseFaculties = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  const locale = typeof req.getLocale === 'function' ? req.getLocale() : 'en';
  const cacheKey = buildCacheKey('public', 'faculties', locale);

  try {
    const cachedPayload = await getRemoteCache(cacheKey);
    if (cachedPayload) {
      return layoutRenderer('public/browse-faculties', {
        offline: false,
        ...cachedPayload
      });
    }

    let faculties = getCachedValue(caches.faculties);

    if (!faculties) {
      const [facultiesRaw, departmentGroups] = await Promise.all([
        prisma.faculty.findMany({
          orderBy: { name: 'asc' },
          include: {
            departments: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }),
        prisma.thesis.groupBy({
          by: ['departmentId'],
          where: {
            status: 'APPROVED'
          },
          _count: { _all: true }
        })
      ]);

      const departmentCountMap = mapDepartmentCounts(departmentGroups);
      faculties = buildFacultyCards(facultiesRaw, departmentCountMap);
      setCachedValue(caches.faculties, faculties);
    }

    const payload = {
      title: 'Browse by Faculty',
      faculties,
      offline: false
    };

    await setRemoteCache(cacheKey, payload, REMOTE_COLLECTION_TTL);

    return layoutRenderer('public/browse-faculties', payload);
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return layoutRenderer('public/browse-faculties', {
        title: 'Browse by Faculty',
        faculties: [],
        offline: true
      });
    }

    return next(error);
  }
};

export const browseYears = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  const locale = typeof req.getLocale === 'function' ? req.getLocale() : 'en';
  const cacheKey = buildCacheKey('public', 'years', locale);

  try {
    const cachedPayload = await getRemoteCache(cacheKey);
    if (cachedPayload) {
      return layoutRenderer('public/browse-years', {
        offline: false,
        ...cachedPayload
      });
    }

    let years = getCachedValue(caches.years);

    if (!years) {
      const yearGroups = await prisma.thesis.groupBy({
        by: ['graduationYear'],
        where: {
          status: 'APPROVED',
          graduationYear: { not: null }
        },
        _count: { _all: true },
        orderBy: { graduationYear: 'desc' }
      });

      years = buildYearTimeline(yearGroups);
      setCachedValue(caches.years, years);
    }

    const payload = {
      title: 'Browse by Year',
      years,
      offline: false
    };

    await setRemoteCache(cacheKey, payload, REMOTE_COLLECTION_TTL);

    return layoutRenderer('public/browse-years', payload);
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return layoutRenderer('public/browse-years', {
        title: 'Browse by Year',
        years: [],
        offline: true
      });
    }

    return next(error);
  }
};

export const browseMethods = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  const locale = typeof req.getLocale === 'function' ? req.getLocale() : 'en';
  const methodCacheVersion = getMethodCacheVersion();
  const cacheKey = buildCacheKey('public', 'methods', locale, `methods-v${methodCacheVersion}`);

  try {
    const cachedPayload = await getRemoteCache(cacheKey);
    if (cachedPayload) {
      return layoutRenderer('public/browse-methods', cachedPayload);
    }

    let methods = getCachedValue(caches.methods);

    if (!methods) {
      const [methodGroups, researchMethods] = await Promise.all([
        prisma.thesis.groupBy({
          by: ['researchMethodCode'],
          where: {
            status: 'APPROVED',
            researchMethodCode: { not: null }
          },
          _count: { _all: true }
        }),
        prisma.researchMethod.findMany({
          where: {
            isActive: true
          },
          orderBy: [
            { sortOrder: 'asc' },
            { name: 'asc' }
          ],
          select: {
            code: true,
            name: true,
            nameEn: true,
            sortOrder: true,
            isActive: true
          }
        })
      ]);

      methods = mapMethodCounts(methodGroups, researchMethods);
      setCachedValue(caches.methods, methods);
    }

    const payload = {
      title: 'Browse by Research Method',
      methods,
      offline: false
    };

    await setRemoteCache(cacheKey, payload, REMOTE_COLLECTION_TTL);

    return layoutRenderer('public/browse-methods', payload);
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return layoutRenderer('public/browse-methods', {
        title: 'Browse by Research Method',
        methods: [],
        offline: true
      });
    }

    return next(error);
  }
};

export const facultyDetail = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  const facultyId = parseIdentifier(req.params.id);

  if (!facultyId) {
    return res.status(404).render('errors/404', {
      title: 'Faculty not found',
      message: 'The requested faculty could not be located.',
      statusCode: 404
    });
  }

  try {
    const locale = typeof req.getLocale === 'function' ? req.getLocale() : 'en';
    const cacheKey = buildCacheKey('public', 'faculty', facultyId, locale);
    const cachedPayload = await getRemoteCache(cacheKey);
    if (cachedPayload) {
      return layoutRenderer('public/faculty-detail', cachedPayload);
    }

    let facultyData = getCachedDetail(caches.facultyDetails, facultyId);

    if (!facultyData) {
      const faculty = await prisma.faculty.findUnique({
        where: { id: facultyId },
        include: {
          departments: {
            orderBy: { name: 'asc' },
            select: {
              id: true,
              name: true,
              nameEn: true
            }
          }
        }
      });

      if (!faculty) {
        return res.status(404).render('errors/404', {
          title: 'Faculty not found',
          message: 'The requested faculty could not be located.',
          statusCode: 404
        });
      }

      const departmentIds = faculty.departments.map((department) => department.id);
      const thesisGroups = departmentIds.length
        ? await prisma.thesis.groupBy({
            by: ['departmentId'],
            where: {
              status: 'APPROVED',
              departmentId: { in: departmentIds }
            },
            _count: { _all: true }
          })
        : [];

      const departmentCountMap = mapDepartmentCounts(thesisGroups);
      const departments = faculty.departments.map((department) =>
        buildDepartmentSummary(department, departmentCountMap.get(department.id) || 0)
      );
      const totalThesisCount = departments.reduce((total, department) => total + department.thesisCount, 0);

      facultyData = {
        faculty: {
          id: faculty.id,
          name: faculty.name,
          nameEn: faculty.nameEn || null,
          code: faculty.code || null,
          description: faculty.description || '',
          departmentCount: departments.length,
          thesisCount: totalThesisCount,
          thesisCountLabel: formatNumber(totalThesisCount)
        },
        departments
      };

      setCachedDetail(caches.facultyDetails, facultyId, facultyData);
    }

    const breadcrumbs = [
      { label: 'Home', href: '/' },
      { label: 'Browse', href: '/browse/faculties' },
      { label: facultyData.faculty.name, href: `/browse/faculties/${facultyId}` }
    ];

    const payload = {
      title: `${facultyData.faculty.name} Faculty`,
      faculty: facultyData.faculty,
      departments: facultyData.departments,
      breadcrumbs,
      offline: false
    };

    await setRemoteCache(cacheKey, payload, REMOTE_DETAIL_TTL);

    return layoutRenderer('public/faculty-detail', payload);
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return layoutRenderer('public/faculty-detail', {
        title: 'Faculty detail',
        breadcrumbs: [
          { label: 'Home', href: '/' },
          { label: 'Browse', href: '/browse/faculties' }
        ],
        faculty: null,
        departments: [],
        offline: true
      });
    }

    return next(error);
  }
};

export const departmentDetail = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  const departmentId = parseIdentifier(req.params.id);

  if (!departmentId) {
    return res.status(404).render('errors/404', {
      title: 'Department not found',
      message: 'The requested department could not be located.',
      statusCode: 404
    });
  }

  const initialPage = parsePositiveInt(req.query.page, 1);
  const selectedYear = parseYearFilter(req.query.year);
  const sort = normalizeSort(req.query.sort);
  const PAGE_SIZE = 12;
  const locale = typeof req.getLocale === 'function' ? req.getLocale() : 'en';
  const cacheKey = buildCacheKey('public', 'department', departmentId, locale, selectedYear ?? 'all', sort, initialPage);

  const buildOrderBy = () => {
    if (sort === 'title_asc') {
      return [{ title: 'asc' }];
    }

    if (sort === 'views_desc') {
      return [
        { viewCount: 'desc' },
        { publishedAt: 'desc' }
      ];
    }

    if (sort === 'year_asc') {
      return [
        { graduationYear: 'asc' },
        { title: 'asc' }
      ];
    }

    return [
      { graduationYear: 'desc' },
      { publishedAt: 'desc' }
    ];
  };

  try {
    const department = await prisma.department.findUnique({
      where: { id: departmentId },
      include: {
        faculty: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });

    if (!department) {
      return res.status(404).render('errors/404', {
        title: 'Department not found',
        message: 'The requested department could not be located.',
        statusCode: 404
      });
    }

    const whereClause = {
      status: 'APPROVED',
      departmentId
    };

    if (selectedYear !== null) {
      whereClause.graduationYear = selectedYear;
    }

    const totalCount = await prisma.thesis.count({ where: whereClause });
    const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
    const page = Math.min(initialPage, totalPages) || 1;
    const skip = (page - 1) * PAGE_SIZE;

    const [thesesRaw, yearGroups] = await Promise.all([
      prisma.thesis.findMany({
        where: whereClause,
        include: {
          submitter: {
            select: {
              name: true,
              username: true
            }
          },
          department: {
            select: {
              name: true,
              faculty: {
                select: {
                  name: true
                }
              }
            }
          }
        },
        orderBy: buildOrderBy(),
        skip,
        take: PAGE_SIZE
      }),
      prisma.thesis.groupBy({
        by: ['graduationYear'],
        where: {
          status: 'APPROVED',
          departmentId,
          graduationYear: { not: null }
        },
        _count: { _all: true },
        orderBy: {
          graduationYear: 'desc'
        }
      })
    ]);

    const theses = thesesRaw.map(buildDepartmentResult);
    const years = yearGroups
      .filter((group) => typeof group.graduationYear === 'number')
      .map((group) => group.graduationYear);

    const from = totalCount === 0 ? 0 : skip + 1;
    const to = totalCount === 0 ? 0 : Math.min(skip + PAGE_SIZE, totalCount);

    const breadcrumbs = [
      { label: 'Home', href: '/' },
      { label: 'Browse', href: '/browse/faculties' },
      {
        label: department.faculty?.name || 'Faculty',
        href: department.faculty ? `/browse/faculties/${department.faculty.id}` : '/browse/faculties'
      },
      { label: department.name, href: `/browse/departments/${departmentId}` }
    ];

    const sortOptions = [
      { value: 'year_desc', label: 'Year (Newest)' },
      { value: 'year_asc', label: 'Year (Oldest)' },
      { value: 'title_asc', label: 'Title A-Z' },
      { value: 'views_desc', label: 'Most Viewed' }
    ];

    const paginationQuery = {};
    if (selectedYear !== null) {
      paginationQuery.year = selectedYear;
    }
    if (sort && sort !== 'year_desc') {
      paginationQuery.sort = sort;
    }

    const payload = {
      title: `${department.name} Theses`,
      department: {
        id: department.id,
        name: department.name,
        nameEn: department.nameEn || null,
        code: department.code || null,
        description: department.description || '',
        faculty: department.faculty ? { id: department.faculty.id, name: department.faculty.name } : null
      },
      theses,
      breadcrumbs,
      sort,
      sortOptions,
      years,
      selectedYear,
      page,
      totalPages,
      totalCount,
      from,
      to,
      baseUrl: `/browse/departments/${departmentId}`,
      paginationQuery,
      offline: false
    };

    await setRemoteCache(cacheKey, payload, REMOTE_YEAR_DETAIL_TTL);

    return layoutRenderer('public/department-detail', payload);
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return layoutRenderer('public/department-detail', {
        title: 'Department detail',
        department: null,
        theses: [],
        breadcrumbs: [
          { label: 'Home', href: '/' },
          { label: 'Browse', href: '/browse/faculties' }
        ],
        sort,
        sortOptions: [
          { value: 'year_desc', label: 'Year (Newest)' },
          { value: 'year_asc', label: 'Year (Oldest)' },
          { value: 'title_asc', label: 'Title A-Z' },
          { value: 'views_desc', label: 'Most Viewed' }
        ],
        years: [],
        selectedYear,
        page: 1,
        totalPages: 1,
        totalCount: 0,
        from: 0,
        to: 0,
        baseUrl: `/browse/departments/${departmentId}`,
        paginationQuery,
        offline: true
      });
    }

    return next(error);
  }
};

export const yearDetail = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  const targetYear = parseYearFilter(req.params.year);

  if (targetYear === null) {
    return res.status(404).render('errors/404', {
      title: 'Year not found',
      message: 'The requested year does not exist in the repository.',
      statusCode: 404
    });
  }

  const selectedFaculty = parseIdentifier(req.query.faculty);
  const selectedDepartment = parseIdentifier(req.query.department);
  const page = parsePositiveInt(req.query.page, 1);
  const sort = normalizeYearSort(req.query.sort);
  const locale = typeof req.getLocale === 'function' ? req.getLocale() : 'en';
  const cacheKey = buildCacheKey(
    'public',
    'year-detail',
    targetYear,
    locale,
    selectedFaculty ?? 'all',
    selectedDepartment ?? 'all',
    sort || 'published_desc',
    page
  );

  const baseWhere = {
    status: 'APPROVED',
    graduationYear: targetYear
  };

  const filteredWhere = {
    ...baseWhere
  };

  if (selectedDepartment) {
    filteredWhere.departmentId = selectedDepartment;
  }

  if (selectedFaculty) {
    filteredWhere.department = { ...(filteredWhere.department || {}), facultyId: selectedFaculty };
  }

  try {
    const cachedPayload = await getRemoteCache(cacheKey);
    if (cachedPayload) {
      return layoutRenderer('public/year-detail', cachedPayload);
    }

    let browseYears = getCachedValue(caches.years);

    if (!browseYears) {
      const yearGroups = await prisma.thesis.groupBy({
        by: ['graduationYear'],
        where: {
          status: 'APPROVED',
          graduationYear: { not: null }
        },
        _count: { _all: true },
        orderBy: { graduationYear: 'desc' }
      });

      browseYears = buildYearTimeline(yearGroups);
      setCachedValue(caches.years, browseYears);
    }

    const overviewKey = `overview:${targetYear}`;
    let overview = getCachedDetail(caches.yearDetails, overviewKey) || null;

    if (!overview) {
      const [departmentGroupsAll, totalYearCount] = await Promise.all([
        prisma.thesis.groupBy({
          by: ['departmentId'],
          where: {
            ...baseWhere
          },
          _count: { _all: true }
        }),
        prisma.thesis.count({ where: baseWhere })
      ]);

      const departmentIdsAll = departmentGroupsAll
        .map((group) => group.departmentId)
        .filter((id) => typeof id === 'string' && id.trim().length > 0);

      const departmentsAll = departmentIdsAll.length
        ? await prisma.department.findMany({
            where: { id: { in: departmentIdsAll } },
            include: {
              faculty: {
                select: {
                  id: true,
                  name: true
                }
              }
            }
          })
        : [];

      overview = {
        departmentGroups: departmentGroupsAll,
        departments: departmentsAll,
        totalYearCount
      };

      setCachedDetail(caches.yearDetails, overviewKey, overview);
    }

    const departmentCountMap = mapDepartmentCounts(overview.departmentGroups);
    const departmentSummaries = overview.departments
      .map((department) => ({
        id: department.id,
        name: department.name,
        facultyId: department.faculty?.id || null,
        facultyName: department.faculty?.name || null,
        thesisCount: departmentCountMap.get(department.id) || 0,
        thesisCountLabel: formatNumber(departmentCountMap.get(department.id) || 0)
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const facultyBreakdown = buildFacultyBreakdown(overview.departments, departmentCountMap);

    const totalCount = await prisma.thesis.count({ where: filteredWhere });
    const totalPages = Math.max(1, Math.ceil(totalCount / YEAR_PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const skip = (currentPage - 1) * YEAR_PAGE_SIZE;

    const thesesRaw = await prisma.thesis.findMany({
      where: filteredWhere,
      include: {
        submitter: {
          select: {
            name: true,
            username: true
          }
        },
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
        }
      },
      orderBy: buildYearOrderBy(sort),
      skip,
      take: YEAR_PAGE_SIZE
    });

    const theses = thesesRaw.map(buildDepartmentResult);
    const from = totalCount === 0 ? 0 : skip + 1;
    const to = totalCount === 0 ? 0 : Math.min(skip + YEAR_PAGE_SIZE, totalCount);

    const breadcrumbs = [
      { label: 'Home', href: '/' },
      { label: 'Browse', href: '/browse/years' },
      { label: `Year ${targetYear}`, href: `/browse/years/${targetYear}` }
    ];

    const sortOptions = [
      { value: 'published_desc', label: 'Published (Newest)' },
      { value: 'title_asc', label: 'Title A-Z' },
      { value: 'views_desc', label: 'Most Viewed' },
      { value: 'author_asc', label: 'Author A-Z' }
    ];

    const paginationQuery = {};
    if (selectedFaculty) {
      paginationQuery.faculty = selectedFaculty;
    }
    if (selectedDepartment) {
      paginationQuery.department = selectedDepartment;
    }
    if (sort && sort !== 'published_desc') {
      paginationQuery.sort = sort;
    }

    const payload = {
      title: `Theses from ${targetYear}`,
      year: targetYear,
      stats: {
        totalTheses: overview.totalYearCount,
        totalThesesLabel: formatNumber(overview.totalYearCount),
        facultyBreakdown
      },
      breadcrumbs,
      years: browseYears,
      theses,
      selectedFaculty,
      selectedDepartment,
      faculties: facultyBreakdown,
      departments: departmentSummaries,
      sort,
      sortOptions,
      page: currentPage,
      totalPages,
      totalCount,
      from,
      to,
      baseUrl: `/browse/years/${targetYear}`,
      paginationQuery,
      offline: false
    };

    await setRemoteCache(cacheKey, payload, REMOTE_YEAR_DETAIL_TTL);

    return layoutRenderer('public/year-detail', payload);
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      return layoutRenderer('public/year-detail', {
        title: `Theses from ${targetYear}`,
        year: targetYear,
        stats: {
          totalTheses: 0,
          totalThesesLabel: '0',
          facultyBreakdown: []
        },
        breadcrumbs: [
          { label: 'Home', href: '/' },
          { label: 'Browse', href: '/browse/years' }
        ],
        years: [],
        theses: [],
        faculties: [],
        departments: [],
        sort: normalizeYearSort(sort),
        sortOptions: [
          { value: 'published_desc', label: 'Published (Newest)' },
          { value: 'title_asc', label: 'Title A-Z' },
          { value: 'views_desc', label: 'Most Viewed' },
          { value: 'author_asc', label: 'Author A-Z' }
        ],
        page: 1,
        totalPages: 1,
        totalCount: 0,
        from: 0,
        to: 0,
        baseUrl: `/browse/years/${targetYear}`,
        paginationQuery: {},
        offline: true
      });
    }

    return next(error);
  }
};

export default {
  browseIndex,
  browseRecent,
  browsePopular,
  index,
  browseFaculties,
  browseMethods,
  browseYears,
  contactPage,
  aboutPage,
  facultyDetail,
  departmentDetail,
  yearDetail
};
