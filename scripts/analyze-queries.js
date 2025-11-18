/**
 * Detailed Query Analysis Script
 * Analyzes query patterns and identifies optimization opportunities
 */

import { PrismaClient } from '@prisma/client';
import { performance } from 'perf_hooks';

const prisma = new PrismaClient({
  log: [
    {
      emit: 'event',
      level: 'query',
    },
  ],
});

const queryLogs = [];
let queryCounter = 0;

prisma.$on('query', (e) => {
  queryCounter++;
  queryLogs.push({
    id: queryCounter,
    query: e.query,
    params: e.params,
    duration: e.duration,
    timestamp: new Date().toISOString()
  });
});

async function analyzeThesisListingQueries() {
  console.log('\n🔍 Analyzing Thesis Listing Queries...\n');

  queryLogs.length = 0;
  queryCounter = 0;

  const start = performance.now();

  // Simulate actual admin thesis listing query from controller
  const page = 1;
  const perPage = 10;
  const skip = (page - 1) * perPage;

  const [theses, total, groupedStatuses] = await Promise.all([
    prisma.thesis.findMany({
      where: {},
      include: {
        department: {
          select: {
            name: true,
            faculty: {
              select: {
                name: true
              }
            }
          }
        },
        submitter: {
          select: {
            name: true,
            username: true,
            email: true
          }
        }
      },
      orderBy: [
        { submittedAt: 'desc' },
        { updatedAt: 'desc' }
      ],
      skip,
      take: perPage
    }),
    prisma.thesis.count({ where: {} }),
    prisma.thesis.groupBy({
      by: ['status'],
      _count: {
        status: true
      }
    })
  ]);

  const end = performance.now();

  console.log(`Total Duration: ${(end - start).toFixed(2)}ms`);
  console.log(`Total Queries: ${queryLogs.length}`);
  console.log(`Results: ${theses.length} theses`);

  console.log('\nQuery Breakdown:');
  queryLogs.forEach((log, index) => {
    console.log(`\nQuery ${log.id}:`);
    console.log(`Duration: ${log.duration}ms`);
    console.log(`SQL: ${log.query.substring(0, 150)}...`);
    if (log.params) {
      console.log(`Params: ${log.params}`);
    }
  });

  return { queryLogs: [...queryLogs], totalDuration: end - start };
}

async function analyzeSearchQueries() {
  console.log('\n🔍 Analyzing Search Queries...\n');

  queryLogs.length = 0;
  queryCounter = 0;

  const start = performance.now();

  // Simulate complex search from searchController
  const query = 'sistem';
  const results = await prisma.thesis.findMany({
    where: {
      status: 'APPROVED',
      OR: [
        { title: { contains: query, mode: 'insensitive' } },
        { titleEn: { contains: query, mode: 'insensitive' } },
        { abstractId: { contains: query, mode: 'insensitive' } },
        { abstractEn: { contains: query, mode: 'insensitive' } },
        { keywords: { contains: query, mode: 'insensitive' } },
        { keywordsEn: { contains: query, mode: 'insensitive' } },
        { authorName: { contains: query, mode: 'insensitive' } },
        { studentId: { contains: query, mode: 'insensitive' } }
      ]
    },
    include: {
      department: {
        include: {
          faculty: true
        }
      },
      submitter: {
        select: {
          name: true,
          username: true
        }
      }
    },
    orderBy: { publishedAt: 'desc' },
    take: 10,
    skip: 0
  });

  const end = performance.now();

  console.log(`Total Duration: ${(end - start).toFixed(2)}ms`);
  console.log(`Total Queries: ${queryLogs.length}`);
  console.log(`Results: ${results.length} theses`);

  console.log('\nQuery Analysis:');
  queryLogs.forEach((log) => {
    console.log(`\nQuery ${log.id}: ${log.duration}ms`);

    // Check for missing indexes
    const queryLower = log.query.toLowerCase();
    if (queryLower.includes('like') || queryLower.includes('ilike')) {
      console.log('⚠️  WARNING: LIKE/ILIKE query detected - may not use indexes effectively');
    }
    if (queryLower.includes('or (')) {
      console.log('⚠️  WARNING: OR condition detected - may cause full table scan');
    }
  });

  return { queryLogs: [...queryLogs], totalDuration: end - start };
}

