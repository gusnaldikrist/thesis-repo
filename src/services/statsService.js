import crypto from 'crypto';

import prisma from '../config/database.js';
import { getThesisFileDefinition } from '../constants/thesisFiles.js';
import { RESEARCH_METHOD_LABELS } from '../constants/researchMethods.js';
import {
  buildCacheKey,
  getCache as getRemoteCache,
  setCache as setRemoteCache,
  deleteCache as deleteRemoteCache,
} from './cacheService.js';

const CACHE_TTL_MS = 10 * 60 * 1000;
const GLOBAL_STATS_CACHE_KEY = buildCacheKey('stats', 'global');

let cachedGlobalStats = null;
let cachedGlobalStatsAt = 0;

const safeNumber = (value, fallback = 0) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
};

const clone = (value) => structuredClone(value);

const invalidateCache = () => {
  cachedGlobalStats = null;
  cachedGlobalStatsAt = 0;
  Promise.resolve(deleteRemoteCache(GLOBAL_STATS_CACHE_KEY)).catch(() => {});
};

const BOT_UA_PATTERN = /bot|crawl|spider|slurp|baiduspider|yandex|sogou|exabot|facebookexternalhit|facebot|ia_archiver|alexa|msnbot|dotbot|ahrefsbot|semrushbot|mj12bot|bytespider|petalbot|gptbot|chatgpt|claudebot|claude-web|meta-externalagent|google-extended|applebot/i;

export const isBot = (userAgent) => {
  if (!userAgent || typeof userAgent !== 'string') return false;
  return BOT_UA_PATTERN.test(userAgent);
};

export const isPrefetch = (req) => {
  if (!req || typeof req.get !== 'function') return false;
  const purpose = req.get('Sec-Purpose') || req.get('Purpose') || '';
  return /prefetch|preview/i.test(purpose);
};

const getRequestUserAgent = (req) =>
  typeof req?.get === 'function' ? req.get('user-agent') || null : req?.headers?.['user-agent'] || null;

const COOLDOWN_TTL = 3600;

export const isDuplicate = async (ipHash, entityKey, eventType) => {
  if (!ipHash) return false;
  const key = buildCacheKey('cooldown', eventType, entityKey, ipHash);
  const existing = await getRemoteCache(key);
  if (existing) return true;
  await setRemoteCache(key, 1, COOLDOWN_TTL);
  return false;
};


export const anonymizeIP = (ipAddress) => {
  if (!ipAddress) {
    return null;
  }

  try {
    const salt = process.env.STATS_SALT || 'default-salt';
    return crypto.createHash('sha256').update(String(ipAddress) + salt).digest('hex');
  } catch (error) {
    return null;
  }
};

const getRequestMetadata = (req) => ({
  ipHash: req?.ip ? anonymizeIP(req.ip) : null,
  userAgent: typeof req?.get === 'function' ? req.get('user-agent') || null : req?.headers?.['user-agent'] || null,
  referer: typeof req?.get === 'function' ? req.get('referer') || null : req?.headers?.referer || null
});

const createTimelineBuckets = (days = 30) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const buckets = [];

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const bucketDate = new Date(today);
    bucketDate.setDate(today.getDate() - offset);

    // Use local date string to avoid timezone conversion issues
    const year = bucketDate.getFullYear();
    const month = String(bucketDate.getMonth() + 1).padStart(2, '0');
    const day = String(bucketDate.getDate()).padStart(2, '0');
    const dateKey = `${year}-${month}-${day}`;

    buckets.push({
      key: dateKey,
      label: bucketDate.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }),
      views: 0,
      downloads: 0
    });
  }

  const indexLookup = buckets.reduce((acc, bucket, index) => {
    acc[bucket.key] = index;
    return acc;
  }, {});

  return { buckets, indexLookup };
};

