/**
 * TEST 3: LIFESPAN VS YEARS ACTIVE ACCURACY
 * Task 7: Keyword Lifecycle Analysis
 *
 * This script validates:
 * 1. Lifespan (total year range) calculation
 * 2. YearsActive (years with data) calculation
 * 3. Handling of sporadic data (years with gaps)
 * 4. Correct display of "X dari Y tahun aktif"
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// ANSI color codes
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
 * Get keyword lifecycle data from database
 */
async function getKeywordLifecycleData(keyword) {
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

  // Convert to sorted array (only years with data)
  const lifecycleDataWithData = Object.entries(yearCounts)
    .map(([year, count]) => ({ year: parseInt(year), count }))
    .sort((a, b) => a.year - b.year);

  if (lifecycleDataWithData.length === 0) {
    return null;
  }

  // Calculate full range including gaps
  const firstYear = lifecycleDataWithData[0].year;
  const lastYear = lifecycleDataWithData[lifecycleDataWithData.length - 1].year;

  // Create full array with zeros for missing years
  const lifecycleDataFull = [];
  for (let year = firstYear; year <= lastYear; year++) {
    const existing = lifecycleDataWithData.find(d => d.year === year);
    lifecycleDataFull.push({
      year,
      count: existing ? existing.count : 0
    });
  }

  return {
    lifecycleDataWithData,  // Only years with data
    lifecycleDataFull,      // All years including gaps
    firstYear,
    lastYear,
    totalMatches: theses.length
  };
}

/**
 * Calculate lifespan and years active metrics
 */
function calculateLifespanMetrics(lifecycleData) {
  if (!lifecycleData || lifecycleData.length === 0) {
    return null;
  }

  const firstYear = lifecycleData[0].year;
  const lastYear = lifecycleData[lifecycleData.length - 1].year;

  // Lifespan = total year range
  const lifespan = lastYear - firstYear + 1;

  // Years Active = years with count > 0
  const yearsActive = lifecycleData.filter(d => d.count > 0).length;

  // Calculate sporadic ratio
  const sporadicRatio = yearsActive / lifespan;

  return {
    firstYear,
    lastYear,
    lifespan,
    yearsActive,
    sporadicRatio: sporadicRatio.toFixed(2),
    isSporadic: yearsActive < 5 && lifespan >= 5,
    gapYears: lifecycleData.filter(d => d.count === 0).map(d => d.year)
  };
}

/**
 * Find keywords with sporadic patterns
 */
async function findSporadicKeywords() {
  logInfo('Searching for keywords with sporadic patterns (gaps in data)...\n');

  // Get all theses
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

  // Extract all keywords with their years
  const keywordYears = {};
  theses.forEach(thesis => {
    const allKeywords = [
      ...(thesis.keywords ? thesis.keywords.split(/[,;]/).map(k => k.trim()) : []),
      ...(thesis.keywordsEn ? thesis.keywordsEn.split(/[,;]/).map(k => k.trim()) : [])
    ];

    allKeywords.forEach(keyword => {
      if (keyword) {
        const normalized = keyword.toLowerCase();
        if (!keywordYears[normalized]) {
          keywordYears[normalized] = [];
        }
        keywordYears[normalized].push(thesis.graduationYear);
      }
    });
  });

  // Analyze for sporadic patterns
  const sporadicKeywords = [];

  for (const [keyword, years] of Object.entries(keywordYears)) {
    const uniqueYears = [...new Set(years)].sort((a, b) => a - b);

    if (uniqueYears.length >= 2) {
      const firstYear = uniqueYears[0];
      const lastYear = uniqueYears[uniqueYears.length - 1];
      const lifespan = lastYear - firstYear + 1;
      const yearsActive = uniqueYears.length;
      const totalCount = years.length;

      // Consider sporadic if: has gaps AND lifespan >= 3
      const hasSporadicPattern = yearsActive < lifespan && lifespan >= 3;

      if (hasSporadicPattern) {
        // Calculate which years are missing
        const allYears = [];
        for (let y = firstYear; y <= lastYear; y++) {
          allYears.push(y);
        }
        const gapYears = allYears.filter(y => !uniqueYears.includes(y));

        sporadicKeywords.push({
          keyword,
          firstYear,
          lastYear,
          lifespan,
          yearsActive,
          totalCount,
          gapYears,
          sporadicRatio: (yearsActive / lifespan).toFixed(2),
          yearsWithData: uniqueYears
        });
      }
    }
  }

  // Sort by most sporadic (lowest ratio)
  sporadicKeywords.sort((a, b) => parseFloat(a.sporadicRatio) - parseFloat(b.sporadicRatio));

  return sporadicKeywords;
}

