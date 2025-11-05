import prisma from '../config/database.js';

const THESIS_STATUSES = ['DRAFT', 'PENDING', 'APPROVED', 'REJECTED'];
const USER_ROLES = ['SUPER_ADMIN', 'ADMIN', 'STUDENT'];

const createCountMap = (items, keyField) => {
  return items.reduce((acc, item) => {
    const key = item[keyField];
    const count = item._count?.[keyField] ?? item._count ?? 0;
    acc[key] = count;
    return acc;
  }, {});
};

const normalizeCounts = (map, keys) => {
  return keys.reduce((acc, key) => {
    acc[key] = map[key] ?? 0;
    return acc;
  }, {});
};

export const dashboard = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  try {
    const [
      facultyCount,
      departmentCount,
      lecturerCount,
      thesisStatusGroups,
      userRoleGroups,
      recentSubmissionsRaw,
      mostViewedThesesRaw
    ] = await Promise.all([
      prisma.faculty.count(),
      prisma.department.count(),
      prisma.lecturer.count(),
      prisma.thesis.groupBy({
        by: ['status'],
        _count: { status: true }
      }),
      prisma.user.groupBy({
        by: ['role'],
        _count: { role: true }
      }),
      prisma.thesis.findMany({
        where: {
          status: {
            in: ['PENDING', 'APPROVED']
          }
        },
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
          }
        },
        orderBy: {
          submittedAt: 'desc'
        },
        take: 5
      }),
      prisma.thesis.findMany({
        orderBy: [
          { viewCount: 'desc' },
          { downloadCount: 'desc' }
        ],
        include: {
          department: {
            select: {
              name: true
            }
          }
        },
        take: 5
      })
    ]);

    const thesisStatusMap = normalizeCounts(createCountMap(thesisStatusGroups, 'status'), THESIS_STATUSES);
    const userRoleMap = normalizeCounts(createCountMap(userRoleGroups, 'role'), USER_ROLES);

    const totalTheses = THESIS_STATUSES.reduce((total, status) => total + thesisStatusMap[status], 0);
    const pendingReviews = thesisStatusMap.PENDING;
    const totalStudents = userRoleMap.STUDENT;

    const recentSubmissions = recentSubmissionsRaw.map((thesis) => ({
      id: thesis.id,
      title: thesis.title,
      studentName: thesis.authorName || thesis.submitter?.name || thesis.submitter?.username || 'Unknown Student',
      submittedAt: thesis.submittedAt,
      status: thesis.status,
      department: thesis.department?.name || '—'
    }));

    const mostViewedTheses = mostViewedThesesRaw.map((thesis) => ({
      id: thesis.id,
      title: thesis.title,
      department: thesis.department?.name || '—',
      viewCount: thesis.viewCount ?? 0,
      downloadCount: thesis.downloadCount ?? 0
    }));

    return layoutRenderer(
      'admin/dashboard',
      {
        title: 'Admin Dashboard',
        pageTitle: 'Dashboard',
        breadcrumbs: [{ label: 'Dashboard', href: '/admin/dashboard' }],
        adminName: req.user?.name || req.user?.username || 'Administrator',
        stats: {
          pendingReviews,
          totalTheses,
          totalStudents,
          totalLecturers: lecturerCount,
          totalFaculties: facultyCount,
          totalDepartments: departmentCount
        },
        pendingReviewCount: pendingReviews,
        chart: {
          labels: THESIS_STATUSES,
          values: THESIS_STATUSES.map((status) => thesisStatusMap[status])
        },
        recentSubmissions,
        mostViewedTheses
      },
      'layouts/admin'
    );
  } catch (error) {
    if (error?.message?.includes('@prisma/client is not installed')) {
      return layoutRenderer(
        'admin/dashboard',
        {
          title: 'Admin Dashboard',
          pageTitle: 'Dashboard',
          breadcrumbs: [{ label: 'Dashboard', href: '/admin/dashboard' }],
          adminName: req.user?.name || req.user?.username || 'Administrator',
          stats: {
            pendingReviews: 0,
            totalTheses: 0,
            totalStudents: 0,
            totalLecturers: 0,
            totalFaculties: 0,
            totalDepartments: 0
          },
          pendingReviewCount: 0,
          chart: {
            labels: THESIS_STATUSES,
            values: THESIS_STATUSES.map(() => 0)
          },
          recentSubmissions: [],
          mostViewedTheses: []
        },
        'layouts/admin'
      );
    }

    return next(error);
  }
};

export default {
  dashboard
};