const recordStatisticsEvent = async (client, payload) => {
  if (!payload?.thesisId || !payload?.eventType) {
    return null;
  }

  return client.statisticsLog.create({
    data: {
      thesisId: payload.thesisId,
      fileId: payload.fileId ?? null,
      eventType: payload.eventType,
      ipHash: payload.ipHash ?? null,
      userAgent: payload.userAgent ?? null,
      referer: payload.referer ?? null
    }
  });
};

/**
 * Record a thesis view event and increment aggregate counters.
 * @param {number} thesisId - Thesis identifier.
 * @param {import('express').Request} [req] - Incoming request used for IP/user-agent metadata.
 * @returns {Promise<number|null>} The updated thesis view count or null when unavailable.
 */
export const logView = async (thesisId, req) => {
  if (!thesisId) {
    return null;
  }

  if (isBot(getRequestUserAgent(req)) || isPrefetch(req)) {
    return null;
  }

  if (typeof prisma?.thesis?.update !== 'function') {
    return null;
  }

  const metadata = getRequestMetadata(req);

  if (await isDuplicate(metadata.ipHash, thesisId, 'VIEW')) {
    return null;
  }

  const performUpdate = async (client) => {
    const updated = await client.thesis.update({
      where: { id: thesisId },
      data: { viewCount: { increment: 1 } },
      select: { viewCount: true }
    });

    await recordStatisticsEvent(client, { thesisId, eventType: 'VIEW', ...metadata });
    return updated?.viewCount ?? null;
  };

  try {
    let viewCount = null;

    if (typeof prisma.$transaction === 'function') {
      viewCount = await prisma.$transaction((tx) => performUpdate(tx));
    } else {
      viewCount = await performUpdate(prisma);
    }

    invalidateCache();
    return viewCount;
  } catch (error) {
    throw error;
  }
};


/**
 * Record a view for a specific thesis file without incrementing download counts.
 * @param {number} thesisId - Parent thesis identifier.
 * @param {number} fileId - Thesis file identifier.
 * @param {import('express').Request} [req] - Request metadata source.
 * @returns {Promise<object|null>} Created statistics log entry or null when unavailable.
 */
export const logFileView = async (thesisId, fileId, req) => {
  if (!thesisId || !fileId || typeof prisma?.statisticsLog?.create !== 'function') {
    return null;
  }

  if (isBot(getRequestUserAgent(req)) || isPrefetch(req)) {
    return null;
  }

  const metadata = getRequestMetadata(req);

  if (await isDuplicate(metadata.ipHash, `${thesisId}-${fileId}`, 'FILE_VIEW')) {
    return null;
  }

  try {
    return prisma.statisticsLog.create({
      data: {
        thesisId,
        fileId,
        eventType: 'VIEW',
        ipHash: metadata.ipHash,
        userAgent: metadata.userAgent,
        referer: metadata.referer
      }
    });
  } catch (error) {
    throw error;
  }
};

/**
 * Record a thesis file download event and increment thesis/file counters.
 * @param {number} thesisId - Thesis identifier.
 * @param {number} fileId - Thesis file identifier.
 * @param {import('express').Request} [req] - Request metadata source.
 * @returns {Promise<{thesisDownloadCount: number|null, fileDownloadCount: number|null} | null>} Updated counts or null if persistence is unavailable.
 */
