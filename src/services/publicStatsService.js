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
    researchMethodCode: { not: null }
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
      by: ['researchMethodCode'],
      where,
      _count: { _all: true }
    });

    const buckets = {
      QUALITATIVE: 0,
      QUANTITATIVE: 0,
      MIX_METHOD: 0,
      SECONDARY_RESEARCH: 0,
      OTHER: 0
    };

    data.forEach((item) => {
      const code = item.researchMethodCode;
      if (!code) {
        return;
      }
      const normalized = String(code).toUpperCase();
      const isKnown =
        normalized === 'QUALITATIVE' ||
        normalized === 'QUANTITATIVE' ||
        normalized === 'MIX_METHOD' ||
        normalized === 'SECONDARY_RESEARCH' ||
        normalized === 'OTHER';
      const bucketKey = isKnown ? normalized : 'OTHER';
      buckets[bucketKey] += item._count?._all || 0;
    });

    const result = {
      QUALITATIVE: buckets.QUALITATIVE,
      QUANTITATIVE: buckets.QUANTITATIVE,
      MIX_METHOD: buckets.MIX_METHOD,
      SECONDARY_RESEARCH: buckets.SECONDARY_RESEARCH,
      OTHER: buckets.OTHER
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
    researchMethodCode: { not: null },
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
      by: ['graduationYear', 'researchMethodCode'],
      where,
      _count: { _all: true },
      orderBy: { graduationYear: 'asc' }
    });

    // Transform data to year-based structure
    const yearMap = new Map();

    data.forEach((item) => {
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

      const code = item.researchMethodCode;
      if (!code) {
        return;
      }
      const normalized = String(code).toUpperCase();
      const isKnown =
        normalized === 'QUALITATIVE' ||
        normalized === 'QUANTITATIVE' ||
        normalized === 'MIX_METHOD' ||
        normalized === 'SECONDARY_RESEARCH' ||
        normalized === 'OTHER';
      const bucketKey = isKnown ? normalized : 'OTHER';

      yearMap.get(year)[bucketKey] += item._count._all || 0;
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

/**
 * Common stop words in Indonesian and English to exclude
 */
const STOP_WORDS = new Set([
  // Indonesian
  'yang', 'dan', 'di', 'dari', 'ke', 'pada', 'untuk', 'dengan', 'dalam', 'adalah',
  'ini', 'itu', 'atau', 'oleh', 'sebagai', 'karena', 'jika', 'akan', 'telah', 'dapat',
  'tidak', 'ada', 'sudah', 'belum', 'lebih', 'sangat', 'bisa', 'hanya', 'juga', 'saja',
  'tentang', 'antara', 'sebuah', 'suatu', 'tersebut', 'terhadap', 'setelah', 'kepada',
  // English
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'but', 'in', 'with',
  'to', 'for', 'of', 'as', 'by', 'that', 'this', 'from', 'are', 'was', 'were',
  'been', 'be', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'should',
  'could', 'may', 'might', 'can', 'it', 'its', 'their', 'there', 'where', 'when'
]);

/**
 * Get popular keywords with frequency
 * @param {Object} filters - { facultyId?, departmentId?, yearFrom?, yearTo?, limit? }
 * @returns {Promise<Array>} Array of { keyword: string, count: number }
 */
export async function getPopularKeywords(filters = {}) {
  const limit = filters.limit || 50;
  const cacheKey = buildCacheKey('public_stats', 'popular_keywords', JSON.stringify(filters));

  // Try cache first
  const cached = await getRemoteCache(cacheKey);
  if (cached) {
    return cached;
  }

  // Build where clause
  const where = {
    status: 'APPROVED',
    OR: [
      { keywords: { not: null } },
      { keywordsEn: { not: null } }
    ]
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
      where.graduationYear = yearConditions;
    }
  }

  try {
    const theses = await prisma.thesis.findMany({
      where,
      select: {
        keywords: true,
        keywordsEn: true
      }
    });

    // Aggregate keyword frequencies
    const keywordFrequency = new Map();

    theses.forEach(thesis => {
      // Process both Indonesian and English keywords
      const allKeywords = [thesis.keywords, thesis.keywordsEn]
        .filter(Boolean)
        .join(',')
        .split(',')
        .map(k => k.trim().toLowerCase())
        .filter(k => {
          // Filter out empty strings, stop words, and very short keywords
          return k.length > 2 && !STOP_WORDS.has(k);
        });

      allKeywords.forEach(keyword => {
        keywordFrequency.set(keyword, (keywordFrequency.get(keyword) || 0) + 1);
      });
    });

    // Convert to array and sort by frequency
    const result = Array.from(keywordFrequency.entries())
      .map(([keyword, count]) => ({ keyword, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);

    // Cache result
    await setRemoteCache(cacheKey, result, CACHE_TTL_SECONDS);

    return result;
  } catch (error) {
    console.error('Error fetching popular keywords:', error);
    return [];
  }
}

/**
 * Get keywords trend over time (for line chart)
 * Returns the top N keywords and their frequency evolution across years
 * @param {Object} filters - { facultyId?, departmentId?, yearFrom?, yearTo?, limit? }
 * @returns {Promise<Object>} { years: number[], keywordTrends: Array<{ keyword: string, counts: number[] }> }
 */
export async function getKeywordsTrend(filters = {}) {
  const topN = filters.limit || 10;
  const cacheKey = buildCacheKey('public_stats', 'keywords_trend', JSON.stringify(filters));

  // Try cache first
  const cached = await getRemoteCache(cacheKey);
  if (cached) {
    return cached;
  }

  try {
    // Step 1: Get top N keywords first (using getPopularKeywords logic but limited)
    const topKeywords = await getPopularKeywords({ ...filters, limit: topN });

    if (topKeywords.length === 0) {
      return { years: [], keywordTrends: [] };
    }

    const topKeywordNames = topKeywords.map(k => k.keyword);

    // Step 2: Build where clause for fetching theses with year data
    const where = {
      status: 'APPROVED',
      graduationYear: { not: null },
      OR: [
        { keywords: { not: null } },
        { keywordsEn: { not: null } }
      ]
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

    // Step 3: Fetch all theses with keywords and years
    const theses = await prisma.thesis.findMany({
      where,
      select: {
        graduationYear: true,
        keywords: true,
        keywordsEn: true
      },
      orderBy: { graduationYear: 'asc' }
    });

    // Step 4: Build year-keyword frequency map
    const yearKeywordMap = new Map(); // year -> Map(keyword -> count)

    theses.forEach(thesis => {
      const year = thesis.graduationYear;

      if (!yearKeywordMap.has(year)) {
        yearKeywordMap.set(year, new Map());
      }

      const yearMap = yearKeywordMap.get(year);

      // Process keywords
      const allKeywords = [thesis.keywords, thesis.keywordsEn]
        .filter(Boolean)
        .join(',')
        .split(',')
        .map(k => k.trim().toLowerCase())
        .filter(k => k.length > 2 && !STOP_WORDS.has(k) && topKeywordNames.includes(k));

      allKeywords.forEach(keyword => {
        yearMap.set(keyword, (yearMap.get(keyword) || 0) + 1);
      });
    });

    // Step 5: Get sorted years
    const years = Array.from(yearKeywordMap.keys()).sort((a, b) => a - b);

    // Step 6: Build trend data for each top keyword
    const keywordTrends = topKeywordNames.map(keyword => {
      const counts = years.map(year => {
        const yearMap = yearKeywordMap.get(year);
        return yearMap ? (yearMap.get(keyword) || 0) : 0;
      });

      return {
        keyword,
        counts
      };
    });

    const result = {
      years,
      keywordTrends
    };

    // Cache result
    await setRemoteCache(cacheKey, result, CACHE_TTL_SECONDS);

    return result;
  } catch (error) {
    console.error('Error fetching keywords trend:', error);
    return { years: [], keywordTrends: [] };
  }
}

export default {
  getMethodologyDistribution,
  getBasicStats,
  getMethodologyEvolution,
  getPopularKeywords,
  getKeywordsTrend
};
