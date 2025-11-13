import prisma from '../config/database.js';
import {
  getMethodologyDistribution,
  getBasicStats,
  getMethodologyEvolution,
  getPopularKeywords,
  getKeywordsTrend
} from '../services/publicStatsService.js';
import { RESEARCH_METHODS } from '../constants/researchMethods.js';

/**
 * Render public statistics page
 */
export const index = async (req, res, next) => {
  const layoutRenderer = typeof res.renderWithLayout === 'function' ? res.renderWithLayout : res.render.bind(res);

  try {
    // Parse filters from query
    const filters = {
      facultyId: req.query?.facultyId || '',
      departmentId: req.query?.departmentId || '',
      yearFrom: req.query?.yearFrom || '',
      yearTo: req.query?.yearTo || ''
    };

    // Fetch data
    const [methodologyDist, basicStats, methodologyEvolution, popularKeywords, keywordsTrend, faculties, allThesesForKeywords, allThesesForMethodology, allThesesForEvolution, allThesesForTrend] = await Promise.all([
      getMethodologyDistribution(filters),
      getBasicStats(),
      getMethodologyEvolution(filters),
      getPopularKeywords({ ...filters, limit: 50 }),
      getKeywordsTrend({ ...filters, limit: 10 }),
      // Get faculties for filter dropdown
      prisma.faculty.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          departments: {
            where: { isActive: true },
            orderBy: { name: 'asc' },
            select: {
              id: true,
              name: true
            }
          }
        }
      }),
      // Get ALL theses with keywords for client-side filtering (Task 3)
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
          keywordsEn: true,
          departmentId: true,
          graduationYear: true
        }
      }),
      // Get ALL theses with methodology for client-side filtering (Task 1)
      prisma.thesis.findMany({
        where: {
          status: 'APPROVED',
          researchMethod: { not: null }
        },
        select: {
          researchMethod: true,
          departmentId: true,
          graduationYear: true
        }
      }),
      // Get ALL theses with methodology for evolution filtering (Task 2)
      prisma.thesis.findMany({
        where: {
          status: 'APPROVED',
          researchMethod: { not: null },
          graduationYear: { not: null }
        },
        select: {
          researchMethod: true,
          departmentId: true,
          graduationYear: true
        }
      }),
      // Get ALL theses with keywords and year for trend filtering (Task 4)
      prisma.thesis.findMany({
        where: {
          status: 'APPROVED',
          graduationYear: { not: null },
          OR: [
            { keywords: { not: null } },
            { keywordsEn: { not: null } }
          ]
        },
        select: {
          keywords: true,
          keywordsEn: true,
          departmentId: true,
          graduationYear: true
        }
      })
    ]);

    // Render view with layout
    return layoutRenderer('public/statistics', {
      title: res.__('statistics.pageTitle') || 'Research Statistics',
      methodologyDist,
      basicStats,
      methodologyEvolution,
      popularKeywords,
      keywordsTrend,
      faculties,
      filters,
      researchMethods: RESEARCH_METHODS,
      allThesesForKeywords,
      allThesesForMethodology,
      allThesesForEvolution,
      allThesesForTrend
    });
  } catch (error) {
    console.error('Error rendering statistics page:', error);
    next(error);
  }
};

export default {
  index
};
