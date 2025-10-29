import prisma from '../config/database.js';

const isPrismaUnavailable = (error) =>
  typeof error?.message === 'string' && error.message.includes('@prisma/client is not installed');

const CACHE_TTL_MS = 5 * 60 * 1000;

const caches = {
  faculties: { data: null, expiresAt: 0 },
  facultyDetails: new Map()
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

const getCachedDetail = (key) => {
  if (!caches.facultyDetails.has(key)) return null;
  const entry = caches.facultyDetails.get(key);
  if (entry.expiresAt > Date.now()) {
    return entry.data;
  }
  caches.facultyDetails.delete(key);
  return null;
};

const setCachedDetail = (key, data) => {
  caches.facultyDetails.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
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
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      year: 'numeric'
    }).format(new Date(value));
  } catch (error) {
    return null;
  }
};

const toPublicPath = (filePath) => {
  if (!filePath) {
    return '';
  }

  if (filePath.startsWith('public')) {
    return `/${filePath.replace(/^public\/?/, '')}`;
  }

  return filePath.startsWith('/') ? filePath : `/${filePath}`;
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

const buildThesisCard = (thesis) => {
  const coverFile = Array.isArray(thesis.files) ? thesis.files.find((file) => file.fileType === 'COVER') : null;
  const coverImage = coverFile?.filePath ? toPublicPath(coverFile.filePath) : '/images/placeholder-cover.svg';
  const authorName = thesis.authorName || thesis.submitter?.name || thesis.submitter?.username || 'Unknown Student';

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
    detailUrl: `/theses/${thesis.id}`,
    coverImage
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
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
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
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  try {
    const [
      totalThesesCount,
      downloadAggregate,
      facultiesRaw,
      departmentGroups,
      recentThesesRaw,
      mostViewedRaw,
      yearGroups
    ] = await Promise.all([
      prisma.thesis.count({
        where: { status: 'APPROVED' }
      }),
      prisma.thesisFile.aggregate({
        where: {
          thesis: {
            status: 'APPROVED'
          }
        },
        _sum: { downloadCount: true }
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
          status: 'APPROVED',
          departmentId: { not: null }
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
          files: {
            where: { fileType: 'COVER' },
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
          files: {
            where: { fileType: 'COVER' },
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
        by: ['graduationYear'],
        where: {
          status: 'APPROVED',
          graduationYear: { not: null }
        },
        _count: { _all: true },
        orderBy: {
          graduationYear: 'desc'
        },
        take: 6
      })
    ]);

    const departmentCountMap = mapDepartmentCounts(departmentGroups);
    const faculties = buildFacultyCards(facultiesRaw, departmentCountMap);
    setCachedValue(caches.faculties, faculties);
    const browseYears = buildYearTimeline(yearGroups);
    const recentTheses = recentThesesRaw.map(buildThesisCard);
    const mostViewedTheses = mostViewedRaw.map(buildThesisCard);
    const totalDownloads = safeNumber(downloadAggregate?._sum?.downloadCount);

    const stats = {
      totalTheses: totalThesesCount,
      totalThesesLabel: formatNumber(totalThesesCount),
      totalDownloads,
      totalDownloadsLabel: formatNumber(totalDownloads),
      facultyCount: facultiesRaw.length,
      facultyCountLabel: formatNumber(facultiesRaw.length)
    };

    if (res.locals.publicStats) {
      res.locals.publicStats.totalTheses = stats.totalTheses;
    } else {
      res.locals.publicStats = { totalTheses: stats.totalTheses };
    }

    return layoutRenderer('public/index', {
      title: 'Thesis Repository',
      stats,
      faculties,
      browseYears,
      recentTheses,
      mostViewedTheses
    });
  } catch (error) {
    if (isPrismaUnavailable(error)) {
      const stats = {
        totalTheses: 0,
        totalThesesLabel: '0',
        totalDownloads: 0,
        totalDownloadsLabel: '0',
        facultyCount: 0,
        facultyCountLabel: '0'
      };

      if (res.locals.publicStats) {
        res.locals.publicStats.totalTheses = stats.totalTheses;
      } else {
        res.locals.publicStats = { totalTheses: stats.totalTheses };
      }

      return layoutRenderer('public/index', {
        title: 'Thesis Repository',
        stats,
        faculties: [],
        browseYears: [],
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

  try {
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
            status: 'APPROVED',
            departmentId: { not: null }
          },
          _count: { _all: true }
        })
      ]);

      const departmentCountMap = mapDepartmentCounts(departmentGroups);
      faculties = buildFacultyCards(facultiesRaw, departmentCountMap);
      setCachedValue(caches.faculties, faculties);
    }

    return layoutRenderer('public/browse-faculties', {
      title: 'Browse by Faculty',
      faculties
    });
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

export const facultyDetail = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);
  const facultyId = parseIdentifier(req.params.id);

  if (!facultyId) {
    return res.status(404).render('error', {
      title: 'Faculty not found',
      message: 'The requested faculty could not be located.',
      statusCode: 404
    });
  }

  try {
    let facultyData = getCachedDetail(facultyId);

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
        return res.status(404).render('error', {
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

      setCachedDetail(facultyId, facultyData);
    }

    const breadcrumbs = [
      { label: 'Home', href: '/' },
      { label: 'Browse', href: '/browse/faculties' },
      { label: facultyData.faculty.name, href: `/browse/faculties/${facultyId}` }
    ];

    return layoutRenderer('public/faculty-detail', {
      title: `${facultyData.faculty.name} Faculty`,
      faculty: facultyData.faculty,
      departments: facultyData.departments,
      breadcrumbs
    });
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
    return res.status(404).render('error', {
      title: 'Department not found',
      message: 'The requested department could not be located.',
      statusCode: 404
    });
  }

  const initialPage = parsePositiveInt(req.query.page, 1);
  const selectedYear = parseYearFilter(req.query.year);
  const sort = normalizeSort(req.query.sort);
  const PAGE_SIZE = 12;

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
      return res.status(404).render('error', {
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

    return layoutRenderer('public/department-detail', {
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
      paginationQuery
    });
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

export default {
  index,
  browseFaculties,
  facultyDetail,
  departmentDetail
};
