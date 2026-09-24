import fs from 'fs/promises';
import path from 'path';
import prisma from '../config/database.js';
import { withCache } from '../services/cacheService.js';
import { formatBytes } from '../config/backup.js';

const THESIS_STATUSES = ['DRAFT', 'APPROVED'];

export const getStorageMetrics = async () => {
  return withCache('admin:dashboard:storage', 900, async () => {
    try {
      const uploadsDir = path.resolve('public/uploads');
      let stats;
      try {
        stats = await fs.statfs(uploadsDir);
      } catch {
        // Fallback to project root directory if public/uploads does not exist yet
        stats = await fs.statfs(path.resolve('.'));
      }

      const rawTotal = Number(stats?.blocks ?? 0) * Number(stats?.bsize ?? 0);
      const rawFree = Number(stats?.bavail ?? stats?.bfree ?? 0) * Number(stats?.bsize ?? 0);
      const totalDisk = (Number.isFinite(rawTotal) && rawTotal >= 0) ? rawTotal : 0;
      const freeDisk = (Number.isFinite(rawFree) && rawFree >= 0) ? rawFree : 0;
      const usedDisk = Math.max(0, totalDisk - freeDisk);
      const percentDisk = totalDisk > 0 ? Math.min(100, Math.max(0, Math.round((usedDisk / totalDisk) * 100))) : 0;

      let thesesBytes = 0;
      let backupBytes = 0;
      let databaseBytes = 0;

      try {
        const [thesesAgg, backupAgg, dbSizeResult] = await Promise.all([
          prisma.thesisFile.aggregate({
            where: { isExternal: false },
            _sum: { fileSize: true }
          }),
          prisma.backupHistory.aggregate({
            where: { status: 'COMPLETED' },
            _sum: { fileSize: true }
          }),
          prisma.$queryRawUnsafe('SELECT pg_database_size(current_database()) AS size;')
        ]);

        thesesBytes = Number(thesesAgg?._sum?.fileSize ?? 0);
        backupBytes = Number(backupAgg?._sum?.fileSize ?? 0);
        if (Array.isArray(dbSizeResult) && dbSizeResult.length > 0 && dbSizeResult[0]?.size != null) {
          databaseBytes = Number(dbSizeResult[0].size);
        }
      } catch (dbErr) {
        // Transparent fallback if database queries fail
      }

      return {
        totalDisk,
        freeDisk,
        usedDisk,
        percentDisk,
        totalDiskFormatted: formatBytes(totalDisk),
        freeDiskFormatted: formatBytes(freeDisk),
        usedDiskFormatted: formatBytes(usedDisk),
        thesesBytes,
        thesesFormatted: formatBytes(thesesBytes),
        backupBytes,
        backupFormatted: formatBytes(backupBytes),
        databaseBytes,
        databaseFormatted: formatBytes(databaseBytes)
      };
    } catch (error) {
      return null;
    }
  }, { skipNull: true });
};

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
      embargoExpiring,
      storageMetrics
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
        take: 3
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
        take: 2
      }),
      // 7. VPS host & repository storage metrics
      getStorageMetrics().catch(() => null)
    ]);

    let pendingReviews = 0;
    let approvedTheses = 0;
    for (const group of thesisStatusGroups) {
      if (group.status === 'DRAFT') pendingReviews = group._count?.status ?? 0;
      else if (group.status === 'APPROVED') approvedTheses = group._count?.status ?? 0;
    }
    const totalTheses = pendingReviews + approvedTheses;

    // Build activity stream
    const activityStream = recentActivity.map((thesis) => {
      const timeAgo = Math.floor((now - new Date(thesis.updatedAt)) / 1000 / 60); // minutes
      const userName = thesis.submitter?.name || thesis.submitter?.username || t('admin.dashboard.activityStream.unknownUser', 'Tidak Diketahui');

      const isApproved = thesis.status === 'APPROVED';
      const action = isApproved
        ? t('admin.dashboard.activityStream.approvedAction', 'menyetujui')
        : t('admin.dashboard.activityStream.updatedAction', 'memperbarui');
      const icon = isApproved ? 'check' : 'activity';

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
        timeAgo: timeAgoFormatted
      };
    });

    // Build priority tasks
    const priorityTasks = [];

    // Add pending reviews from draft submissions
    if (draftSubmissionsRaw.length > 0) {
      draftSubmissionsRaw.forEach(thesis => {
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
      embargoExpiring.forEach(file => {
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
        hasUrgentTasks: priorityTasks.some(t => t.urgent),
        storageMetrics
      },
      'layouts/admin'
    );
  } catch (error) {
    return next(error);
  }
};

export default {
  dashboard,
  getStorageMetrics
};
