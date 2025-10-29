import prisma from '../config/database.js';

const isPrismaUnavailable = (error) =>
  typeof error?.message === 'string' && error.message.includes('@prisma/client is not installed');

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

export default {
  index
};
