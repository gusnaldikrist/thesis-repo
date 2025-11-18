/**
 * Performance Testing Script for Thesis Repository System
 * Tests all major admin features and database queries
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

// Query logging
const queryLogs = [];
prisma.$on('query', (e) => {
  queryLogs.push({
    query: e.query,
    params: e.params,
    duration: e.duration,
    timestamp: new Date().toISOString()
  });
});

// Utility functions
const measureTime = async (name, fn) => {
  const start = performance.now();
  const result = await fn();
  const end = performance.now();
  const duration = end - start;
  return { name, duration, result };
};

const formatDuration = (ms) => {
  if (ms < 1) return `${(ms * 1000).toFixed(2)}µs`;
  if (ms < 1000) return `${ms.toFixed(2)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
};

// Test Results Storage
const testResults = {
  summary: {},
  tests: [],
  queries: [],
  recommendations: []
};

// Test 1: Thesis Listing with Pagination
async function testThesisListing() {
  console.log('\n📋 Testing Thesis Listing & Pagination...');

  const tests = [];

  // Test pagination - page 1
  queryLogs.length = 0;
  const test1 = await measureTime('Thesis Listing - Page 1 (10 items)', async () => {
    return await prisma.thesis.findMany({
      where: { status: 'APPROVED' },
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
      skip: 0,
      take: 10
    });
  });
  tests.push(test1);
  const queries1 = [...queryLogs];
  queryLogs.length = 0;

  // Test count query
  const test2 = await measureTime('Count Total Theses', async () => {
    return await prisma.thesis.count({ where: { status: 'APPROVED' } });
  });
  tests.push(test2);

  // Test with search filter
  const test3 = await measureTime('Thesis Search by Title (case-insensitive)', async () => {
    return await prisma.thesis.findMany({
      where: {
        OR: [
          { title: { contains: 'sistem', mode: 'insensitive' } },
          { authorName: { contains: 'sistem', mode: 'insensitive' } }
        ]
      },
      include: {
        department: { select: { name: true } },
        submitter: { select: { name: true } }
      },
      take: 10
    });
  });
  tests.push(test3);

  // Test status filter with groupBy
  const test4 = await measureTime('Group Theses by Status', async () => {
    return await prisma.thesis.groupBy({
      by: ['status'],
      _count: {
        status: true
      }
    });
  });
  tests.push(test4);

  return {
    category: 'Thesis Listing',
    tests,
    nPlusOneCheck: queries1.length > 2,
    queryCount: queries1.length
  };
}

// Test 2: Search Functionality
async function testSearchFunctionality() {
  console.log('\n🔍 Testing Search Functionality...');

  const tests = [];

  // Test full-text search simulation (without PostgreSQL specific features)
  queryLogs.length = 0;
  const test1 = await measureTime('Search with Multiple Filters', async () => {
    return await prisma.thesis.findMany({
      where: {
        status: 'APPROVED',
        OR: [
          { title: { contains: 'analisis', mode: 'insensitive' } },
          { titleEn: { contains: 'analisis', mode: 'insensitive' } },
          { abstractId: { contains: 'analisis', mode: 'insensitive' } },
          { keywords: { contains: 'analisis', mode: 'insensitive' } },
          { authorName: { contains: 'analisis', mode: 'insensitive' } }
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
  });
  tests.push(test1);
  const searchQueries = [...queryLogs];

  // Test with department filter
  const test2 = await measureTime('Search with Department Filter', async () => {
    const dept = await prisma.department.findFirst();
    if (!dept) return [];

    return await prisma.thesis.findMany({
      where: {
        status: 'APPROVED',
        departmentId: dept.id
      },
      take: 10
    });
  });
  tests.push(test2);

  // Test with year range
  const test3 = await measureTime('Search with Year Range', async () => {
    return await prisma.thesis.findMany({
      where: {
        status: 'APPROVED',
        graduationYear: {
          gte: 2020,
          lte: 2024
        }
      },
      take: 10
    });
  });
  tests.push(test3);

  return {
    category: 'Search',
    tests,
    queryCount: searchQueries.length
  };
}

// Test 3: File Operations
async function testFileOperations() {
  console.log('\n📁 Testing File Operations...');

  const tests = [];

  // Get thesis with files
  const test1 = await measureTime('Get Thesis with Files', async () => {
    return await prisma.thesis.findFirst({
      include: {
        files: {
          orderBy: { sequenceOrder: 'asc' }
        },
        department: {
          select: {
            name: true,
            faculty: { select: { name: true } }
          }
        }
      }
    });
  });
  tests.push(test1);

  // Count files by type
  const test2 = await measureTime('Group Files by Type', async () => {
    return await prisma.thesisFile.groupBy({
      by: ['fileType'],
      _count: {
        fileType: true
      }
    });
  });
  tests.push(test2);

  // Count files by access level
  const test3 = await measureTime('Group Files by Access Level', async () => {
    return await prisma.thesisFile.groupBy({
      by: ['accessLevel'],
      _count: {
        accessLevel: true
      }
    });
  });
  tests.push(test3);

  return {
    category: 'File Operations',
    tests
  };
}

// Test 4: Statistics & Analytics
async function testStatistics() {
  console.log('\n📊 Testing Statistics & Analytics...');

  const tests = [];

  // Global statistics
  queryLogs.length = 0;
  const test1 = await measureTime('Calculate Global Statistics', async () => {
    const [
      totalTheses,
      totalViews,
      totalDownloads,
      byYear,
      byDepartment,
      byMethod
    ] = await Promise.all([
      prisma.thesis.count({ where: { status: 'APPROVED' } }),
      prisma.thesis.aggregate({
        where: { status: 'APPROVED' },
        _sum: { viewCount: true, downloadCount: true }
      }),
      prisma.thesis.aggregate({
        where: { status: 'APPROVED' },
        _sum: { downloadCount: true }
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
      })
    ]);

    return {
      totalTheses,
      totalViews,
      totalDownloads,
      byYear,
      byDepartment,
      byMethod
    };
  });
  tests.push(test1);
  const statsQueries = [...queryLogs];

  // Statistics logs performance
  const test2 = await measureTime('Query Statistics Logs (Last 30 days)', async () => {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    return await prisma.statisticsLog.findMany({
      where: {
        createdAt: {
          gte: thirtyDaysAgo
        }
      },
      include: {
        thesis: {
          select: {
            title: true
          }
        }
      },
      take: 100
    });
  });
  tests.push(test2);

  return {
    category: 'Statistics & Analytics',
    tests,
    queryCount: statsQueries.length
  };
}

// Test 5: Lecturer Operations
async function testLecturerOperations() {
  console.log('\n👨‍🏫 Testing Lecturer Operations...');

  const tests = [];

  // List lecturers with department
  queryLogs.length = 0;
  const test1 = await measureTime('List Lecturers with Departments', async () => {
    return await prisma.lecturer.findMany({
      where: { isActive: true },
      include: {
        department: {
          select: {
            name: true
          }
        }
      },
      orderBy: { name: 'asc' },
      take: 10
    });
  });
  tests.push(test1);
  const lecturerQueries = [...queryLogs];

  // Count lecturer references in theses
  const test2 = await measureTime('Check Lecturer References in Theses', async () => {
    const lecturer = await prisma.lecturer.findFirst();
    if (!lecturer) return 0;

    return await prisma.thesis.count({
      where: {
        OR: [
          { advisor1Id: lecturer.id },
          { advisor2Id: lecturer.id },
          { examiner1Id: lecturer.id },
          { examiner2Id: lecturer.id },
          { examiner3Id: lecturer.id }
        ]
      }
    });
  });
  tests.push(test2);

  return {
    category: 'Lecturer Operations',
    tests,
    queryCount: lecturerQueries.length
  };
}

// Test 6: Complex Queries (Homepage)
async function testHomepageQueries() {
  console.log('\n🏠 Testing Homepage Complex Queries...');

  queryLogs.length = 0;
  const test = await measureTime('Homepage Data Loading (All Queries)', async () => {
    const [
      totalTheses,
      statsAggregate,
      faculties,
      departmentGroups,
      recentTheses,
      mostViewed,
      methodGroups,
      yearGroups
    ] = await Promise.all([
      prisma.thesis.count({ where: { status: 'APPROVED' } }),
      prisma.thesis.aggregate({
        where: { status: 'APPROVED' },
        _sum: {
          viewCount: true,
          downloadCount: true
        }
      }),
      prisma.faculty.findMany({
        orderBy: { name: 'asc' },
        include: {
          departments: {
            select: {
              id: true,
              name: true
            }
          }
        }
      }),
      prisma.thesis.groupBy({
        by: ['departmentId'],
        where: { status: 'APPROVED' },
        _count: { _all: true }
      }),
      prisma.thesis.findMany({
        where: { status: 'APPROVED' },
        include: {
          submitter: { select: { name: true, username: true } },
          department: { select: { name: true } },
          advisor1: { select: { name: true, displayName: true } },
          advisor2: { select: { name: true, displayName: true } },
          files: {
            select: { id: true, fileType: true, accessLevel: true },
            orderBy: { sequenceOrder: 'asc' }
          }
        },
        orderBy: { publishedAt: 'desc' },
        take: 6
      }),
      prisma.thesis.findMany({
        where: { status: 'APPROVED' },
        include: {
          submitter: { select: { name: true, username: true } },
          department: { select: { name: true } },
          advisor1: { select: { name: true, displayName: true } },
          advisor2: { select: { name: true, displayName: true } }
        },
        orderBy: [
          { viewCount: 'desc' },
          { publishedAt: 'desc' }
        ],
        take: 6
      }),
      prisma.thesis.groupBy({
        by: ['researchMethod'],
        where: { status: 'APPROVED', researchMethod: { not: null } },
        _count: { _all: true }
      }),
      prisma.thesis.groupBy({
        by: ['graduationYear'],
        where: { status: 'APPROVED' },
        _count: { _all: true },
        orderBy: { graduationYear: 'desc' },
        take: 6
      })
    ]);

    return {
      totalTheses,
      statsAggregate,
      faculties,
      departmentGroups,
      recentTheses: recentTheses.length,
      mostViewed: mostViewed.length,
      methodGroups: methodGroups.length,
      yearGroups: yearGroups.length
    };
  });

  const homepageQueries = [...queryLogs];

  return {
    category: 'Homepage Loading',
    test,
    queryCount: homepageQueries.length,
    queries: homepageQueries
  };
}

// Test 7: Bulk Operations Simulation
async function testBulkOperations() {
  console.log('\n🔄 Testing Bulk Operations (Simulated)...');

  const tests = [];

  // Simulate bulk status check
  const test1 = await measureTime('Check 50 Theses Status (Bulk Read)', async () => {
    return await prisma.thesis.findMany({
      select: {
        id: true,
        status: true,
        title: true
      },
      take: 50
    });
  });
  tests.push(test1);

  // Simulate fetching multiple thesis details
  const test2 = await measureTime('Get 10 Thesis Full Details (with relations)', async () => {
    return await prisma.thesis.findMany({
      include: {
        department: {
          include: {
            faculty: true
          }
        },
        submitter: true,
        advisor1: true,
        advisor2: true,
        examiner1: true,
        examiner2: true,
        examiner3: true,
        files: true
      },
      take: 10
    });
  });
  tests.push(test2);

  return {
    category: 'Bulk Operations',
    tests
  };
}

// Test 8: Index Usage Analysis
async function analyzeIndexUsage() {
  console.log('\n🔎 Analyzing Index Usage...');

  const indexTests = [];

  // Test query with status index
  const test1 = await measureTime('Query using status index', async () => {
    return await prisma.thesis.findMany({
      where: { status: 'APPROVED' },
      select: { id: true, status: true },
      take: 100
    });
  });
  indexTests.push(test1);

  // Test query with graduationYear index
  const test2 = await measureTime('Query using graduationYear index', async () => {
    return await prisma.thesis.findMany({
      where: { graduationYear: 2023 },
      select: { id: true, graduationYear: true },
      take: 100
    });
  });
  indexTests.push(test2);

  // Test query with departmentId index
  const test3 = await measureTime('Query using departmentId index', async () => {
    const dept = await prisma.department.findFirst();
    if (!dept) return [];

    return await prisma.thesis.findMany({
      where: { departmentId: dept.id },
      select: { id: true, departmentId: true },
      take: 100
    });
  });
  indexTests.push(test3);

  // Test query with publishedAt index
  const test4 = await measureTime('Query using publishedAt index', async () => {
    return await prisma.thesis.findMany({
      where: {
        publishedAt: {
          not: null
        }
      },
      orderBy: { publishedAt: 'desc' },
      select: { id: true, publishedAt: true },
      take: 100
    });
  });
  indexTests.push(test4);

  return {
    category: 'Index Usage',
    tests: indexTests
  };
}

// Main Test Runner
async function runAllTests() {
  console.log('🚀 Starting Performance Test Suite for Thesis Repository\n');
  console.log('='.repeat(60));

  const startTime = performance.now();

  try {
    // Run all tests
    const results = await Promise.all([
      testThesisListing(),
      testSearchFunctionality(),
      testFileOperations(),
      testStatistics(),
      testLecturerOperations(),
      testHomepageQueries(),
      testBulkOperations(),
      analyzeIndexUsage()
    ]);

    const endTime = performance.now();
    const totalDuration = endTime - startTime;

    // Compile results
    console.log('\n' + '='.repeat(60));
    console.log('📊 PERFORMANCE TEST RESULTS');
    console.log('='.repeat(60));

    results.forEach(result => {
      console.log(`\n${result.category}:`);

      if (result.tests) {
        result.tests.forEach(test => {
          const status = test.duration < 100 ? '✅' : test.duration < 500 ? '⚠️' : '❌';
          console.log(`  ${status} ${test.name}: ${formatDuration(test.duration)}`);
        });
      }

      if (result.test) {
        const status = result.test.duration < 200 ? '✅' : result.test.duration < 1000 ? '⚠️' : '❌';
        console.log(`  ${status} ${result.test.name}: ${formatDuration(result.test.duration)}`);
      }

      if (result.queryCount !== undefined) {
        console.log(`  📝 Query Count: ${result.queryCount}`);
      }

      if (result.nPlusOneCheck) {
        console.log(`  ⚠️  Potential N+1 Query Problem Detected!`);
      }
    });

    console.log('\n' + '='.repeat(60));
    console.log(`⏱️  Total Test Duration: ${formatDuration(totalDuration)}`);
    console.log('='.repeat(60));

    // Generate recommendations
    console.log('\n💡 RECOMMENDATIONS:\n');

    const slowTests = [];
    results.forEach(result => {
      if (result.tests) {
        result.tests.forEach(test => {
          if (test.duration > 500) {
            slowTests.push({ category: result.category, ...test });
          }
        });
      }
      if (result.test && result.test.duration > 500) {
        slowTests.push({ category: result.category, ...result.test });
      }
    });

    if (slowTests.length > 0) {
      console.log('⚠️  Slow Queries Detected (>500ms):');
      slowTests.forEach(test => {
        console.log(`   - ${test.category}: ${test.name} (${formatDuration(test.duration)})`);
      });
      console.log('   Recommendation: Consider adding database indexes or query optimization\n');
    }

    // Check for N+1 problems
    const nPlusOneIssues = results.filter(r => r.nPlusOneCheck);
    if (nPlusOneIssues.length > 0) {
      console.log('⚠️  Potential N+1 Query Problems:');
      nPlusOneIssues.forEach(issue => {
        console.log(`   - ${issue.category}: ${issue.queryCount} queries executed`);
      });
      console.log('   Recommendation: Use Prisma include/select to eager load relations\n');
    }

    // Homepage optimization
    const homepageResult = results.find(r => r.category === 'Homepage Loading');
    if (homepageResult && homepageResult.queryCount > 10) {
      console.log('⚠️  Homepage Loading:');
      console.log(`   - ${homepageResult.queryCount} queries executed`);
      console.log('   Recommendation: Implement caching for homepage data\n');
    }

    console.log('✅ Performance testing completed successfully!\n');

  } catch (error) {
    console.error('❌ Error during performance testing:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Run the tests
runAllTests();
