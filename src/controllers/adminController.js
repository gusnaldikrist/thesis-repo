import prisma from '../config/database.js';

const THESIS_STATUSES = ['DRAFT', 'APPROVED'];
const USER_ROLES = ['SUPER_ADMIN', 'ADMIN'];

export const dashboard = async (req, res, next) => {
  try {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [
      facultyCount,
      departmentCount,
      lecturerCount,
      thesisStatusGroups,
      userRoleGroups,
      recentSubmissionsRaw,
      mostViewedThesesRaw,
      todayStats,
      weekStats,
      recentActivity,
      embargoExpiring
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
          status: 'APPROVED'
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
      }),
      // Today's stats
      prisma.thesis.count({
        where: {
          submittedAt: {
            gte: oneDayAgo
          }
        }
      }),
      // This week's stats
      prisma.thesis.count({
        where: {
          submittedAt: {
            gte: sevenDaysAgo
          }
        }
      }),
      // Recent activity (last 10 actions)
      prisma.thesis.findMany({
        where: {
          updatedAt: {
            gte: oneDayAgo
          }
        },
        include: {
          submitter: {
            select: {
              name: true,
              username: true
            }
          }
        },
        orderBy: {
          updatedAt: 'desc'
        },
        take: 10
      }),
      // Embargos expiring soon (next 7 days)
      prisma.thesisFile.findMany({
        where: {
          accessLevel: 'EMBARGOED',
          embargoUntil: {
            lte: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
            gte: now
          }
        },
        include: {
          thesis: {
            select: {
              id: true,
              title: true
            }
          }
        },
        orderBy: {
          embargoUntil: 'asc'
        },
        take: 5
      })
    ]);

    const thesisStatusMap = Object.fromEntries(
      THESIS_STATUSES.map((status) => [
        status,
        thesisStatusGroups.find((g) => g.status === status)?._count?.status ?? 0
      ])
    );
    const userRoleMap = Object.fromEntries(
      USER_ROLES.map((role) => [
        role,
        userRoleGroups.find((g) => g.role === role)?._count?.role ?? 0
      ])
    );

    const totalTheses = (thesisStatusMap.DRAFT ?? 0) + (thesisStatusMap.APPROVED ?? 0);
    const pendingReviews = 0;
    const totalStudents = userRoleMap.STUDENT ?? 0;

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

    // Build activity stream
    const activityStream = recentActivity.map((thesis) => {
      const timeAgo = Math.floor((now - new Date(thesis.updatedAt)) / 1000 / 60); // minutes
      const userName = thesis.submitter?.name || thesis.submitter?.username || 'Unknown';

      const isApproved = thesis.status === 'APPROVED';
      const action = isApproved ? 'approved' : 'updated';
      const icon = isApproved ? '✅' : '🔄';

      return {
        id: thesis.id,
        title: thesis.title,
        action,
        icon,
        userName,
        timeAgo: timeAgo < 60 ? `${timeAgo}m ago` : timeAgo < 1440 ? `${Math.floor(timeAgo / 60)}h ago` : `${Math.floor(timeAgo / 1440)}d ago`,
        timestamp: thesis.updatedAt
      };
    });

    // Build priority tasks
    const priorityTasks = [];

    // Add pending reviews
    if (pendingReviews > 0) {
      const urgentReviews = recentSubmissionsRaw
        .filter(t => t.status === 'PENDING')
        .filter(t => {
          const daysSince = Math.floor((now - new Date(t.submittedAt)) / 1000 / 60 / 60 / 24);
          return daysSince >= 3;
        });

      if (urgentReviews.length > 0) {
        urgentReviews.slice(0, 3).forEach(thesis => {
          const daysSince = Math.floor((now - new Date(thesis.submittedAt)) / 1000 / 60 / 60 / 24);
          priorityTasks.push({
            type: 'review',
            title: thesis.title,
            subtitle: `Submitted ${daysSince} days ago by ${thesis.studentName}`,
            urgent: daysSince >= 7,
            link: `/admin/review?id=${thesis.id}`,
            actions: [
              { label: 'Review', href: `/admin/review?id=${thesis.id}`, primary: true }
            ]
          });
        });
      }
    }

    // Add expiring embargos
    if (embargoExpiring.length > 0) {
      embargoExpiring.slice(0, 2).forEach(file => {
        const daysUntil = Math.ceil((new Date(file.embargoUntil) - now) / 1000 / 60 / 60 / 24);
        priorityTasks.push({
          type: 'embargo',
          title: file.thesis?.title || 'Untitled Thesis',
          subtitle: `Embargo expires in ${daysUntil} day${daysUntil !== 1 ? 's' : ''}`,
          urgent: daysUntil <= 2,
          link: `/admin/embargo`,
          actions: [
            { label: 'Extend', href: `/admin/embargo`, primary: false },
            { label: 'Release', href: `/admin/embargo`, primary: false }
          ]
        });
      });
    }

    return res.renderWithLayout(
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
          totalDepartments: departmentCount,
          todaySubmissions: todayStats,
          weekSubmissions: weekStats
        },
        pendingReviewCount: pendingReviews,
        chart: {
          labels: THESIS_STATUSES,
          values: THESIS_STATUSES.map((status) => thesisStatusMap[status])
        },
        recentSubmissions,
        mostViewedTheses,
        activityStream,
        priorityTasks,
        hasUrgentTasks: priorityTasks.some(t => t.urgent)
      },
      'layouts/admin'
    );
  } catch (error) {
    return next(error);
  }
};

export default {
  dashboard
};
