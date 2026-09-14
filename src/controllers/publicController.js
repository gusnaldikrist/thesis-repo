import prisma from '../config/database.js';
import { buildCacheKey, getCache as getRemoteCache, setCache as setRemoteCache } from '../services/cacheService.js';
import { RESEARCH_METHODS, RESEARCH_METHOD_LABELS } from '../constants/researchMethods.js';
import { getContactSettings, getAboutSettings } from '../services/systemSettingsService.js';
import { escapeXml, getBaseUrl } from '../utils/seo.js';
import { createSlug } from './publicThesisController.js';
import { getMethodCacheVersion } from '../services/methodCacheVersion.js';
import { getPopularKeywords } from '../services/publicStatsService.js';

const REMOTE_HOME_TTL = 5 * 60;
const REMOTE_COLLECTION_TTL = 60 * 60;
const REMOTE_DETAIL_TTL = 10 * 60;
const REMOTE_YEAR_DETAIL_TTL = 5 * 60;

export const invalidateMethodBrowseCache = () => {
  // Method cache version bumping in methodCacheVersion.js handles invalidation
};

export const browseIndex = (req, res) => res.redirect('/browse/faculties');

export const browseRecent = (req, res) => res.redirect('/search?sort=newest');

export const browsePopular = (req, res) => res.redirect('/search?sort=views');

export const contactPage = async (req, res, next) => {
  try {
    const contact = await getContactSettings();

    return res.renderWithLayout('public/contact', {
      title: 'Contact',
      contact,
      offline: false
    });
  } catch (error) {
    return next(error);
  }
};

export const aboutPage = async (req, res, next) => {
  try {
    const about = await getAboutSettings();

    return res.renderWithLayout('public/about', {
      title: 'About',
      about,
      offline: false
    });
  } catch (error) {
    return next(error);
  }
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
      href: `/browse/faculties?faculty=${encodeURIComponent(faculty.id)}`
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

  if (Array.isArray(value) && value.length > 0) {
    return parseIdentifier(value[0]);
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

      return res.renderWithLayout('public/index', cachedPayload);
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
      researchMethods,
      popularKeywords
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
      }),
      getPopularKeywords({ limit: 4 })
    ]);

    const departmentCountMap = mapDepartmentCounts(departmentGroups);
    const faculties = buildFacultyCards(facultiesRaw, departmentCountMap);
    const browseYears = buildYearTimeline(yearGroups);
    const recentTheses = recentThesesRaw.map(buildThesisCard);
    const mostViewedTheses = mostViewedRaw.map(buildThesisCard);
    const methodCounts = mapMethodCounts(methodGroups, researchMethods);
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
      title: 'SUAKA',
      stats,
      faculties,
      browseYears,
      methodHighlights,
      recentTheses,
      mostViewedTheses,
      popularKeywords,
      offline: false,
      meta: {}
    };

    if (res.locals.publicStats) {
      res.locals.publicStats.totalTheses = stats.totalTheses;
    } else {
      res.locals.publicStats = { totalTheses: stats.totalTheses };
    }

    await setRemoteCache(cacheKey, payload, REMOTE_HOME_TTL);

    return res.renderWithLayout('public/index', payload);
  } catch (error) {
    return next(error);
  }
};