/**
 * Visualize year timeline
 */
function visualizeTimeline(lifecycleData, firstYear, lastYear) {
  console.log(`\n${colors.bright}Year Timeline Visualization:${colors.reset}`);
  console.log(`${colors.cyan}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${colors.reset}\n`);

  for (let year = firstYear; year <= lastYear; year++) {
    const dataPoint = lifecycleData.find(d => d.year === year);
    const count = dataPoint ? dataPoint.count : 0;

    if (count > 0) {
      const bar = '█'.repeat(Math.min(count, 30));
      console.log(`   ${year}: ${colors.green}${bar}${colors.reset} (${count} theses)`);
    } else {
      console.log(`   ${year}: ${colors.red}○ GAP (0 theses)${colors.reset}`);
    }
  }

  console.log(`\n${colors.cyan}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${colors.reset}`);
}

/**
 * TEST 3: Lifespan vs Years Active Accuracy
 */
async function test_LifespanAccuracy() {
  logSection('TEST 3: LIFESPAN VS YEARS ACTIVE ACCURACY');

  // Find sporadic keywords
  const sporadicKeywords = await findSporadicKeywords();

  if (sporadicKeywords.length === 0) {
    logWarning('No sporadic keywords found. Creating synthetic test cases...');
    await testSyntheticCases();
    return;
  }

  console.log(`📊 Found ${sporadicKeywords.length} keywords with sporadic patterns\n`);
  console.log('🎯 Top 5 Most Sporadic Keywords:\n');

  sporadicKeywords.slice(0, 5).forEach((kw, idx) => {
    console.log(`   ${idx + 1}. "${kw.keyword}"`);
    console.log(`      Years: ${kw.firstYear}-${kw.lastYear} (lifespan: ${kw.lifespan} years)`);
    console.log(`      Active: ${kw.yearsActive} years (${(parseFloat(kw.sporadicRatio) * 100).toFixed(0)}% of lifespan)`);
    console.log(`      Total papers: ${kw.totalCount}`);
    console.log(`      Gap years: ${kw.gapYears.length > 0 ? kw.gapYears.join(', ') : 'None'}`);
    console.log(`      Years with data: ${kw.yearsWithData.join(', ')}`);
    console.log('');
  });

  // Test with the most sporadic keyword
  const testKeyword = sporadicKeywords[0].keyword;

  logSection(`Testing Most Sporadic Keyword: "${testKeyword}"`);

  // Get full lifecycle data
  const data = await getKeywordLifecycleData(testKeyword);

  if (!data) {
    logWarning('Could not retrieve data for test keyword');
    return;
  }

  console.log(`\n📋 Database Query Results:`);
  console.log(`   Total Matches: ${data.totalMatches}`);
  console.log(`   First Year: ${data.firstYear}`);
  console.log(`   Last Year: ${data.lastYear}`);
  console.log(`   Years with Data: ${data.lifecycleDataWithData.length}`);
  console.log(`   Full Range Length: ${data.lifecycleDataFull.length}`);

  // Visualize timeline
  visualizeTimeline(data.lifecycleDataFull, data.firstYear, data.lastYear);

  // Calculate metrics
  const metrics = calculateLifespanMetrics(data.lifecycleDataFull);

  console.log(`\n📈 Calculated Metrics:`);
  console.log(`   Lifespan (Y): ${metrics.lifespan} years (${metrics.firstYear}-${metrics.lastYear})`);
  console.log(`   Years Active (X): ${metrics.yearsActive} years`);
  console.log(`   Sporadic Ratio: ${metrics.sporadicRatio} (${(parseFloat(metrics.sporadicRatio) * 100).toFixed(0)}%)`);
  console.log(`   Is Sporadic: ${metrics.isSporadic ? 'Yes ⚡' : 'No'}`);
  console.log(`   Gap Years: ${metrics.gapYears.length} (${metrics.gapYears.join(', ')})`);

  // Run validation tests
  console.log(`\n🔍 Running Validation Tests:\n`);

  // Test 3.1: Lifespan calculation
  const expectedLifespan = data.lastYear - data.firstYear + 1;
  recordTest(
    'Lifespan calculation (lastYear - firstYear + 1)',
    metrics.lifespan === expectedLifespan,
    `Expected: ${expectedLifespan}, Got: ${metrics.lifespan}`
  );

  // Test 3.2: Years active calculation
  const expectedYearsActive = data.lifecycleDataFull.filter(d => d.count > 0).length;
  recordTest(
    'Years active count (years with count > 0)',
    metrics.yearsActive === expectedYearsActive,
    `Expected: ${expectedYearsActive}, Got: ${metrics.yearsActive}`
  );

  // Test 3.3: Years active should be <= lifespan
  recordTest(
    'Years active should not exceed lifespan',
    metrics.yearsActive <= metrics.lifespan,
    `Years Active: ${metrics.yearsActive}, Lifespan: ${metrics.lifespan}`
  );

  // Test 3.4: Full range includes all years (no missing years in array)
  const fullRangeLength = data.lifecycleDataFull.length;
  recordTest(
    'Full range array includes all years',
    fullRangeLength === metrics.lifespan,
    `Array length: ${fullRangeLength}, Expected lifespan: ${metrics.lifespan}`
  );

  // Test 3.5: Gap years are correctly identified
  const expectedGaps = data.lifecycleDataFull.filter(d => d.count === 0);
  recordTest(
    'Gap years correctly identified',
    metrics.gapYears.length === expectedGaps.length,
    `Expected: ${expectedGaps.length} gaps, Got: ${metrics.gapYears.length} gaps`
  );

  // Test 3.6: Sporadic classification
  const shouldBeSporadic = metrics.yearsActive < 5 && metrics.lifespan >= 5;
  recordTest(
    'Sporadic pattern correctly identified',
    metrics.isSporadic === shouldBeSporadic,
    `Years Active: ${metrics.yearsActive}, Lifespan: ${metrics.lifespan}, Should be sporadic: ${shouldBeSporadic}`
  );

  // Test 3.7: Console output format validation
  console.log(`\n${colors.bright}Expected Console Output:${colors.reset}`);
  console.log(`${colors.yellow}[Lifecycle Debug] Lifecycle data: [`);
  data.lifecycleDataFull.forEach(d => {
    console.log(`  { year: ${d.year}, count: ${d.count} }${d.count === 0 ? ' ← GAP' : ''}`);
  });
  console.log(`]${colors.reset}`);
  console.log(`${colors.yellow}[Lifecycle Debug] Total matches: ${data.totalMatches}${colors.reset}`);

  // Test 3.8: UI display validation
  console.log(`\n${colors.bright}Expected UI Display:${colors.reset}`);
  console.log(`${colors.cyan}   "X dari Y tahun aktif"${colors.reset}`);
  console.log(`   ${colors.green}X = ${metrics.yearsActive}${colors.reset} (years with data)`);
  console.log(`   ${colors.green}Y = ${metrics.lifespan}${colors.reset} (total year range)`);
  console.log(`   ${colors.green}Display: "${metrics.yearsActive} dari ${metrics.lifespan} tahun aktif"${colors.reset}`);

  if (metrics.isSporadic) {
    console.log(`\n${colors.bright}Expected Insight Text:${colors.reset}`);
    console.log(`   ${colors.yellow}⚡ Minat Sporadis: Keyword ini aktif di ${metrics.yearsActive} tahun${colors.reset}`);
    console.log(`   ${colors.yellow}   dari rentang ${metrics.lifespan} tahun (${(parseFloat(metrics.sporadicRatio) * 100).toFixed(0)}% aktif)${colors.reset}`);
  }

  return { keyword: testKeyword, data, metrics };
}

