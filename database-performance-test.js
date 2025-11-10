#!/usr/bin/env node

/**
 * DATABASE QUERY PERFORMANCE ANALYZER
 *
 * Analyzes:
 * 1. N+1 query problems
 * 2. Missing indexes
 * 3. Slow queries
 * 4. Query patterns
 *
 * Usage: node database-performance-test.js
 */

import { PrismaClient } from '@prisma/client';
import { performance } from 'perf_hooks';

const prisma = new PrismaClient({
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'event', level: 'info' },
    { emit: 'event', level: 'warn' },
    { emit: 'event', level: 'error' }
  ]
});

const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function header(text) {
  console.log('\n' + '='.repeat(70));
  log(text, 'cyan');
  console.log('='.repeat(70) + '\n');
}

// Query tracking
const queryLog = [];

prisma.$on('query', (e) => {
  queryLog.push({
    query: e.query,
    params: e.params,
    duration: e.duration,
    timestamp: e.timestamp
  });
});

// Test 1: Find N+1 Query Problems
async function testNPlusOneQueries() {
  header('TEST 1: N+1 QUERY DETECTION');

  const scenarios = [
    {
      name: 'Thesis List WITHOUT Eager Loading',
      test: async () => {
        queryLog.length = 0;
        const theses = await prisma.thesis.findMany({
          where: { status: 'APPROVED' },
          take: 10
        });

        // Access related data (triggers N+1)
        for (const thesis of theses) {
          await prisma.department.findUnique({
            where: { id: thesis.departmentId }
          });
        }

        return queryLog.length;
      }
    },
    {
      name: 'Thesis List WITH Eager Loading',
      test: async () => {
        queryLog.length = 0;
        await prisma.thesis.findMany({
          where: { status: 'APPROVED' },
          take: 10,
          include: {
            department: {
              include: { faculty: true }
            },
            files: true
          }
        });

        return queryLog.length;
      }
    }
  ];

  const results = [];

  for (const scenario of scenarios) {
    try {
      log(`Testing: ${scenario.name}...`, 'blue');
      const start = performance.now();
      const queryCount = await scenario.test();
      const duration = performance.now() - start;

      results.push({
        scenario: scenario.name,
        queries: queryCount,
        duration: duration.toFixed(2) + 'ms',
        status: queryCount > 10 ? '⚠️ N+1 Detected' : '✅ Optimized'
      });

      log(`  Queries: ${queryCount}, Duration: ${duration.toFixed(2)}ms`,
          queryCount > 10 ? 'yellow' : 'green');
    } catch (error) {
      log(`  ERROR: ${error.message}`, 'red');
      results.push({
        scenario: scenario.name,
        queries: 'ERROR',
        duration: 'ERROR',
        status: '❌ Failed'
      });
    }
  }

  console.log('\nN+1 QUERY DETECTION SUMMARY:');
  console.table(results);

  return results;
}

