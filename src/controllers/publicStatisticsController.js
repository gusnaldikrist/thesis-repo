import prisma from "../config/database.js";
import {
  getMethodologyDistribution,
  getBasicStats,
  getMethodologyEvolution,
  getPopularKeywords,
  getKeywordsTrend,
} from "../services/publicStatsService.js";
import { RESEARCH_METHOD_LABELS } from "../constants/researchMethods.js";

export const index = async (req, res, next) => {
  try {
    const filters = {
      facultyId: req.query?.facultyId || "",
      departmentId: req.query?.departmentId || "",
      yearFrom: req.query?.yearFrom || "",
      yearTo: req.query?.yearTo || "",
    };

    const [
      methodologyDist,
      basicStats,
      methodologyEvolution,
      popularKeywords,
      keywordsTrend,
      faculties,
      allThesesForKeywords,
      allThesesForMethodology,
      allThesesForTrend,
      methodDefinitionsRaw,
    ] = await Promise.all([
      getMethodologyDistribution(filters),
      getBasicStats(),
      getMethodologyEvolution(filters),
      getPopularKeywords({ ...filters, limit: 50 }),
      getKeywordsTrend({ ...filters, limit: 10 }),
      prisma.faculty.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          departments: {
            where: { isActive: true },
            orderBy: { name: "asc" },
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
      prisma.thesis.findMany({
        where: {
          status: "APPROVED",
          OR: [{ keywords: { not: null } }, { keywordsEn: { not: null } }],
        },
        select: {
          keywords: true,
          keywordsEn: true,
          departmentId: true,
          graduationYear: true,
        },
      }),
      prisma.thesis.findMany({
        where: {
          status: "APPROVED",
          researchMethodCode: { not: null },
        },
        select: {
          researchMethodCode: true,
          departmentId: true,
          graduationYear: true,
        },
      }),
      prisma.thesis.findMany({
        where: {
          status: "APPROVED",
          graduationYear: { not: null },
          OR: [{ keywords: { not: null } }, { keywordsEn: { not: null } }],
        },
        select: {
          keywords: true,
          keywordsEn: true,
          departmentId: true,
          graduationYear: true,
        },
      }),
      prisma.researchMethod.findMany({
        where: { isActive: true },
        orderBy: [{ isDefault: "desc" }, { sortOrder: "asc" }, { code: "asc" }],
        select: {
          code: true,
          name: true,
          nameEn: true,
        },
      }),
    ]);

    const activeLocale =
      req.query?.lang ||
      res.locals?.locale ||
      (typeof req.getLocale === "function" ? req.getLocale() : "en");

    return res.renderWithLayout("public/statistics", {
      title:
        activeLocale === "en" ? "Research Statistics" : "Statistik Penelitian",
      locale: activeLocale,
      methodologyDist,
      basicStats,
      methodologyEvolution,
      popularKeywords,
      keywordsTrend,
      faculties,
      filters,
      methodDefinitions: methodDefinitionsRaw.map((method) => ({
        code: method.code,
        name:
          activeLocale === "en"
            ? method.nameEn ||
              method.name ||
              RESEARCH_METHOD_LABELS[method.code] ||
              method.code
            : method.name || RESEARCH_METHOD_LABELS[method.code] || method.code,
        nameEn:
          method.nameEn ||
          method.name ||
          RESEARCH_METHOD_LABELS[method.code] ||
          method.code,
      })),
      allThesesForKeywords,
      allThesesForMethodology,
      allThesesForTrend,
    });
  } catch (error) {
    console.error("Error rendering statistics page:", error);
    next(error);
  }
};

export default {
  index,
};
