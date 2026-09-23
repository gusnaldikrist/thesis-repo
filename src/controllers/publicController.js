import prisma from '../config/database.js';
import { buildCacheKey, getCache as getRemoteCache, setCache as setRemoteCache } from '../services/cacheService.js';
import { RESEARCH_METHODS, RESEARCH_METHOD_LABELS } from '../constants/researchMethods.js';
import { getContactSettings, getAboutSettings } from '../services/systemSettingsService.js';
import { escapeXml, getBaseUrl } from '../utils/seo.js';
import { createSlug } from './publicThesisController.js';
import { getMethodCacheVersion } from '../services/methodCacheVersion.js';
import { getPopularKeywords } from '../services/publicStatsService.js';
import { getLoginPath } from '../config/authPath.js';

const REMOTE_HOME_TTL = 5 * 60;
const REMOTE_COLLECTION_TTL = 60 * 60;
const REMOTE_DETAIL_TTL = 10 * 60;

export const invalidateMethodBrowseCache = () => {
  // Method cache version bumping in methodCacheVersion.js handles invalidation
};

export const browseIndex = (req, res, next) => browseFaculties(req, res, next);

export const browseRecent = (req, res) => res.redirect('/search?sort=newest');

export const browsePopular = (req, res) => res.redirect('/search?sort=views');