// Test 2: Query Performance Benchmarks
async function testQueryPerformance() {
  header('TEST 2: QUERY PERFORMANCE BENCHMARKS');

  const queries = [
    {
      name: 'Simple SELECT (findMany)',
      query: async () => prisma.thesis.findMany({ take: 100 }),
      target: 50
    },
    {
      name: 'SELECT with JOIN (include department)',
      query: async () => prisma.thesis.findMany({
        take: 100,
        include: { department: true }
      }),
      target: 100
    },
    {
      name: 'Complex Query (full thesis detail)',
      query: async () => prisma.thesis.findFirst({
        where: { status: 'APPROVED' },
        include: {
          department: { include: { faculty: true } },
          files: true,
          advisors: { include: { lecturer: true } },
          examiners: { include: { lecturer: true } }
        }
      }),
      target: 150
    },
    {
      name: 'COUNT Query',
      query: async () => prisma.thesis.count({
        where: { status: 'APPROVED' }
      }),
      target: 30
    },
    {
      name: 'GROUP BY Query',
      query: async () => prisma.thesis.groupBy({
        by: ['graduationYear'],
        _count: true,
        where: { status: 'APPROVED' }
      }),
      target: 100
    },
    {
      name: 'Full-text Search Simulation',
      query: async () => prisma.thesis.findMany({
        where: {
          OR: [
            { title: { contains: 'komunikasi', mode: 'insensitive' } },
            { abstractId: { contains: 'komunikasi', mode: 'insensitive' } }
          ]
        },
        take: 20
      }),
      target: 200
    },
    {
      name: 'Complex JOIN for Browse Page',
      query: async () => prisma.thesis.findMany({
        where: { status: 'APPROVED' },
        take: 50,
        include: {
          department: {
            include: { faculty: true }
          },
          advisors: {
            include: { lecturer: true }
          }
        }
      }),
      target: 150
    },
    {
      name: 'Keywords Aggregation (Autocomplete)',
      query: async () => prisma.thesis.findMany({
        where: {
          keywords: { not: null },
          status: 'APPROVED'
        },
        select: { keywords: true },
        take: 100
      }),
      target: 50
    },
    {
      name: 'Statistics Aggregation Query',
      query: async () => prisma.thesis.groupBy({
        by: ['status'],
        _count: { id: true }
      }),
      target: 100
    }
  ];

  const results = [];

  for (const test of queries) {
    try {
      log(`Testing: ${test.name}...`, 'blue');

      // Warmup
      await test.query();

      // Actual test (run 5 times)
      const durations = [];
      for (let i = 0; i < 5; i++) {
        queryLog.length = 0;
        const start = performance.now();
        await test.query();
        const duration = performance.now() - start;
        durations.push(duration);
      }

      const avg = (durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(2);
      const min = Math.min(...durations).toFixed(2);
      const max = Math.max(...durations).toFixed(2);
      const status = parseFloat(avg) < test.target ? '✅ PASS' : '❌ SLOW';

      results.push({
        query: test.name,
        target: test.target + 'ms',
        avg: avg + 'ms',
        min: min + 'ms',
        max: max + 'ms',
        status
      });

      log(`  Average: ${avg}ms (Target: ${test.target}ms) ${status}`,
          parseFloat(avg) < test.target ? 'green' : 'red');
    } catch (error) {
      log(`  ERROR: ${error.message}`, 'red');
      results.push({
        query: test.name,
        target: test.target + 'ms',
        avg: 'ERROR',
        min: '-',
        max: '-',
        status: '❌ ERROR'
      });
    }
  }

  console.log('\nQUERY PERFORMANCE SUMMARY:');
  console.table(results);

  return results;
}

// Test 3: Index Effectiveness
async function testIndexEffectiveness() {
  header('TEST 3: INDEX EFFECTIVENESS ANALYSIS');

  log('Analyzing query execution plans...', 'yellow');

  const testQueries = [
    {
      name: 'Search by Status (indexed)',
      query: `SELECT * FROM "Thesis" WHERE status = 'APPROVED' LIMIT 100`
    },
    {
      name: 'Full-text Search on Title (ILIKE)',
      query: `SELECT * FROM "Thesis" WHERE title ILIKE '%digital%' LIMIT 20`
    },
    {
      name: 'Complex JOIN for Browse Page',
      query: `
        SELECT t.*, d.name as dept, f.name as faculty, l.name as advisor
        FROM "Thesis" t
        LEFT JOIN "Department" d ON t."departmentId" = d.id
        LEFT JOIN "Faculty" f ON d."facultyId" = f.id
        LEFT JOIN "ThesisAdvisor" ta ON t.id = ta."thesisId" AND ta."role" = 'ADVISOR_1'
        LEFT JOIN "Lecturer" l ON ta."lecturerId" = l.id
        WHERE t.status = 'APPROVED'
        LIMIT 50
      `
    },
    {
      name: 'COUNT Query for Pagination',
      query: `SELECT COUNT(*) FROM "Thesis" WHERE status = 'APPROVED'`
    },
    {
      name: 'Keywords Aggregation',
      query: `SELECT keywords FROM "Thesis" WHERE keywords IS NOT NULL LIMIT 100`
    },
    {
      name: 'Statistics Aggregation',
      query: `
        SELECT
          COUNT(*) as total,
          SUM(CASE WHEN status='APPROVED' THEN 1 ELSE 0 END) as approved,
          SUM(CASE WHEN status='PENDING' THEN 1 ELSE 0 END) as pending
        FROM "Thesis"
      `
    }
  ];

  const results = [];

  for (const test of testQueries) {
    try {
      log(`Analyzing: ${test.name}...`, 'blue');

      // Use EXPLAIN ANALYZE for detailed query plan
      const explainQuery = `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${test.query}`;

      const start = performance.now();
      const plan = await prisma.$queryRawUnsafe(explainQuery);
      const duration = performance.now() - start;

      const executionTime = plan[0]['QUERY PLAN'][0]['Execution Time'];
      const planningTime = plan[0]['QUERY PLAN'][0]['Planning Time'];

      results.push({
        query: test.name,
        planningTime: planningTime.toFixed(2) + 'ms',
        executionTime: executionTime.toFixed(2) + 'ms',
        totalTime: duration.toFixed(2) + 'ms',
        status: executionTime < 50 ? '✅ Fast' : executionTime < 200 ? '⚠️ Moderate' : '❌ Slow'
      });

      log(`  Execution: ${executionTime.toFixed(2)}ms`,
          executionTime < 50 ? 'green' : executionTime < 200 ? 'yellow' : 'red');
    } catch (error) {
      log(`  ERROR: ${error.message}`, 'red');
      results.push({
        query: test.name,
        planningTime: 'ERROR',
        executionTime: 'ERROR',
        totalTime: 'ERROR',
        status: '❌ ERROR'
      });
    }
  }

  console.log('\nINDEX EFFECTIVENESS SUMMARY:');
  console.table(results);

  return results;
}

// Test 4: Connection Pool Performance
async function testConnectionPool() {
  header('TEST 4: CONNECTION POOL PERFORMANCE');

  log('Testing concurrent database connections...', 'yellow');

  const results = [];

  for (const concurrency of [1, 5, 10, 25, 50]) {
    try {
      log(`Testing with ${concurrency} concurrent queries...`, 'blue');

      const start = performance.now();
      const promises = [];

      for (let i = 0; i < concurrency; i++) {
        promises.push(prisma.thesis.count());
      }

      await Promise.all(promises);
      const duration = performance.now() - start;
      const avgDuration = (duration / concurrency).toFixed(2);

      results.push({
        concurrency,
        totalTime: duration.toFixed(2) + 'ms',
        avgPerQuery: avgDuration + 'ms',
        throughput: (concurrency / (duration / 1000)).toFixed(2) + ' q/s',
        status: parseFloat(avgDuration) < 100 ? '✅ Good' : '⚠️ Slow'
      });

      log(`  ${concurrency} queries in ${duration.toFixed(2)}ms (${avgDuration}ms avg)`,
          parseFloat(avgDuration) < 100 ? 'green' : 'yellow');
    } catch (error) {
      log(`  ERROR: ${error.message}`, 'red');
      results.push({
        concurrency,
        totalTime: 'ERROR',
        avgPerQuery: 'ERROR',
        throughput: 'ERROR',
        status: '❌ ERROR'
      });
    }
  }

  console.log('\nCONNECTION POOL PERFORMANCE SUMMARY:');
  console.table(results);

  return results;
}

// Test 5: Database Statistics
async function getDatabaseStats() {
  header('TEST 5: DATABASE STATISTICS');

  try {
    // Table sizes
    const tableSizes = await prisma.$queryRaw`
      SELECT
        relname as table_name,
        pg_size_pretty(pg_total_relation_size(relid)) as total_size,
        pg_size_pretty(pg_relation_size(relid)) as table_size,
        pg_size_pretty(pg_total_relation_size(relid) - pg_relation_size(relid)) as index_size
      FROM pg_catalog.pg_statio_user_tables
      ORDER BY pg_total_relation_size(relid) DESC
      LIMIT 10;
    `;

    console.log('TOP 10 LARGEST TABLES:');
    console.table(tableSizes);

    // Index usage
    const indexUsage = await prisma.$queryRaw`
      SELECT
        schemaname,
        tablename,
        indexname,
        idx_scan as index_scans,
        idx_tup_read as tuples_read,
        idx_tup_fetch as tuples_fetched
      FROM pg_stat_user_indexes
      WHERE idx_scan > 0
      ORDER BY idx_scan DESC
      LIMIT 10;
    `;

    console.log('\nTOP 10 MOST USED INDEXES:');
    console.table(indexUsage);

    // Unused indexes
    const unusedIndexes = await prisma.$queryRaw`
      SELECT
        schemaname,
        tablename,
        indexname,
        idx_scan as index_scans,
        pg_size_pretty(pg_relation_size(indexrelid)) as index_size
      FROM pg_stat_user_indexes
      WHERE idx_scan = 0
        AND indexrelid IS NOT NULL
      ORDER BY pg_relation_size(indexrelid) DESC
      LIMIT 10;
    `;

    console.log('\nUNUSED INDEXES (Consider dropping):');
    console.table(unusedIndexes);

    return {
      tableSizes,
      indexUsage,
      unusedIndexes
    };
  } catch (error) {
    log(`ERROR: ${error.message}`, 'red');
    log('Note: Some stats require PostgreSQL-specific queries', 'yellow');
    return null;
  }
}

// Test 6: Performance Under Load (Different Data Volumes)
async function testPerformanceUnderLoad() {
  header('TEST 6: PERFORMANCE DEGRADATION ANALYSIS');

  log('Testing query performance with varying data volumes...', 'yellow');

  const results = [];

  // Get current thesis count
  const currentCount = await prisma.thesis.count();
  log(`Current database size: ${currentCount} thesis records\n`, 'cyan');

  // Critical queries to test
  const criticalQueries = [
    {
      name: 'Full-text Search (ILIKE)',
      query: async () => prisma.thesis.findMany({
        where: { title: { contains: 'digital', mode: 'insensitive' } },
        take: 20
      }),
      threshold: 200
    },
    {
      name: 'Complex JOIN Browse Query',
      query: async () => prisma.thesis.findMany({
        where: { status: 'APPROVED' },
        take: 50,
        include: {
          department: { include: { faculty: true } },
          advisors: { include: { lecturer: true } }
        }
      }),
      threshold: 150
    },
    {
      name: 'COUNT with WHERE',
      query: async () => prisma.thesis.count({ where: { status: 'APPROVED' } }),
      threshold: 30
    },
    {
      name: 'Keywords Aggregation',
      query: async () => prisma.thesis.findMany({
        where: { keywords: { not: null } },
        select: { keywords: true },
        take: 100
      }),
      threshold: 50
    },
    {
      name: 'Statistics GROUP BY',
      query: async () => prisma.thesis.groupBy({
        by: ['status'],
        _count: { id: true }
      }),
      threshold: 100
    }
  ];

  // Test each critical query
  for (const test of criticalQueries) {
    try {
      log(`Testing: ${test.name}...`, 'blue');

      const durations = [];

      // Run query 5 times
      for (let i = 0; i < 5; i++) {
        const start = performance.now();
        await test.query();
        const duration = performance.now() - start;
        durations.push(duration);
      }

      const avg = (durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(2);
      const min = Math.min(...durations).toFixed(2);
      const max = Math.max(...durations).toFixed(2);

      const degradation = parseFloat(avg) > test.threshold ?
        `+${((parseFloat(avg) / test.threshold - 1) * 100).toFixed(0)}%` :
        'OK';

      results.push({
        query: test.name,
        recordCount: currentCount,
        threshold: test.threshold + 'ms',
        avg: avg + 'ms',
        min: min + 'ms',
        max: max + 'ms',
        degradation,
        status: parseFloat(avg) < test.threshold ? '✅ OK' :
                parseFloat(avg) < test.threshold * 2 ? '⚠️ SLOW' : '❌ CRITICAL'
      });

      log(`  Average: ${avg}ms (Threshold: ${test.threshold}ms) ${degradation}`,
          parseFloat(avg) < test.threshold ? 'green' :
          parseFloat(avg) < test.threshold * 2 ? 'yellow' : 'red');
    } catch (error) {
      log(`  ERROR: ${error.message}`, 'red');
      results.push({
        query: test.name,
        recordCount: currentCount,
        threshold: test.threshold + 'ms',
        avg: 'ERROR',
        min: '-',
        max: '-',
        degradation: '-',
        status: '❌ ERROR'
      });
    }
  }

  console.log('\nPERFORMANCE DEGRADATION SUMMARY:');
  console.table(results);

  // Recommendations based on record count
  log('\n📊 SCALING RECOMMENDATIONS:', 'cyan');

  if (currentCount < 500) {
    log('  Current dataset is small (< 500 records)', 'yellow');
    log('  ⚠️ Recommended: Add more test data to accurately measure performance');
    log('  ⚠️ Run: npm run seed -- --count=1000 to populate database');
  } else if (currentCount < 5000) {
    log('  Current dataset is moderate (< 5000 records)', 'green');
    log('  ✅ Good for initial performance testing');
    log('  💡 Consider testing with 10,000+ records for production readiness');
  } else if (currentCount < 10000) {
    log('  Current dataset is substantial (5000-10000 records)', 'green');
    log('  ✅ Good representation of production load');
  } else {
    log('  Current dataset is large (10000+ records)', 'cyan');
    log('  ✅ Excellent for performance testing');
    log('  💡 Monitor for query degradation and consider partitioning');
  }

  // Check for slow queries
  const slowQueries = results.filter(r => r.status.includes('SLOW') || r.status.includes('CRITICAL'));

  if (slowQueries.length > 0) {
    log(`\n⚠️ WARNING: ${slowQueries.length} queries are performing poorly!`, 'red');
    log('  Recommended actions:', 'yellow');
    log('  1. Add indexes on frequently queried columns (status, keywords, etc.)');
    log('  2. Implement query result caching for read-heavy operations');
    log('  3. Use EXPLAIN ANALYZE to identify bottlenecks');
    log('  4. Consider database query optimization or connection pooling');
  }

  return results;
}

// Main test runner
async function runAllTests() {
  const startTime = Date.now();

  header('DATABASE PERFORMANCE ANALYSIS');

  const results = {
    timestamp: new Date().toISOString(),
    tests: {}
  };

  try {
    results.tests.nPlusOne = await testNPlusOneQueries();
    results.tests.queryPerformance = await testQueryPerformance();
    results.tests.indexEffectiveness = await testIndexEffectiveness();
    results.tests.connectionPool = await testConnectionPool();
    results.tests.performanceUnderLoad = await testPerformanceUnderLoad();
    results.tests.databaseStats = await getDatabaseStats();

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    header('FINAL DATABASE PERFORMANCE SUMMARY');
    log(`Total Test Duration: ${duration} seconds`, 'cyan');

    // Calculate score
    let score = 100;

    const slowQueries = results.tests.queryPerformance.filter(r => r.status.includes('SLOW')).length;
    const nPlusOneIssues = results.tests.nPlusOne.filter(r => r.status.includes('N+1')).length;

    score -= (slowQueries * 10);
    score -= (nPlusOneIssues * 15);

    log(`\nDATABASE PERFORMANCE SCORE: ${score}/100`,
        score >= 80 ? 'green' : score >= 60 ? 'yellow' : 'red');

    // Recommendations
    console.log('\n' + '='.repeat(70));
    log('OPTIMIZATION RECOMMENDATIONS:', 'cyan');
    console.log('='.repeat(70));

    if (slowQueries > 0) {
      log(`\n⚠️ Found ${slowQueries} slow queries:`, 'yellow');
      log('  - Consider adding indexes on frequently queried columns');
      log('  - Use EXPLAIN ANALYZE to identify bottlenecks');
      log('  - Consider query result caching for read-heavy queries');
    }

    if (nPlusOneIssues > 0) {
      log(`\n⚠️ Found ${nPlusOneIssues} N+1 query patterns:`, 'yellow');
      log('  - Use include/select to eagerly load relations');
      log('  - Avoid accessing relations in loops');
      log('  - Consider using dataloader pattern for complex cases');
    }

    log('\n✅ General Recommendations:', 'green');
    log('  - Enable Prisma query logging in development');
    log('  - Monitor slow query log in PostgreSQL');
    log('  - Use connection pooling (PgBouncer) for high traffic');
    log('  - Consider read replicas for read-heavy workloads');
    log('  - Implement query result caching (Redis)');
    log('  - Regular VACUUM and ANALYZE operations');

    // Save results
    const fs = await import('fs');
    const reportPath = `database-performance-report-${Date.now()}.json`;
    fs.writeFileSync(reportPath, JSON.stringify(results, null, 2));
    log(`\nDetailed report saved to: ${reportPath}`, 'cyan');

  } catch (error) {
    log(`\nCRITICAL ERROR: ${error.message}`, 'red');
    console.error(error);
  } finally {
    await prisma.$disconnect();
  }
}

// Run tests
runAllTests().catch(error => {
  log(`FATAL ERROR: ${error.message}`, 'red');
  console.error(error);
  prisma.$disconnect();
  process.exit(1);
});