export const logDownload = async (thesisId, fileId, req) => {
  if (!thesisId || !fileId) {
    return null;
  }

  if (isBot(getRequestUserAgent(req)) || isPrefetch(req)) {
    return null;
  }

  if (
    typeof prisma?.thesis?.update !== 'function' ||
    typeof prisma?.thesisFile?.update !== 'function' ||
    typeof prisma?.statisticsLog?.create !== 'function'
  ) {
    return null;
  }

  const metadata = getRequestMetadata(req);

  if (await isDuplicate(metadata.ipHash, `${thesisId}-${fileId}`, 'DOWNLOAD')) {
    return null;
  }

  const performUpdate = async (client) => {
    const [updatedFile, updatedThesis] = await Promise.all([
      client.thesisFile.update({
        where: { id: fileId },
        data: { downloadCount: { increment: 1 } },
        select: { downloadCount: true }
      }),
      client.thesis.update({
        where: { id: thesisId },
        data: { downloadCount: { increment: 1 } },
        select: { downloadCount: true }
      })
    ]);

    await recordStatisticsEvent(client, { thesisId, fileId, eventType: 'DOWNLOAD', ...metadata });

    return {
      thesisDownloadCount: updatedThesis?.downloadCount ?? null,
      fileDownloadCount: updatedFile?.downloadCount ?? null
    };
  };

  try {
    let result = null;

    if (typeof prisma.$transaction === 'function') {
      result = await prisma.$transaction((tx) => performUpdate(tx));
    } else {
      result = await performUpdate(prisma);
    }

    invalidateCache();
    return result;
  } catch (error) {
    throw error;
  }
};

/**
 * Record a metadata export event (e.g., BibTeX download).
 * @param {number} thesisId - Thesis identifier.
 * @param {import('express').Request} [req] - Request metadata source.
 * @returns {Promise<object|null>} Created statistics log entry or null when persistence is unavailable.
 */
export const logMetadataExport = async (thesisId, req) => {
  if (!thesisId || typeof prisma?.statisticsLog?.create !== 'function') {
    return null;
  }

  if (isBot(getRequestUserAgent(req)) || isPrefetch(req)) {
    return null;
  }

  const metadata = getRequestMetadata(req);

  if (await isDuplicate(metadata.ipHash, thesisId, 'METADATA_EXPORT')) {
    return null;
  }

  try {
    return prisma.statisticsLog.create({
      data: {
        thesisId,
        eventType: 'METADATA_EXPORT',
        ipHash: metadata.ipHash,
        userAgent: metadata.userAgent,
        referer: metadata.referer
      }
    });
  } catch (error) {
    throw error;
  }
};

/**
 * Retrieve aggregated view/download metrics for a single thesis and its files.
 * @param {number} thesisId - Thesis identifier.
 * @returns {Promise<{viewCount: number, downloadCount: number, files: Array<{id: number, fileType: string, label: string, filename: string, downloadCount: number}>}>}
 */
export const getThesisStats = async (thesisId) => {
  if (!thesisId || typeof prisma?.thesis?.findUnique !== 'function') {
    return {
      viewCount: 0,
      downloadCount: 0,
      files: []
    };
  }

  try {
    const thesis = await prisma.thesis.findUnique({
      where: { id: thesisId },
      select: {
        viewCount: true,
        downloadCount: true,
        files: {
          select: {
            id: true,
            fileType: true,
            filename: true,
            downloadCount: true
          },
          orderBy: { sequenceOrder: 'asc' }
        }
      }
    });

    if (!thesis) {
      return {
        viewCount: 0,
        downloadCount: 0,
        files: []
      };
    }

    return {
      viewCount: safeNumber(thesis.viewCount),
      downloadCount: safeNumber(thesis.downloadCount),
      files: thesis.files.map((file) => {
        const definition = getThesisFileDefinition(file.fileType) || {};
        return {
          id: file.id,
          fileType: file.fileType,
          label: definition.label || file.fileType,
          filename: file.filename,
          downloadCount: safeNumber(file.downloadCount)
        };
      })
    };
  } catch (error) {
    throw error;
  }
};

