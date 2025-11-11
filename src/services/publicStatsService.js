import prisma from '../config/database.js';
import {
  buildCacheKey,
  getCache as getRemoteCache,
  setCache as setRemoteCache,
} from './cacheService.js';

const CACHE_TTL_SECONDS = 10 * 60; // 10 minutes

/**
 * Get methodology distribution (QUALITATIVE, QUANTITATIVE, MIX_METHOD, SECONDARY_RESEARCH, OTHER)
 * @param {Object} filters - { facultyId?, departmentId?, yearFrom?, yearTo? }
 * @returns {Promise<Object>} { QUALITATIVE: number, QUANTITATIVE: number, MIX_METHOD: number, SECONDARY_RESEARCH: number, OTHER: number }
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

  // Apply year range filter with yearFrom and yearTo
  if (filters.yearFrom || filters.yearTo) {
    const yearConditions = {};

    if (filters.yearFrom) {
      const yearFrom = parseInt(filters.yearFrom, 10);
      if (!isNaN(yearFrom)) {
        yearConditions.gte = yearFrom;
      }
    }

    if (filters.yearTo) {
      const yearTo = parseInt(filters.yearTo, 10);
      if (!isNaN(yearTo)) {
        yearConditions.lte = yearTo;
      }
    }

    if (Object.keys(yearConditions).length > 0) {
      where.graduationYear = yearConditions;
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
      MIX_METHOD: data.find(d => d.researchMethod === 'MIX_METHOD')?._count._all || 0,
      SECONDARY_RESEARCH: data.find(d => d.researchMethod === 'SECONDARY_RESEARCH')?._count._all || 0,
      OTHER: data.find(d => d.researchMethod === 'OTHER')?._count._all || 0
    };

    // Cache result
    await setRemoteCache(cacheKey, result, CACHE_TTL_SECONDS);

    return result;
  } catch (error) {
    console.error('Error fetching methodology distribution:', error);
    return {
      QUALITATIVE: 0,
      QUANTITATIVE: 0,
      MIX_METHOD: 0,
      SECONDARY_RESEARCH: 0,
      OTHER: 0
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

    // Get all theses with keywords to count unique keywords
    const thesesWithKeywords = await prisma.thesis.findMany({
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
    });

    // Count unique keywords
    const uniqueKeywords = new Set();
    thesesWithKeywords.forEach(thesis => {
      const allKeywords = [thesis.keywords, thesis.keywordsEn]
        .filter(Boolean)
        .join(',')
        .split(',')
        .map(k => k.trim().toLowerCase())
        .filter(Boolean);

      allKeywords.forEach(keyword => uniqueKeywords.add(keyword));
    });

    const result = {
      totalTheses,
      totalKeywords: uniqueKeywords.size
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

/**
 * Get methodology evolution over years (for stacked bar chart)
 * @param {Object} filters - { facultyId?, departmentId?, yearFrom?, yearTo? }
 * @returns {Promise<Array>} Array of { year, QUALITATIVE, QUANTITATIVE, MIX_METHOD, SECONDARY_RESEARCH, OTHER }
 */
export async function getMethodologyEvolution(filters = {}) {
  const cacheKey = buildCacheKey('public_stats', 'methodology_evolution', JSON.stringify(filters));

  // Try cache first
  const cached = await getRemoteCache(cacheKey);
  if (cached) {
    return cached;
  }

  // Build where clause
  const where = {
    status: 'APPROVED',
    researchMethod: { not: null },
    graduationYear: { not: null }
  };

  // Apply filters
  if (filters.departmentId) {
    where.departmentId = filters.departmentId;
  } else if (filters.facultyId) {
    where.department = {
      facultyId: filters.facultyId
    };
  }

  // Apply year range filter
  if (filters.yearFrom || filters.yearTo) {
    const yearConditions = {};

    if (filters.yearFrom) {
      const yearFrom = parseInt(filters.yearFrom, 10);
      if (!isNaN(yearFrom)) {
        yearConditions.gte = yearFrom;
      }
    }

    if (filters.yearTo) {
      const yearTo = parseInt(filters.yearTo, 10);
      if (!isNaN(yearTo)) {
        yearConditions.lte = yearTo;
      }
    }

    if (Object.keys(yearConditions).length > 0) {
      where.graduationYear = { ...where.graduationYear, ...yearConditions };
    }
  }

  try {
    const data = await prisma.thesis.groupBy({
      by: ['graduationYear', 'researchMethod'],
      where,
      _count: { _all: true },
      orderBy: { graduationYear: 'asc' }
    });

    // Transform data to year-based structure
    const yearMap = new Map();

    data.forEach(item => {
      const year = item.graduationYear;
      if (!yearMap.has(year)) {
        yearMap.set(year, {
          year,
          QUALITATIVE: 0,
          QUANTITATIVE: 0,
          MIX_METHOD: 0,
          SECONDARY_RESEARCH: 0,
          OTHER: 0
        });
      }
      yearMap.get(year)[item.researchMethod] = item._count._all;
    });

    const result = Array.from(yearMap.values()).sort((a, b) => a.year - b.year);

    // Cache result
    await setRemoteCache(cacheKey, result, CACHE_TTL_SECONDS);

    return result;
  } catch (error) {
    console.error('Error fetching methodology evolution:', error);
    return [];
  }
}

export default {
  getMethodologyDistribution,
  getBasicStats,
  getMethodologyEvolution
};