export const contactPage = async (req, res, next) => {
  try {
    const contact = await getContactSettings();

    const isIndonesian = typeof req.getLocale === 'function' ? req.getLocale() === 'id' : true;
    const pageTitle = typeof req.t === 'function'
      ? req.t('contact.title', isIndonesian ? 'Hubungi Kami' : 'Contact Us')
      : (isIndonesian ? 'Hubungi Kami' : 'Contact Us');

    return res.renderWithLayout('public/contact', {
      title: pageTitle,
      contact: contact || {},
      offline: false
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Render the public About page.
 * Retrieves dynamic institution repository profile settings (heading, content, services).
 */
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
  if (value === undefined || value === null) return null;
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  const parsed = Number.parseInt(String(raw).trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

const normalizeSort = (value) => {
  const allowed = new Set(['year_desc', 'year_asc', 'title_asc', 'views_desc']);
  if (!value || !allowed.has(value)) {
    return 'year_desc';
  }
  return value;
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
  const cacheKey = buildCacheKey('public', 'years-dossier', locale);

  try {
    let cached = await getRemoteCache(cacheKey);
    let years = cached?.years;
    let maxYearCount = cached?.maxYearCount;

    if (!years) {
      const [yearGroups, yearDeptGroups, departments] = await Promise.all([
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
          by: ['graduationYear', 'departmentId'],
          where: {
            status: 'APPROVED',
            graduationYear: { not: null }
          },
          _count: { _all: true }
        }),
        prisma.department.findMany({
          select: {
            id: true,
            name: true,
            code: true,
            faculty: {
              select: { id: true, name: true }
            }
          }
        })
      ]);

      const departmentMap = new Map();
      departments.forEach((dept) => {
        departmentMap.set(dept.id, dept);
      });

      const yearDeptCountMap = new Map();
      yearDeptGroups.forEach((group) => {
        const y = group.graduationYear;
        if (typeof y !== 'number') return;
        if (!yearDeptCountMap.has(y)) {
          yearDeptCountMap.set(y, new Map());
        }
        yearDeptCountMap.get(y).set(group.departmentId, safeNumber(group?._count?._all));
      });

      const validYearGroups = yearGroups.filter((g) => typeof g.graduationYear === 'number');
      maxYearCount = Math.max(1, ...validYearGroups.map((g) => safeNumber(g?._count?._all)));

      const popularKeywordsMap = new Map();
      await Promise.all(
        validYearGroups.map(async (group) => {
          const y = group.graduationYear;
          try {
            const keywords = await getPopularKeywords({ yearFrom: y, yearTo: y, limit: 4 });
            popularKeywordsMap.set(y, keywords);
          } catch {
            popularKeywordsMap.set(y, []);
          }
        })
      );

      years = validYearGroups.map((group) => {
        const y = group.graduationYear;
        const count = safeNumber(group?._count?._all);
        const volumePercentage = Math.min(100, Math.max(0, Math.round((count / maxYearCount) * 100)));
        const deptCounts = yearDeptCountMap.get(y) || new Map();

        const departmentsList = Array.from(deptCounts.entries())
          .map(([deptId, deptCount]) => {
            const dept = departmentMap.get(deptId);
            return {
              id: deptId,
              name: dept?.name || 'Unknown Department',
              code: dept?.code || null,
              facultyName: dept?.faculty?.name || null,
              thesisCount: deptCount,
              thesisCountLabel: formatNumber(deptCount),
              searchUrl: `/search?year=${y}&department=${encodeURIComponent(deptId)}`
            };
          })
          .sort((a, b) => b.thesisCount - a.thesisCount);

        return {
          year: y,
          thesisCount: count,
          thesisCountLabel: formatNumber(count),
          volumePercentage,
          departments: departmentsList,
          popularKeywords: popularKeywordsMap.get(y) || [],
          searchUrl: `/search?year=${y}`
        };
      });

      await setRemoteCache(cacheKey, { years, maxYearCount }, REMOTE_COLLECTION_TTL);
    }

    const requestedYear = parseYearFilter(req.query?.year);
    let activeYear = null;
    if (requestedYear && years.some((entry) => entry.year === requestedYear)) {
      activeYear = requestedYear;
    } else if (years.length > 0) {
      activeYear = years[0].year;
    }

    const payload = {
      title: 'Browse by Year',
      years,
      activeYear,
      maxYearCount: maxYearCount || 1,
      offline: false
    };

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
    let cached = await getRemoteCache(cacheKey);
    let methods = cached?.methods;

    if (!methods || !Array.isArray(methods) || (methods.length > 0 && !Array.isArray(methods[0].departments))) {
      const [methodGroups, methodDeptGroups, researchMethods, departments] = await Promise.all([
        prisma.thesis.groupBy({
          by: ['researchMethodCode'],
          where: {
            status: 'APPROVED',
            researchMethodCode: { not: null }
          },
          _count: { _all: true }
        }),
        prisma.thesis.groupBy({
          by: ['researchMethodCode', 'departmentId'],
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
        }),
        prisma.department.findMany({
          select: {
            id: true,
            name: true,
            code: true,
            faculty: {
              select: { id: true, name: true }
            }
          }
        })
      ]);

      const departmentMap = new Map();
      departments.forEach((dept) => {
        departmentMap.set(dept.id, dept);
      });

      const methodDeptCountMap = new Map();
      methodDeptGroups.forEach((group) => {
        const m = group.researchMethodCode;
        if (!m) return;
        if (!methodDeptCountMap.has(m)) {
          methodDeptCountMap.set(m, new Map());
        }
        methodDeptCountMap.get(m).set(group.departmentId, safeNumber(group?._count?._all));
      });

      const baseMethods = mapMethodCounts(methodGroups, researchMethods);

      const popularKeywordsMap = new Map();
      await Promise.all(
        baseMethods.map(async (method) => {
          try {
            const keywords = await getPopularKeywords({ researchMethodCode: method.value, limit: 4 });
            popularKeywordsMap.set(method.value, keywords);
          } catch {
            popularKeywordsMap.set(method.value, []);
          }
        })
      );

      methods = baseMethods.map((method) => {
        const deptCounts = methodDeptCountMap.get(method.value) || new Map();

        const departmentsList = Array.from(deptCounts.entries())
          .map(([deptId, deptCount]) => {
            const dept = departmentMap.get(deptId);
            return {
              id: deptId,
              name: dept?.name || 'Unknown Department',
              code: dept?.code || null,
              facultyName: dept?.faculty?.name || null,
              thesisCount: deptCount,
              thesisCountLabel: formatNumber(deptCount),
              searchUrl: `/search?method=${encodeURIComponent(method.value)}&department=${encodeURIComponent(deptId)}`
            };
          })
          .sort((a, b) => b.thesisCount - a.thesisCount);

        return {
          ...method,
          thesisCount: method.count,
          thesisCountLabel: formatNumber(method.count),
          departments: departmentsList,
          popularKeywords: popularKeywordsMap.get(method.value) || [],
          searchUrl: `/search?method=${encodeURIComponent(method.value)}`
        };
      });

      await setRemoteCache(cacheKey, { methods }, REMOTE_COLLECTION_TTL);
    }

    const requestedMethod = typeof req.query?.method === 'string' ? req.query.method.trim() : '';
    let activeMethod = '';
    if (requestedMethod) {
      const normalize = (str) => String(str || '').toUpperCase().replace(/[-_\s]+/g, '_');
      const cleanRequested = requestedMethod.toLowerCase();
      const matched = methods.find(
        (m) =>
          (m.value && m.value.toUpperCase() === requestedMethod.toUpperCase()) ||
          normalize(m.value) === normalize(requestedMethod) ||
          (m.label && m.label.toLowerCase() === cleanRequested) ||
          (m.nameEn && m.nameEn.toLowerCase() === cleanRequested)
      );
      if (matched) {
        activeMethod = matched.value;
      }
    }
    if (!activeMethod && methods.length > 0) {
      activeMethod = methods[0].value;
    }

    const payload = {
      title: 'Browse by Research Method',
      methods,
      activeMethod,
      offline: false
    };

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

export const yearDetail = (req, res) => {
  const targetYear = parseYearFilter(req.params.year);
  if (targetYear === null) {
    return res.redirect(301, '/browse/years');
  }
  return res.redirect(301, `/browse/years?year=${encodeURIComponent(targetYear)}`);
};

export const methodDetail = (req, res) => {
  const method = typeof req.params.method === 'string' ? req.params.method.trim() : '';
  if (!method) {
    return res.redirect(301, '/browse/methods');
  }
  return res.redirect(301, `/browse/methods?method=${encodeURIComponent(method)}`);
};

// ponytail: single sitemap response — split into indexes only if APPROVED count approaches 45k URLs
export const sitemap = async (req, res, next) => {
  try {
    const theses = await prisma.thesis.findMany({
       where: { status: 'APPROVED' },
       select: { id: true, title: true, updatedAt: true }
     });
     const base = getBaseUrl(req);

     const staticEntries = [
       { loc: `${base}/`, changefreq: 'daily', priority: '1.0' },
       { loc: `${base}/browse`, changefreq: 'daily', priority: '0.8' },
       { loc: `${base}/browse/faculties`, changefreq: 'daily', priority: '0.8' },
       { loc: `${base}/browse/methods`, changefreq: 'weekly', priority: '0.8' },
       { loc: `${base}/browse/years`, changefreq: 'weekly', priority: '0.8' },
       { loc: `${base}/services`, changefreq: 'monthly', priority: '0.7' },
       { loc: `${base}/about`, changefreq: 'monthly', priority: '0.5' },
       { loc: `${base}/faq`, changefreq: 'monthly', priority: '0.5' },
       { loc: `${base}/contact`, changefreq: 'monthly', priority: '0.5' }
     ];

     const staticUrls = staticEntries.map(
       (entry) =>
         `  <url><loc>${escapeXml(entry.loc)}</loc><changefreq>${entry.changefreq}</changefreq><priority>${entry.priority}</priority></url>`
     );

     const thesisUrls = theses.map((t) => {
       const slug = createSlug(t.title) || t.id;
       const lastmod = t.updatedAt ? `<lastmod>${new Date(t.updatedAt).toISOString().slice(0, 10)}</lastmod>` : '';
       return `  <url><loc>${escapeXml(`${base}/thesis/${t.id}/${slug}`)}</loc>${lastmod}<changefreq>monthly</changefreq><priority>0.6</priority></url>`;
     });

     const urls = [...staticUrls, ...thesisUrls].join('\n');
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
      `Disallow: ${getLoginPath()}`,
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
  methodDetail,
  sitemap,
  robotsTxt
};
