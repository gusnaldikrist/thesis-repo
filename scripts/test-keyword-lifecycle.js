/**
 * COMPREHENSIVE TESTING SCRIPT
 * Task 7: Keyword Lifecycle Analysis
 *
 * This script validates:
 * 1. Data accuracy between database and UI calculations
 * 2. Lifecycle phase classification logic
 * 3. Edge cases and error handling
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// ANSI color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m'
};

const testResults = {
  passed: 0,
  failed: 0,
  total: 0,
  details: []
};

function logSection(title) {
  console.log(`\n${colors.bright}${colors.cyan}${'='.repeat(80)}${colors.reset}`);
  console.log(`${colors.bright}${colors.cyan}${title}${colors.reset}`);
  console.log(`${colors.bright}${colors.cyan}${'='.repeat(80)}${colors.reset}\n`);
}

function logPass(message) {
  console.log(`${colors.green}✅ PASS${colors.reset}: ${message}`);
}

function logFail(message, details = '') {
  console.log(`${colors.red}❌ FAIL${colors.reset}: ${message}`);
  if (details) {
    console.log(`   ${colors.yellow}Details: ${details}${colors.reset}`);
  }
}

function logInfo(message) {
  console.log(`${colors.blue}ℹ️  INFO${colors.reset}: ${message}`);
}

function logWarning(message) {
  console.log(`${colors.yellow}⚠️  WARN${colors.reset}: ${message}`);
}

function recordTest(testName, passed, details = '') {
  testResults.total++;
  if (passed) {
    testResults.passed++;
    logPass(testName);
  } else {
    testResults.failed++;
    logFail(testName, details);
  }
  testResults.details.push({
    test: testName,
    status: passed ? 'PASS' : 'FAIL',
    details
  });
}

/**
 * Get keyword statistics from database
 */
async function getKeywordDataFromDB(keyword) {
  const theses = await prisma.thesis.findMany({
    where: {
      OR: [
        { keywords: { contains: keyword, mode: 'insensitive' } },
        { keywordsEn: { contains: keyword, mode: 'insensitive' } }
      ],
      status: 'APPROVED',
      graduationYear: { not: null }
    },
    select: {
      graduationYear: true
    }
  });

  // Group by year
  const yearCounts = {};
  theses.forEach(thesis => {
    const year = thesis.graduationYear;
    yearCounts[year] = (yearCounts[year] || 0) + 1;
  });

  // Convert to sorted array
  const lifecycleData = Object.entries(yearCounts)
    .map(([year, count]) => ({ year: parseInt(year), count }))
    .sort((a, b) => a.year - b.year);

  return {
    lifecycleData,
    totalMatches: theses.length
  };
}

/**
 * Simulate lifecycle analysis calculation (same as frontend)
 */
function calculateLifecycleMetrics(lifecycleData) {
  if (!lifecycleData || lifecycleData.length === 0) {
    return null;
  }

  const firstYear = lifecycleData[0].year;
  const lastYear = lifecycleData[lifecycleData.length - 1].year;
  const peakYear = lifecycleData.reduce((max, curr) =>
    curr.count > max.count ? curr : max
  ).year;

  const totalYears = lastYear - firstYear + 1;
  const activeYears = lifecycleData.filter(d => d.count > 0).length;
  const totalPublications = lifecycleData.reduce((sum, d) => sum + d.count, 0);

  // Calculate growth rate
  const recentYears = lifecycleData.slice(-3);
  const olderYears = lifecycleData.slice(0, Math.min(3, lifecycleData.length - 3));

  const recentAvg = recentYears.length > 0
    ? recentYears.reduce((sum, d) => sum + d.count, 0) / recentYears.length
    : 0;
  const olderAvg = olderYears.length > 0
    ? olderYears.reduce((sum, d) => sum + d.count, 0) / olderYears.length
    : 0;

  const growthRate = olderAvg > 0
    ? ((recentAvg - olderAvg) / olderAvg) * 100
    : 0;

  // Determine lifecycle phase
  let phase = '';
  const yearsSincePeak = lastYear - peakYear;
  const currentYear = new Date().getFullYear();
  const yearsFromNow = currentYear - lastYear;

  if (lifecycleData.length === 1) {
    phase = 'Emerging';
  } else if (growthRate > 20) {
    phase = 'Growing';
  } else if (peakYear === lastYear || yearsSincePeak <= 2) {
    phase = 'Peak';
  } else if (growthRate < -20 || yearsFromNow > 3) {
    phase = 'Declining';
  } else {
    phase = 'Mature';
  }

  return {
    phase,
    firstYear,
    lastYear,
    peakYear,
    totalYears,
    activeYears,
    totalPublications,
    growthRate: growthRate.toFixed(1),
    recentAvg: recentAvg.toFixed(1),
    olderAvg: olderAvg.toFixed(1)
  };
}