const buildFacultyDistribution = (departmentGroups, departments) => {
  const countLookup = departmentGroups.reduce((acc, group) => {
    acc[group.departmentId] = safeNumber(group._count?._all);
    return acc;
  }, {});

  const facultyMap = new Map();

  departments.forEach((department) => {
    const facultyId = department.faculty?.id || 'unknown';
    const facultyName = department.faculty?.name || 'Unassigned';
    const thesisCount = countLookup[department.id] ?? 0;

    if (!facultyMap.has(facultyId)) {
      facultyMap.set(facultyId, {
        facultyId,
        facultyName,
        thesisCount: 0
      });
    }

    const entry = facultyMap.get(facultyId);
    entry.thesisCount += thesisCount;
  });

  return Array.from(facultyMap.values()).sort((a, b) => b.thesisCount - a.thesisCount);
};

const buildYearDistribution = (yearGroups) =>
  yearGroups
    .filter((group) => group.graduationYear != null)
    .map((group) => ({
      year: group.graduationYear,
      thesisCount: safeNumber(group._count?._all)
    }))
    .sort((a, b) => a.year - b.year);

const DEFAULT_GLOBAL_STATS = {
  totals: {
    totalTheses: 0,
    totalViews: 0,
    totalDownloads: 0,
    viewsThisMonth: 0,
    downloadsThisMonth: 0,
    viewsLastMonth: 0,
    downloadsLastMonth: 0,
    viewsChange: 0,
    downloadsChange: 0
  },
  timeline: {
    labels: [],
    views: [],
    downloads: []
  },
  facultyDistribution: [],
  departmentDistribution: [],
  methodDistribution: [],
  yearDistribution: [],
  topViewed: [],
  topDownloaded: [],
  topKeywords: [],
  recentEvents: []
};

const buildDepartmentDistribution = (departmentGroups, departments) => {
  if (!Array.isArray(departments) || !departments.length) {
    return [];
  }

  const countLookup = departmentGroups.reduce((acc, group) => {
    const id = group.departmentId;
    if (id) {
      acc[id] = safeNumber(group._count?._all);
    }
    return acc;
  }, {});

  return departments
    .map((department) => ({
      departmentId: department.id,
      departmentName: department.name,
      facultyName: department.faculty?.name || 'Unassigned',
      thesisCount: countLookup[department.id] ?? 0
    }))
    .filter((entry) => entry.thesisCount > 0)
    .sort((a, b) => b.thesisCount - a.thesisCount);
};

const buildMethodDistribution = (methodGroups) => {
  if (!Array.isArray(methodGroups) || !methodGroups.length) {
    return [];
  }

  return methodGroups
    .filter((group) => group.researchMethodCode)
    .map((group) => ({
      value: group.researchMethodCode,
      label: RESEARCH_METHOD_LABELS[group.researchMethodCode] || group.researchMethodCode,
      thesisCount: safeNumber(group._count?._all)
    }))
    .filter((entry) => entry.thesisCount > 0)
    .sort((a, b) => b.thesisCount - a.thesisCount);
};

