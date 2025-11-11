import prisma from '../config/database.js';
import {
  buildCacheKey,
  getCache as getRemoteCache,
  setCache as setRemoteCache,
} from './cacheService.js';

const CACHE_TTL_SECONDS = 10 * 60; // 10 minutes

/**
 * Get methodology distribution (QUALITATIVE, QUANTITATIVE, MIX_METHOD)
 * @param {Object} filters - { facultyId?, departmentId?, yearRange? }
 * @returns {Promise<Object>} { QUALITATIVE: number, QUANTITATIVE: number, MIX_METHOD: number }
 */
export async function getMethodologyDistribution(filters = {}) {
  const cacheKey = buildCacheKey('public_stats', 'methodology_dist', JSON.stringify(filters));

  // Try cache first
  const cached = await getRemoteCache(cacheKey);
  if (cached) {
    return cached;
  }

  // Build where clause
  const where = {
    status: 'APPROVED',
    researchMethod: { not: null }
  };

  // Apply filters
  if (filters.departmentId) {
    where.departmentId = filters.departmentId;
  } else if (filters.facultyId) {
    where.department = {
      facultyId: filters.facultyId
    };
  }

  if (filters.yearRange) {
    const currentYear = new Date().getFullYear();
    const startYear = filters.yearRange === '5'
      ? currentYear - 5
      : filters.yearRange === '3'
      ? currentYear - 3
      : null;

    if (startYear) {
      where.graduationYear = { gte: startYear };
    }
  }

  try {
    const data = await prisma.thesis.groupBy({
      by: ['researchMethod'],
      where,
      _count: { _all: true }
    });

    const result = {
      QUALITATIVE: data.find(d => d.researchMethod === 'QUALITATIVE')?._count._all || 0,
      QUANTITATIVE: data.find(d => d.researchMethod === 'QUANTITATIVE')?._count._all || 0,
      MIX_METHOD: data.find(d => d.researchMethod === 'MIX_METHOD')?._count._all || 0
    };

    // Cache result
    await setRemoteCache(cacheKey, result, CACHE_TTL_SECONDS);

    return result;
  } catch (error) {
    console.error('Error fetching methodology distribution:', error);
    return {
      QUALITATIVE: 0,
      QUANTITATIVE: 0,
      MIX_METHOD: 0
    };
  }
}

/**
 * Get basic statistics summary
 * @returns {Promise<Object>}
 */
export async function getBasicStats() {
  const cacheKey = buildCacheKey('public_stats', 'basic');

  const cached = await getRemoteCache(cacheKey);
  if (cached) {
    return cached;
  }

  try {
    const totalTheses = await prisma.thesis.count({
      where: { status: 'APPROVED' }
    });

    const totalKeywords = await prisma.thesis.count({
      where: {
        status: 'APPROVED',
        OR: [
          { keywords: { not: null } },
          { keywordsEn: { not: null } }
        ]
      }
    });

    const result = {
      totalTheses,
      totalKeywords
    };

    await setRemoteCache(cacheKey, result, CACHE_TTL_SECONDS);
    return result;
  } catch (error) {
    console.error('Error fetching basic stats:', error);
    return {
      totalTheses: 0,
      totalKeywords: 0
    };
  }
}

export default {
  getMethodologyDistribution,
  getBasicStats
};