/**
 * TEST 1: Data Accuracy Validation
 */
async function test1_DataAccuracy(keyword) {
  logSection('TEST 1: DATA ACCURACY VALIDATION');

  logInfo(`Testing keyword: "${keyword}"`);

  // Get data from database
  const dbData = await getKeywordDataFromDB(keyword);
  logInfo(`Database query complete: ${dbData.totalMatches} theses found`);

  if (dbData.totalMatches === 0) {
    logWarning(`No data found for keyword "${keyword}". Skipping Test 1.`);
    return;
  }

  console.log('\n📊 Database Results:');
  console.log(`   Total Matches: ${dbData.totalMatches}`);
  console.log(`   Lifecycle Data Points: ${dbData.lifecycleData.length}`);
  console.log('\n   Year-by-Year Breakdown:');
  dbData.lifecycleData.forEach(d => {
    console.log(`     ${d.year}: ${d.count} theses`);
  });

  // Calculate metrics
  const metrics = calculateLifecycleMetrics(dbData.lifecycleData);

  console.log('\n📈 Calculated Metrics:');
  console.log(`   Lifecycle Phase: ${metrics.phase}`);
  console.log(`   First Year: ${metrics.firstYear}`);
  console.log(`   Peak Year: ${metrics.peakYear}`);
  console.log(`   Total Publications: ${metrics.totalPublications}`);
  console.log(`   Growth Rate: ${metrics.growthRate}%`);
  console.log(`   Active Years: ${metrics.activeYears} of ${metrics.totalYears}`);
  console.log(`   Recent Average: ${metrics.recentAvg}`);
  console.log(`   Older Average: ${metrics.olderAvg}`);

  // Validation tests
  console.log('\n🔍 Running Validation Tests:\n');

  // Test 1.1: Total matches consistency
  recordTest(
    'Total publications matches database count',
    metrics.totalPublications === dbData.totalMatches,
    `Expected: ${dbData.totalMatches}, Got: ${metrics.totalPublications}`
  );

  // Test 1.2: First year accuracy
  const expectedFirstYear = dbData.lifecycleData[0].year;
  recordTest(
    'First year matches earliest data point',
    metrics.firstYear === expectedFirstYear,
    `Expected: ${expectedFirstYear}, Got: ${metrics.firstYear}`
  );

  // Test 1.3: Peak year accuracy
  const expectedPeakYear = dbData.lifecycleData.reduce((max, curr) =>
    curr.count > max.count ? curr : max
  ).year;
  recordTest(
    'Peak year matches year with highest count',
    metrics.peakYear === expectedPeakYear,
    `Expected: ${expectedPeakYear}, Got: ${metrics.peakYear}`
  );

  // Test 1.4: Active years calculation
  const expectedActiveYears = dbData.lifecycleData.filter(d => d.count > 0).length;
  recordTest(
    'Active years count is correct',
    metrics.activeYears === expectedActiveYears,
    `Expected: ${expectedActiveYears}, Got: ${metrics.activeYears}`
  );

  // Test 1.5: Total years span
  const expectedTotalYears = dbData.lifecycleData[dbData.lifecycleData.length - 1].year - dbData.lifecycleData[0].year + 1;
  recordTest(
    'Total years span is correct',
    metrics.totalYears === expectedTotalYears,
    `Expected: ${expectedTotalYears}, Got: ${metrics.totalYears}`
  );

  return { dbData, metrics };
}

/**
 * TEST 2: Lifecycle Phase Classification
 */