const buildKeywordCloud = (keywordRecords, top = 10) => {
  if (!Array.isArray(keywordRecords) || !keywordRecords.length) {
    return [];
  }

  const counter = new Map();

  keywordRecords.forEach((record) => {
    const combined = [record.keywords, record.keywordsEn]
      .map((value) => (value ? String(value) : ''))
      .join(',');

    combined
      .split(',')
      .map((keyword) => keyword.trim())
      .filter(Boolean)
      .forEach((keyword) => {
        const normalized = keyword.toLowerCase();
        counter.set(normalized, (counter.get(normalized) || 0) + 1);
      });
  });

  return Array.from(counter.entries())
    .map(([keyword, count]) => ({ keyword, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, top);
};

/**
 * Aggregate global repository statistics with optional cache bypass.
 * @param {{forceRefresh?: boolean}} [options]
 * @returns {Promise<object>} Dashboard-ready statistics including totals, timeline, and leaderboards.
 */
export const getGlobalStats = async ({ forceRefresh = false } = {}) => {
  const now = Date.now();

  if (!forceRefresh) {
    const remoteCached = await getRemoteCache(GLOBAL_STATS_CACHE_KEY);
    if (remoteCached) {
      cachedGlobalStats = clone(remoteCached);
      cachedGlobalStatsAt = now;
      return clone(remoteCached);
    }
  }

  if (!forceRefresh && cachedGlobalStats && now - cachedGlobalStatsAt < CACHE_TTL_MS) {
    return clone(cachedGlobalStats);
  }

  if (typeof prisma?.thesis?.findMany !== 'function') {
    return clone(DEFAULT_GLOBAL_STATS);
  }

  const today = new Date();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const timelineStart = new Date(today);
  timelineStart.setHours(0, 0, 0, 0);
  timelineStart.setDate(timelineStart.getDate() - 29);

  const lastMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const lastMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0);
  lastMonthEnd.setHours(23, 59, 59, 999);

  const lastFiveYear = today.getFullYear() - 4;

  try {
    const [
      totalTheses,
      aggregateCounts,
      lastMonthLogs,
      timelineLogs,
      departmentGroups,
      yearGroups,
      methodGroups,
      keywordRecords,
      topViewed,
      topDownloaded,
      recentEvents
    ] = await Promise.all([
      prisma.thesis.count({ where: { status: 'APPROVED' } }),
      prisma.thesis.aggregate({
        where: { status: 'APPROVED' },
        _sum: { viewCount: true, downloadCount: true }
      }),
      prisma.statisticsLog.findMany({
        where: {
          createdAt: { gte: lastMonthStart, lte: lastMonthEnd },
          eventType: { in: ['VIEW', 'DOWNLOAD'] }
        },
        select: { eventType: true }
      }),
      prisma.statisticsLog.findMany({
        where: { createdAt: { gte: timelineStart } },
        select: { createdAt: true, eventType: true }
      }),
      prisma.thesis.groupBy({
        by: ['departmentId'],
        where: { status: 'APPROVED' },
        _count: { _all: true }
      }),
      prisma.thesis.groupBy({
        by: ['graduationYear'],
        where: {
          status: 'APPROVED',
          graduationYear: { gte: lastFiveYear }
        },
        _count: { _all: true }
      }),
      prisma.thesis.groupBy({
        by: ['researchMethodCode'],
        where: {
          status: 'APPROVED',
          researchMethodCode: { not: null }
        },
        _count: { _all: true }
      }),
      prisma.thesis.findMany({
        where: {
          status: 'APPROVED',
          OR: [
            { keywords: { not: null } },
            { keywordsEn: { not: null } }
          ]
        },
        select: {
          keywords: true,
          keywordsEn: true
        }
      }),
      prisma.thesis.findMany({
        where: {
          status: 'APPROVED',
          publishedAt: { not: null }
        },
        orderBy: [
          { viewCount: 'desc' },
          { downloadCount: 'desc' }
        ],
        take: 5,
        select: {
          id: true,
          title: true,
          authorName: true,
          graduationYear: true,
          viewCount: true,
          downloadCount: true,
          publishedAt: true,
          department: {
            select: {
              name: true,
              faculty: { select: { name: true } }
            }
          }
        }
      }),
      prisma.thesis.findMany({
        where: {
          status: 'APPROVED',
          publishedAt: { not: null }
        },
        orderBy: [
          { downloadCount: 'desc' },
          { viewCount: 'desc' }
        ],
        take: 5,
        select: {
          id: true,
          title: true,
          authorName: true,
          graduationYear: true,
          viewCount: true,
          downloadCount: true,
          publishedAt: true,
          department: {
            select: {
              name: true,
              faculty: { select: { name: true } }
            }
          }
        }
      }),
      prisma.statisticsLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: {
          thesis: {
            select: {
              id: true,
              title: true,
              authorName: true,
              graduationYear: true
            }
          },
          file: {
            select: {
              id: true,
              fileType: true,
              filename: true
            }
          }
        }
      })
    ]);

    const departmentIds = Array.from(
      new Set(departmentGroups.map((group) => group.departmentId).filter(Boolean))
    );

    const departments = departmentIds.length
      ? await prisma.department.findMany({
          where: { id: { in: departmentIds } },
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
        })
      : [];

    const viewsLastMonth = lastMonthLogs.filter((log) => log.eventType === 'VIEW').length;
    const downloadsLastMonth = lastMonthLogs.filter((log) => log.eventType === 'DOWNLOAD').length;

    const { buckets, indexLookup } = createTimelineBuckets(30);

    timelineLogs.forEach((log) => {
      // Convert log timestamp to local date key to match bucket keys
      const logDate = log.createdAt;
      if (!logDate) return;

      const year = logDate.getFullYear();
      const month = String(logDate.getMonth() + 1).padStart(2, '0');
      const day = String(logDate.getDate()).padStart(2, '0');
      const dateKey = `${year}-${month}-${day}`;

      const index = indexLookup[dateKey];

      if (typeof index !== 'number') {
        return;
      }

      if (log.eventType === 'VIEW') {
        buckets[index].views += 1;
      } else if (log.eventType === 'DOWNLOAD') {
        buckets[index].downloads += 1;
      }
    });

    // Calculate this month's views/downloads from timeline buckets that fall within current month
    const currentMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    currentMonthStart.setHours(0, 0, 0, 0);

    const viewsThisMonth = buckets
      .filter((bucket) => {
        const bucketDate = new Date(bucket.key);
        return bucketDate >= currentMonthStart;
      })
      .reduce((sum, bucket) => sum + bucket.views, 0);

    const downloadsThisMonth = buckets
      .filter((bucket) => {
        const bucketDate = new Date(bucket.key);
        return bucketDate >= currentMonthStart;
      })
      .reduce((sum, bucket) => sum + bucket.downloads, 0);

    const viewsChange = viewsLastMonth > 0
      ? parseFloat(((viewsThisMonth - viewsLastMonth) / viewsLastMonth * 100).toFixed(1))
      : 0;
    const downloadsChange = downloadsLastMonth > 0
      ? parseFloat(((downloadsThisMonth - downloadsLastMonth) / downloadsLastMonth * 100).toFixed(1))
      : 0;

    const totals = {
      totalTheses: safeNumber(totalTheses),
      totalViews: safeNumber(aggregateCounts?._sum?.viewCount),
      totalDownloads: safeNumber(aggregateCounts?._sum?.downloadCount),
      viewsThisMonth,
      downloadsThisMonth,
      viewsLastMonth,
      downloadsLastMonth,
      viewsChange,
      downloadsChange
    };

    const facultyDistribution = buildFacultyDistribution(departmentGroups, departments);
    const departmentDistribution = buildDepartmentDistribution(departmentGroups, departments);
    const yearDistribution = buildYearDistribution(yearGroups);
    const methodDistribution = buildMethodDistribution(methodGroups);
    const topKeywords = buildKeywordCloud(keywordRecords);

    const topViewedFormatted = topViewed.map((item) => {
      const viewCount = safeNumber(item.viewCount);
      const downloadCount = safeNumber(item.downloadCount);
      const publishedAt = item.publishedAt ? new Date(item.publishedAt) : null;

      let daysSincePublished = 1;
      let velocity = 0;

      if (publishedAt) {
        const diffMs = Date.now() - publishedAt.getTime();
        daysSincePublished = Math.max(1, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
        velocity = parseFloat(((viewCount + downloadCount) / daysSincePublished).toFixed(1));
      }

      return {
        id: item.id,
        title: item.title,
        author: item.authorName,
        year: item.graduationYear,
        viewCount,
        downloadCount,
        department: item.department?.name || '—',
        faculty: item.department?.faculty?.name || '—',
        publishedAt,
        daysSincePublished,
        velocity
      };
    });

    const topDownloadedFormatted = topDownloaded.map((item) => {
      const viewCount = safeNumber(item.viewCount);
      const downloadCount = safeNumber(item.downloadCount);
      const publishedAt = item.publishedAt ? new Date(item.publishedAt) : null;

      let daysSincePublished = 1;
      let velocity = 0;

      if (publishedAt) {
        const diffMs = Date.now() - publishedAt.getTime();
        daysSincePublished = Math.max(1, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
        velocity = parseFloat((downloadCount / daysSincePublished).toFixed(1));
      }

      return {
        id: item.id,
        title: item.title,
        author: item.authorName,
        year: item.graduationYear,
        viewCount,
        downloadCount,
        department: item.department?.name || '—',
        faculty: item.department?.faculty?.name || '—',
        publishedAt,
        daysSincePublished,
        velocity
      };
    });

    const recentEventsFormatted = recentEvents.map((event) => ({
      id: event.id,
      thesisId: event.thesisId,
      thesisTitle: event.thesis?.title || 'Unknown thesis',
      authorName: event.thesis?.authorName || '—',
      graduationYear: event.thesis?.graduationYear || null,
      eventType: event.eventType,
      createdAt: event.createdAt,
      ipHash: event.ipHash || '—',
      fileType: event.file?.fileType || null,
      filename: event.file?.filename || null
    }));

    cachedGlobalStats = {
      totals,
      timeline: {
        labels: buckets.map((bucket) => bucket.label),
        views: buckets.map((bucket) => bucket.views),
        downloads: buckets.map((bucket) => bucket.downloads)
      },
      facultyDistribution,
      departmentDistribution,
      methodDistribution,
      yearDistribution,
      topViewed: topViewedFormatted,
      topDownloaded: topDownloadedFormatted,
      topKeywords,
      recentEvents: recentEventsFormatted
    };

    cachedGlobalStatsAt = Date.now();
    const snapshot = clone(cachedGlobalStats);
    try {
      await setRemoteCache(GLOBAL_STATS_CACHE_KEY, snapshot, CACHE_TTL_MS / 1000);
    } catch (cacheError) {
      // eslint-disable-next-line no-console
      console.warn?.('Failed to cache global statistics', cacheError);
    }

    return snapshot;
  } catch (error) {
    throw error;
  }
};

const parseDate = (value, fallback) => {
  if (!value) {
    return fallback;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date;
};

export const fetchEventsForExport = async (filters = {}) => {
  if (typeof prisma?.statisticsLog?.findMany !== 'function') {
    return [];
  }

  const startDate = parseDate(filters.startDate, null);
  const endDate = parseDate(filters.endDate, null);

  const where = {
    ...(filters.eventType ? { eventType: filters.eventType } : {}),
    ...(startDate || endDate
      ? {
          createdAt: {
            ...(startDate ? { gte: startDate } : {}),
            ...(endDate ? { lte: endDate } : {})
          }
        }
      : {})
  };

  if (filters.facultyId || filters.departmentId) {
    where.thesis = {
      ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
      ...(filters.facultyId
        ? {
            department: {
              facultyId: filters.facultyId
            }
          }
        : {})
    };
  }

  try {
    return prisma.statisticsLog.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      include: {
        thesis: {
          select: {
            id: true,
            title: true,
            authorName: true,
            graduationYear: true,
            department: {
              select: {
                id: true,
                name: true,
                faculty: { select: { id: true, name: true } }
              }
            }
          }
        },
        file: {
          select: {
            id: true,
            fileType: true,
            filename: true
          }
        }
      }
    });
  } catch (error) {
    throw error;
  }
};

export const createEmptyGlobalStats = () => clone(DEFAULT_GLOBAL_STATS);

export default {
  anonymizeIP,
  isBot,
  isPrefetch,
  isDuplicate,
  logView,
  logFileView,
  logDownload,
  logMetadataExport,
  getThesisStats,
  getGlobalStats,
  fetchEventsForExport,
  createEmptyGlobalStats
};