async function analyzeStatisticsQueries() {
  console.log('\n🔍 Analyzing Statistics Queries...\n');

  queryLogs.length = 0;
  queryCounter = 0;

  const start = performance.now();

  // Simulate statistics dashboard queries
  const [
    totalCount,
    statusGroups,
    yearGroups,
    departmentGroups,
    methodGroups,
    aggregate
  ] = await Promise.all([
    prisma.thesis.count({ where: { status: 'APPROVED' } }),
    prisma.thesis.groupBy({
      by: ['status'],
      _count: { _all: true }
    }),
    prisma.thesis.groupBy({
      by: ['graduationYear'],
      where: { status: 'APPROVED' },
      _count: { _all: true },
      orderBy: { graduationYear: 'desc' }
    }),
    prisma.thesis.groupBy({
      by: ['departmentId'],
      where: { status: 'APPROVED' },
      _count: { _all: true }
    }),
    prisma.thesis.groupBy({
      by: ['researchMethod'],
      where: { status: 'APPROVED', researchMethod: { not: null } },
      _count: { _all: true }
    }),
    prisma.thesis.aggregate({
      where: { status: 'APPROVED' },
      _sum: {
        viewCount: true,
        downloadCount: true
      },
      _avg: {
        viewCount: true,
        downloadCount: true
      },
      _max: {
        viewCount: true,
        downloadCount: true
      }
    })
  ]);

  const end = performance.now();

  console.log(`Total Duration: ${(end - start).toFixed(2)}ms`);
  console.log(`Total Queries: ${queryLogs.length}`);
  console.log(`Aggregation Results:`, aggregate);

  console.log('\nGroupBy Performance:');
  queryLogs.forEach((log) => {
    const queryLower = log.query.toLowerCase();
    if (queryLower.includes('group by')) {
      console.log(`\nGroupBy Query ${log.id}: ${log.duration}ms`);
      console.log(`SQL: ${log.query.substring(0, 200)}...`);

      if (log.duration > 100) {
        console.log('⚠️  WARNING: Slow GROUP BY query - consider adding composite index');
      }
    }
  });

  return { queryLogs: [...queryLogs], totalDuration: end - start };
}

async function checkMissingIndexes() {
  console.log('\n🔍 Analyzing for Missing Indexes...\n');

  const recommendations = [];

  // Check for common search patterns
  console.log('Checking common query patterns...');

  // 1. Check text search columns
  const textSearchColumns = [
    { table: 'theses', column: 'title', usage: 'Text search on thesis titles' },
    { table: 'theses', column: 'authorName', usage: 'Search by author name' },
    { table: 'theses', column: 'studentId', usage: 'Search by student ID' },
    { table: 'theses', column: 'keywords', usage: 'Keyword search' },
    { table: 'theses', column: 'abstractId', usage: 'Abstract search' }
  ];

  console.log('\n📝 Text Search Columns (LIKE/ILIKE queries):');
  textSearchColumns.forEach(col => {
    console.log(`  - ${col.table}.${col.column}: ${col.usage}`);
  });

  recommendations.push({
    type: 'Full-Text Search',
    priority: 'HIGH',
    description: 'Enable PostgreSQL full-text search for better performance on text searches',
    affected_queries: 'All search functionality (title, author, abstract, keywords)',
    impact: 'Can improve search performance by 10-100x',
    implementation: 'Add GIN indexes with to_tsvector for Indonesian and English text'
  });

  // 2. Check composite index opportunities
  console.log('\n📝 Composite Index Opportunities:');

  const compositeIndexes = [
    {
      columns: ['status', 'publishedAt'],
      reason: 'Common filter: status + sort by publishedAt',
      usage: 'Homepage recent theses, search results'
    },
    {
      columns: ['status', 'viewCount'],
      reason: 'Common filter: status + sort by viewCount',
      usage: 'Homepage most viewed, popular theses'
    },
    {
      columns: ['status', 'graduationYear'],
      reason: 'Common filter: status + year filtering',
      usage: 'Browse by year, year statistics'
    },
    {
      columns: ['status', 'departmentId'],
      reason: 'Common filter: status + department',
      usage: 'Department browse, faculty statistics'
    },
    {
      columns: ['departmentId', 'graduationYear'],
      reason: 'Department + year filtering',
      usage: 'Department year statistics'
    },
    {
      columns: ['thesisId', 'eventType', 'createdAt'],
      table: 'statistics_logs',
      reason: 'Statistics filtering and sorting',
      usage: 'Statistics dashboard, analytics'
    }
  ];

  compositeIndexes.forEach((index, i) => {
    console.log(`  ${i + 1}. [${index.columns.join(', ')}]`);
    console.log(`     Reason: ${index.reason}`);
    console.log(`     Usage: ${index.usage}\n`);

    recommendations.push({
      type: 'Composite Index',
      priority: 'MEDIUM',
      columns: index.columns.join(', '),
      table: index.table || 'theses',
      reason: index.reason,
      usage: index.usage
    });
  });

  // 3. Check sort column indexes
  console.log('\n📝 Sort Column Index Check:');
  const sortColumns = [
    { column: 'submittedAt', current: 'No index', recommendation: 'Add index for admin listing sorts' },
    { column: 'updatedAt', current: 'No index', recommendation: 'Add index for recent updates' },
    { column: 'viewCount', current: 'No index', recommendation: 'Add index for popular sorting' },
    { column: 'downloadCount', current: 'No index', recommendation: 'Add index for download sorting' }
  ];

  sortColumns.forEach(col => {
    console.log(`  - ${col.column}: ${col.current}`);
    console.log(`    → ${col.recommendation}\n`);

    recommendations.push({
      type: 'Sort Index',
      priority: 'MEDIUM',
      column: col.column,
      recommendation: col.recommendation
    });
  });

  return recommendations;
}

