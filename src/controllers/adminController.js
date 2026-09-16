import prisma from '../config/database.js';

const THESIS_STATUSES = ['DRAFT', 'APPROVED'];
const USER_ROLES = ['SUPER_ADMIN', 'ADMIN'];

export const dashboard = async (req, res, next) => {
  try {
    const t = typeof req.t === 'function' ? req.t : (key, fallback, vars) => fallback || key;
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const [
      thesisStatusGroups,
      draftSubmissionsRaw,
      weekStats,
      recentActivity,
      realExpiringEmbargoCount,
      embargoExpiring
    ] = await Promise.all([
      // 1. Status aggregation (DRAFT & APPROVED)
      prisma.thesis.groupBy({
        by: ['status'],
        _count: { status: true }
      }),
      // 2. Draft submissions (FIFO queue: oldest pending drafts first)
      prisma.thesis.findMany({
        where: {
          status: 'DRAFT'
        },
        orderBy: {
          submittedAt: 'asc'
        },
        take: 5
      }),
      // 3. This week's stats (new theses added in the last 7 days)
      prisma.thesis.count({
        where: {
          submittedAt: {
            gte: sevenDaysAgo
          }
        }
      }),
      // 4. Recent activity stream (last 10 actions in the past 24h)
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
      // 5. Total expiring embargoes (Accurate uncapped count)
      prisma.thesisFile.count({
        where: {
          accessLevel: 'EMBARGOED',
          embargoUntil: {
            lte: in7Days,
            gte: now
          }
        }
      }),
      // 6. Expiring embargos sample for priority tasks queue
      prisma.thesisFile.findMany({
        where: {
          accessLevel: 'EMBARGOED',
          embargoUntil: {
            lte: in7Days,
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

    const pendingReviews = thesisStatusMap.DRAFT ?? 0;
    const approvedTheses = thesisStatusMap.APPROVED ?? 0;
    const totalTheses = pendingReviews + approvedTheses;

    // Build activity stream
    const activityStream = recentActivity.map((thesis) => {
      const timeAgo = Math.floor((now - new Date(thesis.updatedAt)) / 1000 / 60); // minutes
      const userName = thesis.submitter?.name || thesis.submitter?.username || t('admin.dashboard.activityStream.unknownUser', 'Tidak Diketahui');

      const isApproved = thesis.status === 'APPROVED';
      const action = isApproved
        ? t('admin.dashboard.activityStream.approvedAction', 'menyetujui')
        : t('admin.dashboard.activityStream.updatedAction', 'memperbarui');
      const icon = isApproved ? '✅' : '🔄';

      let timeAgoFormatted;
      if (timeAgo < 1) {
        timeAgoFormatted = t('admin.dashboard.activityStream.justNow', 'baru saja');
      } else if (timeAgo < 60) {
        timeAgoFormatted = t('admin.dashboard.activityStream.minutesAgo', `${timeAgo} menit lalu`, { count: timeAgo });
      } else if (timeAgo < 1440) {
        const hours = Math.floor(timeAgo / 60);
        timeAgoFormatted = t('admin.dashboard.activityStream.hoursAgo', `${hours} jam lalu`, { count: hours });
      } else {
        const days = Math.floor(timeAgo / 1440);
        timeAgoFormatted = t('admin.dashboard.activityStream.daysAgo', `${days} hari lalu`, { count: days });
      }

      return {
        id: thesis.id,
        title: thesis.title,
        action,
        icon,
        userName,
        timeAgo: timeAgoFormatted,
        timestamp: thesis.updatedAt
      };
    });

    // Build priority tasks
    const priorityTasks = [];

    // Add pending reviews from draft submissions
    if (draftSubmissionsRaw.length > 0) {
      draftSubmissionsRaw.slice(0, 3).forEach(thesis => {
        const studentName = thesis.authorName || thesis.submitter?.name || thesis.submitter?.username || t('admin.dashboard.priorityTasks.unknownAuthor', 'Penulis Tidak Diketahui');
        const submittedDate = thesis.submittedAt ? new Date(thesis.submittedAt) : (thesis.createdAt ? new Date(thesis.createdAt) : now);
        const daysSince = Math.max(0, Math.floor((now - submittedDate) / 1000 / 60 / 60 / 24));
        const daysText = daysSince === 0
          ? t('common.today', 'hari ini')
          : t('admin.dashboard.activityStream.daysAgo', `${daysSince} hari lalu`, { count: daysSince });
        priorityTasks.push({
          type: 'review',
          title: thesis.title,
          subtitle: t('admin.dashboard.priorityTasks.draftSubtitle', `Draf skripsi menunggu peninjauan (${daysText}) oleh ${studentName}`, { time: daysText, author: studentName }),
          urgent: daysSince >= 3,
          link: `/admin/theses/${thesis.id}/files`,
          actions: [
            {
              label: t('admin.dashboard.priorityTasks.completeFilesLabel', 'Lengkapi Berkas'),
              href: `/admin/theses/${thesis.id}/files`,
              primary: true
            }
          ]
        });
      });
    }

    // Add expiring embargos
    if (embargoExpiring.length > 0) {
      embargoExpiring.slice(0, 2).forEach(file => {
        const daysUntil = Math.ceil((new Date(file.embargoUntil) - now) / 1000 / 60 / 60 / 24);
        const daysText = daysUntil <= 0
          ? t('common.today', 'hari ini')
          : t('admin.dashboard.metrics.within7Days', `dalam ${daysUntil} hari`, { count: daysUntil });
        priorityTasks.push({
          type: 'embargo',
          title: file.thesis?.title || t('admin.dashboard.priorityTasks.untitledThesis', 'Skripsi Tanpa Judul'),
          subtitle: t('admin.dashboard.priorityTasks.embargoSubtitle', `Masa embargo berakhir ${daysText}`, { time: daysText }),
          urgent: daysUntil <= 2,
          link: `/admin/embargo/report`,
          actions: [
            { label: t('admin.dashboard.priorityTasks.manageLabel', 'Kelola'), href: `/admin/embargo/report`, primary: false }
          ]
        });
      });
    }

    return res.renderWithLayout(
      'admin/dashboard',
      {
        title: 'Admin Dashboard',
        pageTitle: 'Dashboard',
        breadcrumbs: [],
        adminName: req.user?.name || req.user?.username || 'Administrator',
        isSuperAdmin: req.user?.role === 'SUPER_ADMIN',
        stats: {
          pendingReviews,
          approvedTheses,
          totalTheses,
          weekSubmissions: weekStats,
          expiringEmbargoCount: realExpiringEmbargoCount
        },
        pendingReviewCount: pendingReviews,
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