async function test2_PhaseClassification() {
  logSection('TEST 2: LIFECYCLE PHASE CLASSIFICATION LOGIC');

  // Test different scenarios
  const scenarios = [
    {
      name: 'Single year data (should be Emerging)',
      data: [{ year: 2020, count: 5 }],
      expectedPhase: 'Emerging'
    },
    {
      name: 'High growth rate (should be Growing)',
      data: [
        { year: 2018, count: 2 },
        { year: 2019, count: 3 },
        { year: 2020, count: 5 },
        { year: 2021, count: 8 },
        { year: 2022, count: 12 }
      ],
      expectedPhase: 'Growing'
    },
    {
      name: 'Peak at most recent year (should be Peak)',
      data: [
        { year: 2019, count: 5 },
        { year: 2020, count: 7 },
        { year: 2021, count: 8 },
        { year: 2022, count: 12 }
      ],
      expectedPhase: 'Peak'
    },
    {
      name: 'Declining trend (should be Declining)',
      data: [
        { year: 2018, count: 12 },
        { year: 2019, count: 8 },
        { year: 2020, count: 5 },
        { year: 2021, count: 3 },
        { year: 2022, count: 2 }
      ],
      expectedPhase: 'Declining'
    }
  ];

  for (const scenario of scenarios) {
    const metrics = calculateLifecycleMetrics(scenario.data);
    const passed = metrics.phase === scenario.expectedPhase;

    recordTest(
      scenario.name,
      passed,
      `Expected: ${scenario.expectedPhase}, Got: ${metrics.phase} (Growth: ${metrics.growthRate}%)`
    );
  }
}

/**
 * TEST 3: Edge Cases
 */
async function test3_EdgeCases() {
  logSection('TEST 3: EDGE CASES AND ERROR HANDLING');

  // Test 3.1: Empty data
  const emptyResult = calculateLifecycleMetrics([]);
  recordTest(
    'Empty data returns null',
    emptyResult === null,
    `Expected: null, Got: ${JSON.stringify(emptyResult)}`
  );

  // Test 3.2: Undefined data
  const undefinedResult = calculateLifecycleMetrics(undefined);
  recordTest(
    'Undefined data returns null',
    undefinedResult === null,
    `Expected: null, Got: ${JSON.stringify(undefinedResult)}`
  );

  // Test 3.3: Data with gaps
  const gapData = [
    { year: 2018, count: 5 },
    { year: 2020, count: 7 }, // 2019 missing
    { year: 2022, count: 3 }  // 2021 missing
  ];
  const gapMetrics = calculateLifecycleMetrics(gapData);
  const expectedActiveYears = 3;
  const expectedTotalYears = 5; // 2018 to 2022 = 5 years

  recordTest(
    'Data with gaps calculates active years correctly',
    gapMetrics.activeYears === expectedActiveYears,
    `Expected: ${expectedActiveYears}, Got: ${gapMetrics.activeYears}`
  );

  recordTest(
    'Data with gaps calculates total years correctly',
    gapMetrics.totalYears === expectedTotalYears,
    `Expected: ${expectedTotalYears}, Got: ${gapMetrics.totalYears}`
  );

  // Test 3.4: Very old data (should be declining)
  const currentYear = new Date().getFullYear();
  const oldData = [
    { year: 2015, count: 10 },
    { year: 2016, count: 12 },
    { year: 2017, count: 8 },
    { year: 2018, count: 5 }
  ];
  const oldMetrics = calculateLifecycleMetrics(oldData);

  recordTest(
    'Very old data (>3 years) classified as Declining',
    oldMetrics.phase === 'Declining',
    `Expected: Declining, Got: ${oldMetrics.phase}`
  );
}

/**
 * TEST 4: Get sample keywords from database
 */