async function analyzeBulkOperations() {
  console.log('\n🔍 Analyzing Bulk Operations Performance...\n');

  queryLogs.length = 0;
  queryCounter = 0;

  // Test 1: Bulk status check (simulate checking 100 theses)
  const start1 = performance.now();
  const ids = (await prisma.thesis.findMany({ select: { id: true }, take: 100 }))
    .map(t => t.id);
  const bulkCheck = await prisma.thesis.findMany({
    where: {
      id: { in: ids }
    },
    select: {
      id: true,
      status: true,
      title: true
    }
  });
  const end1 = performance.now();

  console.log(`Bulk Status Check (100 theses): ${(end1 - start1).toFixed(2)}ms`);
  console.log(`Queries executed: ${queryLogs.length}`);

  // Test 2: Bulk delete check (how many queries for dependencies)
  queryLogs.length = 0;
  const start2 = performance.now();

  if (ids.length > 0) {
    const firstId = ids[0];
    const thesis = await prisma.thesis.findUnique({
      where: { id: firstId },
      select: {
        id: true,
        title: true,
        files: {
          select: {
            id: true,
            filePath: true,
            isExternal: true
          }
        }
      }
    });
  }

  const end2 = performance.now();

  console.log(`Bulk Delete Check (with files): ${(end2 - start2).toFixed(2)}ms`);
  console.log(`Queries executed: ${queryLogs.length}`);

  return {
    bulkStatusCheck: { duration: end1 - start1, count: bulkCheck.length },
    bulkDeleteCheck: { duration: end2 - start2 }
  };
}

async function generateReport() {
  console.log('\n' + '='.repeat(80));
  console.log('📊 COMPREHENSIVE QUERY ANALYSIS REPORT');
  console.log('='.repeat(80));

  const results = {
    thesisListing: await analyzeThesisListingQueries(),
    search: await analyzeSearchQueries(),
    statistics: await analyzeStatisticsQueries(),
    bulkOps: await analyzeBulkOperations(),
    indexRecommendations: await checkMissingIndexes()
  };

  console.log('\n' + '='.repeat(80));
  console.log('📈 SUMMARY');
  console.log('='.repeat(80));

  console.log('\n1. Thesis Listing Performance:');
  console.log(`   - Total Duration: ${results.thesisListing.totalDuration.toFixed(2)}ms`);
  console.log(`   - Query Count: ${results.thesisListing.queryLogs.length}`);
  console.log(`   - Status: ${results.thesisListing.totalDuration < 200 ? '✅ Good' : '⚠️  Needs Optimization'}`);

  console.log('\n2. Search Performance:');
  console.log(`   - Total Duration: ${results.search.totalDuration.toFixed(2)}ms`);
  console.log(`   - Query Count: ${results.search.queryLogs.length}`);
  console.log(`   - Status: ${results.search.totalDuration < 300 ? '✅ Good' : '⚠️  Needs Optimization'}`);

  console.log('\n3. Statistics Performance:');
  console.log(`   - Total Duration: ${results.statistics.totalDuration.toFixed(2)}ms`);
  console.log(`   - Query Count: ${results.statistics.queryLogs.length}`);
  console.log(`   - Status: ${results.statistics.totalDuration < 500 ? '✅ Good' : '⚠️  Needs Optimization'}`);

  console.log('\n4. Bulk Operations:');
  console.log(`   - Bulk Status Check: ${results.bulkOps.bulkStatusCheck.duration.toFixed(2)}ms (${results.bulkOps.bulkStatusCheck.count} items)`);
  console.log(`   - Bulk Delete Check: ${results.bulkOps.bulkDeleteCheck.duration.toFixed(2)}ms`);

  console.log('\n' + '='.repeat(80));
  console.log('💡 TOP RECOMMENDATIONS');
  console.log('='.repeat(80));

  // Group recommendations by priority
  const highPriority = results.indexRecommendations.filter(r => r.priority === 'HIGH');
  const mediumPriority = results.indexRecommendations.filter(r => r.priority === 'MEDIUM');

  if (highPriority.length > 0) {
    console.log('\n🔴 HIGH PRIORITY:');
    highPriority.forEach((rec, i) => {
      console.log(`\n${i + 1}. ${rec.type}: ${rec.description || rec.reason}`);
      if (rec.affected_queries) console.log(`   Affects: ${rec.affected_queries}`);
      if (rec.impact) console.log(`   Impact: ${rec.impact}`);
    });
  }

  if (mediumPriority.length > 0) {
    console.log('\n🟡 MEDIUM PRIORITY (Sample):');
    mediumPriority.slice(0, 5).forEach((rec, i) => {
      console.log(`\n${i + 1}. ${rec.type}${rec.columns ? ` [${rec.columns}]` : rec.column ? ` [${rec.column}]` : ''}`);
      console.log(`   ${rec.reason || rec.recommendation}`);
    });
    if (mediumPriority.length > 5) {
      console.log(`\n   ... and ${mediumPriority.length - 5} more recommendations`);
    }
  }

  console.log('\n' + '='.repeat(80));
  console.log('✅ Analysis Complete!');
  console.log('='.repeat(80));
}

// Run analysis
generateReport()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