export const browseFaculties = async (req, res, next) => {
  const locale = typeof req.getLocale === 'function' ? req.getLocale() : 'en';
  const cacheKey = buildCacheKey('public', 'browse_faculties_dossier', locale);

  try {
    let faculties = null;
    const cachedPayload = await getRemoteCache(cacheKey);
    if (cachedPayload && Array.isArray(cachedPayload.faculties)) {
      faculties = cachedPayload.faculties;
    } else {
      const now = new Date();
      const [facultiesRaw, departmentGroups, openAccessGroups] = await Promise.all([
        prisma.faculty.findMany({
          orderBy: { name: 'asc' },
          include: {
            departments: {
              orderBy: { name: 'asc' },
              select: {
                id: true,
                name: true,
                nameEn: true,
                code: true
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
        prisma.thesis.groupBy({
          by: ['departmentId'],
          where: {
            status: 'APPROVED',
            files: {
              some: {
                accessLevel: 'PUBLIC',
                OR: [
                  { embargoUntil: null },
                  { embargoUntil: { lte: now } }
                ]
              }
            }
          },
          _count: { _all: true }
        })
      ]);

      const departmentCountMap = mapDepartmentCounts(departmentGroups);
      const openAccessCountMap = mapDepartmentCounts(openAccessGroups);

      const popularKeywordsMap = new Map();
      await Promise.all(
        facultiesRaw.map(async (faculty) => {
          try {
            const keywords = await getPopularKeywords({ facultyId: faculty.id, limit: 4 });
            popularKeywordsMap.set(faculty.id, keywords);
          } catch (err) {
            popularKeywordsMap.set(faculty.id, []);
          }
        })
      );

      faculties = facultiesRaw.map((faculty) => {
        const departments = (faculty.departments || []).map((dept) => {
          const thesisCount = departmentCountMap.get(dept.id) || 0;
          const openAccessCount = openAccessCountMap.get(dept.id) || 0;
          return {
            id: dept.id,
            name: dept.name,
            nameEn: dept.nameEn || null,
            code: dept.code || null,
            thesisCount,
            thesisCountLabel: formatNumber(thesisCount),
            openAccessCount,
            openAccessCountLabel: formatNumber(openAccessCount),
            searchUrl: `/search?department=${encodeURIComponent(dept.id)}`
          };
        });

        const thesisCount = departments.reduce((sum, d) => sum + d.thesisCount, 0);
        const openAccessCount = departments.reduce((sum, d) => sum + d.openAccessCount, 0);
        const popularKeywords = popularKeywordsMap.get(faculty.id) || [];

        return {
          id: faculty.id,
          name: faculty.name,
          nameEn: faculty.nameEn || null,
          code: faculty.code || null,
          description: faculty.description || '',
          departmentCount: departments.length,
          thesisCount,
          thesisCountLabel: formatNumber(thesisCount),
          openAccessCount,
          openAccessCountLabel: formatNumber(openAccessCount),
          departments,
          popularKeywords,
          href: `/browse/faculties?faculty=${encodeURIComponent(faculty.id)}`
        };
      });

      await setRemoteCache(cacheKey, { faculties }, REMOTE_COLLECTION_TTL);
    }

    const requestedFaculty = parseIdentifier(req.query?.faculty);
    let defaultActiveFacultyId = '';
    if (requestedFaculty) {
      const matched = faculties.find(
        (f) =>
          f.id === requestedFaculty ||
          (f.id && f.id.toLowerCase() === requestedFaculty.toLowerCase()) ||
          (f.code && f.code.toLowerCase() === requestedFaculty.toLowerCase())
      );
      if (matched) {
        defaultActiveFacultyId = matched.id;
      }
    }
    if (!defaultActiveFacultyId && faculties.length > 0) {
      defaultActiveFacultyId = faculties[0].id;
    }

    const payload = {
      title: 'Browse by Faculty',
      faculties,
      activeFacultyId: defaultActiveFacultyId,
      offline: false
    };

    return res.renderWithLayout('public/browse-faculties', payload);
  } catch (error) {
    return next(error);
  }
};

export const browseYears = async (req, res, next) => {
  const locale = typeof req.getLocale === 'function' ? req.getLocale() : 'en';
  const cacheKey = buildCacheKey('public', 'years', locale);

  try {
    const cachedPayload = await getRemoteCache(cacheKey);
    if (cachedPayload) {
      return res.renderWithLayout('public/browse-years', {
        offline: false,
        ...cachedPayload
      });
    }

    const yearGroups = await prisma.thesis.groupBy({
      by: ['graduationYear'],
      where: {
        status: 'APPROVED',
        graduationYear: { not: null }
      },
      _count: { _all: true },
      orderBy: { graduationYear: 'desc' }
    });

    const years = buildYearTimeline(yearGroups);

    const payload = {
      title: 'Browse by Year',
      years,
      offline: false
    };

    await setRemoteCache(cacheKey, payload, REMOTE_COLLECTION_TTL);

    return res.renderWithLayout('public/browse-years', payload);
  } catch (error) {
    return next(error);
  }
};

export const browseMethods = async (req, res, next) => {
  const locale = typeof req.getLocale === 'function' ? req.getLocale() : 'en';
  const methodCacheVersion = getMethodCacheVersion();
  const cacheKey = buildCacheKey('public', 'methods', locale, `methods-v${methodCacheVersion}`);

  try {
    const cachedPayload = await getRemoteCache(cacheKey);
    if (cachedPayload) {
      return res.renderWithLayout('public/browse-methods', cachedPayload);
    }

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

    const methods = mapMethodCounts(methodGroups, researchMethods);

    const payload = {
      title: 'Browse by Research Method',
      methods,
      offline: false
    };

    await setRemoteCache(cacheKey, payload, REMOTE_COLLECTION_TTL);

    return res.renderWithLayout('public/browse-methods', payload);
  } catch (error) {
    return next(error);
  }
};

export const facultyDetail = (req, res) => {
  const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
  if (!id) {
    return res.redirect(301, '/browse/faculties');
  }
  return res.redirect(301, `/browse/faculties?faculty=${encodeURIComponent(id)}`);
};

export const departmentDetail = (req, res) => {
  const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
  if (!id) {
    return res.redirect(301, '/search');
  }
  return res.redirect(301, `/search?department=${encodeURIComponent(id)}`);
};

export const yearDetail = async (req, res, next) => {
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
      return res.renderWithLayout('public/year-detail', cachedPayload);
    }

    const [yearGroups, departmentGroupsAll, totalYearCount] = await Promise.all([
      prisma.thesis.groupBy({
        by: ['graduationYear'],
        where: {
          status: 'APPROVED',
          graduationYear: { not: null }
        },
        _count: { _all: true },
        orderBy: { graduationYear: 'desc' }
      }),
      prisma.thesis.groupBy({
        by: ['departmentId'],
        where: baseWhere,
        _count: { _all: true }
      }),
      prisma.thesis.count({ where: baseWhere })
    ]);

    const browseYears = buildYearTimeline(yearGroups);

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

    const overview = {
      departmentGroups: departmentGroupsAll,
      departments: departmentsAll,
      totalYearCount
    };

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

    return res.renderWithLayout('public/year-detail', payload);
  } catch (error) {
    return next(error);
  }
};

// ponytail: single sitemap response — split into indexes only if APPROVED count approaches 45k URLs
export const sitemap = async (req, res, next) => {
  try {
    const theses = await prisma.thesis.findMany({
      where: { status: 'APPROVED' },
      select: { id: true, title: true, updatedAt: true }
    });
    const base = getBaseUrl(req);
    const urls = theses
      .map((t) => {
        const slug = createSlug(t.title) || t.id;
        const lastmod = t.updatedAt ? `<lastmod>${t.updatedAt.toISOString().slice(0, 10)}</lastmod>` : '';
        return `  <url><loc>${escapeXml(`${base}/thesis/${t.id}/${slug}`)}</loc>${lastmod}</url>`;
      })
      .join('\n');
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
  } catch (error) {
    return next(error);
  }
};

// ponytail: dynamic so the Sitemap line carries the real absolute host
export const robotsTxt = (req, res) => {
  const base = getBaseUrl(req);
  res.type('text/plain').send(
    [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /login',
      'Disallow: /thesis/*/files/',
      'Disallow: /setup',
      '',
      `Sitemap: ${base}/sitemap.xml`,
      ''
    ].join('\n')
  );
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
  yearDetail,
  sitemap,
  robotsTxt
};