async function test4_GetSampleKeywords() {
  logSection('TEST 4: SAMPLE KEYWORDS DISCOVERY');

  logInfo('Finding keywords with most data for manual testing...\n');

  // Get all approved theses with keywords
  const theses = await prisma.thesis.findMany({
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
      graduationYear: true
    }
  });

  // Extract and count keywords
  const keywordCounts = {};
  theses.forEach(thesis => {
    const allKeywords = [
      ...(thesis.keywords ? thesis.keywords.split(/[,;]/).map(k => k.trim()) : []),
      ...(thesis.keywordsEn ? thesis.keywordsEn.split(/[,;]/).map(k => k.trim()) : [])
    ];

    allKeywords.forEach(keyword => {
      if (keyword) {
        const normalized = keyword.toLowerCase();
        keywordCounts[normalized] = (keywordCounts[normalized] || 0) + 1;
      }
    });
  });

  // Sort by count
  const sortedKeywords = Object.entries(keywordCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  console.log('📋 Top 10 Keywords for Testing:\n');
  sortedKeywords.forEach(([keyword, count], index) => {
    console.log(`   ${index + 1}. "${keyword}" - ${count} occurrences`);
  });

  console.log(`\n${colors.bright}${colors.magenta}MANUAL TEST INSTRUCTIONS:${colors.reset}`);
  console.log(`
1. Open browser and navigate to the statistics page
2. Open browser console (F12 → Console)
3. Pick one of the keywords above (preferably with >5 occurrences)
4. In the Keyword Lifecycle section:
   - Enter the keyword in the search box
   - Click "Analisis Lifecycle" button
5. Compare the console output with the calculations above
6. Verify all metrics match the expected values
  `);

  return sortedKeywords;
}

/**
 * Generate Final Report
 */
function generateReport() {
  logSection('TEST SUMMARY REPORT');

  const passRate = testResults.total > 0
    ? ((testResults.passed / testResults.total) * 100).toFixed(1)
    : 0;

  console.log(`${colors.bright}Total Tests Run: ${testResults.total}${colors.reset}`);
  console.log(`${colors.green}✅ Passed: ${testResults.passed}${colors.reset}`);
  console.log(`${colors.red}❌ Failed: ${testResults.failed}${colors.reset}`);
  console.log(`${colors.cyan}Pass Rate: ${passRate}%${colors.reset}\n`);

  if (testResults.failed > 0) {
    console.log(`${colors.red}${colors.bright}FAILED TESTS:${colors.reset}\n`);
    testResults.details
      .filter(t => t.status === 'FAIL')
      .forEach(t => {
        console.log(`❌ ${t.test}`);
        if (t.details) {
          console.log(`   ${t.details}\n`);
        }
      });
  }

  const overallStatus = testResults.failed === 0 ? 'PASS' : 'FAIL';
  const statusColor = overallStatus === 'PASS' ? colors.green : colors.red;

  console.log(`\n${colors.bright}${statusColor}${'='.repeat(80)}${colors.reset}`);
  console.log(`${colors.bright}${statusColor}OVERALL STATUS: ${overallStatus}${colors.reset}`);
  console.log(`${colors.bright}${statusColor}${'='.repeat(80)}${colors.reset}\n`);

  return {
    total: testResults.total,
    passed: testResults.passed,
    failed: testResults.failed,
    passRate: passRate,
    status: overallStatus
  };
}

/**
 * Main test runner
 */
async function runAllTests() {
  console.log(`${colors.bright}${colors.magenta}
╔════════════════════════════════════════════════════════════════════════════╗
║                                                                            ║
║           COMPREHENSIVE TESTING & VALIDATION SUITE                         ║
║           Task 7: Keyword Lifecycle Analysis                               ║
║                                                                            ║
╚════════════════════════════════════════════════════════════════════════════╝
${colors.reset}`);

  try {
    // First, discover sample keywords
    const sampleKeywords = await test4_GetSampleKeywords();

    if (sampleKeywords.length === 0) {
      logWarning('No keywords found in database. Please add some thesis data first.');
      return;
    }

    // Use the top keyword for testing
    const testKeyword = sampleKeywords[0][0];

    // Run Test 1: Data Accuracy
    await test1_DataAccuracy(testKeyword);

    // Run Test 2: Phase Classification
    await test2_PhaseClassification();

    // Run Test 3: Edge Cases
    await test3_EdgeCases();

    // Generate final report
    const report = generateReport();

    // Save report to file
    const reportContent = JSON.stringify({
      timestamp: new Date().toISOString(),
      testKeyword,
      summary: report,
      details: testResults.details
    }, null, 2);

    const fs = await import('fs');
    fs.writeFileSync('test-keyword-lifecycle-report.json', reportContent);
    logInfo('Detailed test report saved to: test-keyword-lifecycle-report.json');

  } catch (error) {
    console.error(`${colors.red}❌ Test execution failed:${colors.reset}`, error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run tests
runAllTests().catch(console.error);