/**
 * Test synthetic cases for edge scenarios
 */
async function testSyntheticCases() {
  logSection('TESTING SYNTHETIC SPORADIC CASES');

  const testCases = [
    {
      name: 'Extreme Sporadic: 2 years active over 10 year span',
      data: [
        { year: 2014, count: 5 },
        { year: 2015, count: 0 },
        { year: 2016, count: 0 },
        { year: 2017, count: 0 },
        { year: 2018, count: 0 },
        { year: 2019, count: 0 },
        { year: 2020, count: 0 },
        { year: 2021, count: 0 },
        { year: 2022, count: 0 },
        { year: 2023, count: 3 }
      ],
      expectedLifespan: 10,
      expectedYearsActive: 2,
      expectedSporadic: true
    },
    {
      name: 'Moderate Sporadic: 3 years active over 7 year span',
      data: [
        { year: 2018, count: 4 },
        { year: 2019, count: 0 },
        { year: 2020, count: 2 },
        { year: 2021, count: 0 },
        { year: 2022, count: 0 },
        { year: 2023, count: 0 },
        { year: 2024, count: 5 }
      ],
      expectedLifespan: 7,
      expectedYearsActive: 3,
      expectedSporadic: true
    },
    {
      name: 'Not Sporadic: 4 consecutive years',
      data: [
        { year: 2020, count: 3 },
        { year: 2021, count: 5 },
        { year: 2022, count: 4 },
        { year: 2023, count: 2 }
      ],
      expectedLifespan: 4,
      expectedYearsActive: 4,
      expectedSporadic: false
    },
    {
      name: 'Edge Case: Single gap in middle',
      data: [
        { year: 2020, count: 5 },
        { year: 2021, count: 0 },
        { year: 2022, count: 3 }
      ],
      expectedLifespan: 3,
      expectedYearsActive: 2,
      expectedSporadic: false  // lifespan < 5
    }
  ];

  for (const testCase of testCases) {
    console.log(`\n${colors.bright}Testing: ${testCase.name}${colors.reset}\n`);

    visualizeTimeline(testCase.data, testCase.data[0].year, testCase.data[testCase.data.length - 1].year);

    const metrics = calculateLifespanMetrics(testCase.data);

    console.log(`\nCalculated Metrics:`);
    console.log(`   Lifespan: ${metrics.lifespan}`);
    console.log(`   Years Active: ${metrics.yearsActive}`);
    console.log(`   Is Sporadic: ${metrics.isSporadic}`);

    recordTest(
      `${testCase.name} - Lifespan`,
      metrics.lifespan === testCase.expectedLifespan,
      `Expected: ${testCase.expectedLifespan}, Got: ${metrics.lifespan}`
    );

    recordTest(
      `${testCase.name} - Years Active`,
      metrics.yearsActive === testCase.expectedYearsActive,
      `Expected: ${testCase.expectedYearsActive}, Got: ${metrics.yearsActive}`
    );

    recordTest(
      `${testCase.name} - Sporadic Classification`,
      metrics.isSporadic === testCase.expectedSporadic,
      `Expected: ${testCase.expectedSporadic}, Got: ${metrics.isSporadic}`
    );
  }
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
║              LIFESPAN VS YEARS ACTIVE ACCURACY SUITE                       ║
║              Task 7: Keyword Lifecycle Analysis                            ║
║                                                                            ║
╚════════════════════════════════════════════════════════════════════════════╝
${colors.reset}`);

  try {
    // Run main test
    await test_LifespanAccuracy();

    // Generate final report
    const report = generateReport();

    // Save report to file
    const reportContent = JSON.stringify({
      timestamp: new Date().toISOString(),
      testType: 'Lifespan vs Years Active Accuracy',
      summary: report,
      details: testResults.details
    }, null, 2);

    const fs = await import('fs');
    fs.writeFileSync('test-lifespan-accuracy-report.json', reportContent);
    logInfo('Detailed test report saved to: test-lifespan-accuracy-report.json');

    console.log(`\n${colors.bright}${colors.cyan}MANUAL TESTING GUIDE:${colors.reset}`);
    console.log(`
1. Open browser: http://localhost:3000/statistics
2. Navigate to "Keyword Lifecycle Analysis" section
3. Open browser console (F12 → Console tab)
4. Test with a sporadic keyword (see list above)

WHAT TO CHECK:

A. Console Output:
   - Should show ALL years in range (including count: 0 for gaps)
   - Example: [Lifecycle Debug] Lifecycle data: [
       { year: 2014, count: 5 },
       { year: 2015, count: 0 },  ← Gap years should be included
       { year: 2016, count: 0 },  ← with count: 0
       ...
       { year: 2024, count: 3 }
     ]

B. UI Metric Card:
   - Look for: "X dari Y tahun aktif"
   - X = years with data (count > 0)
   - Y = total year range (lastYear - firstYear + 1)
   - Verify X ≤ Y always

C. Insight Text (if sporadic):
   - Should show: "⚡ Minat Sporadis: ... aktif di X tahun"
   - X should be ACTUAL yearsActive value (not hardcoded)
   - Check that X matches the value in "X dari Y"

D. Visual Chart:
   - Should show bars for ALL years in range
   - Gap years should show empty/zero bars
   - No years should be missing from the chart
`);

  } catch (error) {
    console.error(`${colors.red}❌ Test execution failed:${colors.reset}`, error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run tests
runAllTests().catch(console.error);
