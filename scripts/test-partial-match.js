/**
 * TEST 2: PARTIAL MATCH SEARCH VALIDATION
 * Task 7: Keyword Lifecycle Analysis
 *
 * This script validates that partial keyword search works correctly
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
 * Search for keyword in database (simulates API call)
 */
async function searchKeyword(searchTerm) {
  const theses = await prisma.thesis.findMany({
    where: {
      OR: [
        { keywords: { contains: searchTerm, mode: 'insensitive' } },
        { keywordsEn: { contains: searchTerm, mode: 'insensitive' } }
      ],
      status: 'APPROVED',
      graduationYear: { not: null }
    },
    select: {
      id: true,
      keywords: true,
      keywordsEn: true,
      graduationYear: true
    }
  });

  return {
    found: theses.length > 0,
    count: theses.length,
    matches: theses.map(t => ({
      keywords: t.keywords,
      keywordsEn: t.keywordsEn,
      year: t.graduationYear
    }))
  };
}

/**
 * Get multi-word keywords from database
 */
async function getMultiWordKeywords() {
  logInfo('Discovering multi-word keywords from database...\n');

  const theses = await prisma.thesis.findMany({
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

  const multiWordKeywords = new Set();

  theses.forEach(thesis => {
    const allKeywords = [
      ...(thesis.keywords ? thesis.keywords.split(/[,;]/).map(k => k.trim()) : []),
      ...(thesis.keywordsEn ? thesis.keywordsEn.split(/[,;]/).map(k => k.trim()) : [])
    ];

    allKeywords.forEach(keyword => {
      // Only include keywords with 2+ words
      if (keyword && keyword.includes(' ')) {
        multiWordKeywords.add(keyword.toLowerCase());
      }
    });
  });

  return Array.from(multiWordKeywords);
}

/**
 * Extract words from a keyword
 */
function extractWords(keyword) {
  return keyword.split(/\s+/).filter(w => w.length > 0);
}

/**
 * TEST 2: Partial Match Search
 */
async function test_PartialMatchSearch() {
  logSection('TEST 2: PARTIAL MATCH SEARCH VALIDATION');

  // Get multi-word keywords
  const multiWordKeywords = await getMultiWordKeywords();

  if (multiWordKeywords.length === 0) {
    logWarning('No multi-word keywords found in database. Cannot test partial matching.');
    return;
  }

  console.log(`📋 Found ${multiWordKeywords.length} multi-word keywords in database\n`);

  // Select top 5 for testing
  const testKeywords = multiWordKeywords.slice(0, 5);

  console.log('🎯 Selected keywords for testing:\n');
  testKeywords.forEach((kw, idx) => {
    const words = extractWords(kw);
    console.log(`   ${idx + 1}. "${kw}" (${words.length} words: ${words.join(', ')})`);
  });

  console.log('\n');

  // Test each keyword
  for (const keyword of testKeywords) {
    const words = extractWords(keyword);

    logSection(`Testing: "${keyword}"`);

    // Test 1: Full keyword match
    console.log(`\n${colors.bright}Test 1: Full Keyword Match${colors.reset}`);
    const fullResult = await searchKeyword(keyword);
    console.log(`   Search term: "${keyword}"`);
    console.log(`   Found: ${fullResult.found} (${fullResult.count} theses)`);

    recordTest(
      `Full match: "${keyword}"`,
      fullResult.found,
      `Expected: Found, Actual: ${fullResult.found ? 'Found' : 'Not Found'} (${fullResult.count} matches)`
    );

    if (fullResult.found) {
      console.log(`   ${colors.green}Sample matches:${colors.reset}`);
      fullResult.matches.slice(0, 2).forEach(m => {
        console.log(`     - ID: keywords="${m.keywords || 'N/A'}", keywordsEn="${m.keywordsEn || 'N/A'}", year=${m.year}`);
      });
    }

    // Test 2: First word only
    if (words.length >= 2) {
      console.log(`\n${colors.bright}Test 2: First Word Only${colors.reset}`);
      const firstWord = words[0];
      const firstWordResult = await searchKeyword(firstWord);
      console.log(`   Search term: "${firstWord}"`);
      console.log(`   Found: ${firstWordResult.found} (${firstWordResult.count} theses)`);

      recordTest(
        `Partial match (first word): "${firstWord}" from "${keyword}"`,
        firstWordResult.found,
        `Expected: Found, Actual: ${firstWordResult.found ? 'Found' : 'Not Found'} (${firstWordResult.count} matches)`
      );

      if (firstWordResult.found) {
        // Verify that at least one match contains the original keyword
        const containsOriginal = firstWordResult.matches.some(m =>
          (m.keywords && m.keywords.toLowerCase().includes(keyword)) ||
          (m.keywordsEn && m.keywordsEn.toLowerCase().includes(keyword))
        );
        console.log(`   ${colors.cyan}Contains original keyword: ${containsOriginal ? 'Yes ✓' : 'No (might match other keywords)'}${colors.reset}`);
      }
    }

    // Test 3: Last word only
    if (words.length >= 2) {
      console.log(`\n${colors.bright}Test 3: Last Word Only${colors.reset}`);
      const lastWord = words[words.length - 1];
      const lastWordResult = await searchKeyword(lastWord);
      console.log(`   Search term: "${lastWord}"`);
      console.log(`   Found: ${lastWordResult.found} (${lastWordResult.count} theses)`);

      recordTest(
        `Partial match (last word): "${lastWord}" from "${keyword}"`,
        lastWordResult.found,
        `Expected: Found, Actual: ${lastWordResult.found ? 'Found' : 'Not Found'} (${lastWordResult.count} matches)`
      );

      if (lastWordResult.found) {
        const containsOriginal = lastWordResult.matches.some(m =>
          (m.keywords && m.keywords.toLowerCase().includes(keyword)) ||
          (m.keywordsEn && m.keywordsEn.toLowerCase().includes(keyword))
        );
        console.log(`   ${colors.cyan}Contains original keyword: ${containsOriginal ? 'Yes ✓' : 'No (might match other keywords)'}${colors.reset}`);
      }
    }

    // Test 4: Middle word (if 3+ words)
    if (words.length >= 3) {
      console.log(`\n${colors.bright}Test 4: Middle Word Only${colors.reset}`);
      const middleWord = words[1];
      const middleWordResult = await searchKeyword(middleWord);
      console.log(`   Search term: "${middleWord}"`);
      console.log(`   Found: ${middleWordResult.found} (${middleWordResult.count} theses)`);

      recordTest(
        `Partial match (middle word): "${middleWord}" from "${keyword}"`,
        middleWordResult.found,
        `Expected: Found, Actual: ${middleWordResult.found ? 'Found' : 'Not Found'} (${middleWordResult.count} matches)`
      );
    }

    // Test 5: Partial word (first 4+ chars if word is long enough)
    const longestWord = words.reduce((a, b) => a.length > b.length ? a : b);
    if (longestWord.length >= 6) {
      console.log(`\n${colors.bright}Test 5: Partial Word (Substring)${colors.reset}`);
      const partialWord = longestWord.substring(0, 4);
      const partialResult = await searchKeyword(partialWord);
      console.log(`   Search term: "${partialWord}" (from "${longestWord}")`);
      console.log(`   Found: ${partialResult.found} (${partialResult.count} theses)`);

      recordTest(
        `Substring match: "${partialWord}" from "${longestWord}"`,
        partialResult.found,
        `Expected: Found, Actual: ${partialResult.found ? 'Found' : 'Not Found'} (${partialResult.count} matches)`
      );
    }

    console.log('\n');
  }
}

/**
 * TEST 3: Edge Cases for Partial Match
 */
async function test_EdgeCases() {
  logSection('TEST 3: EDGE CASES FOR PARTIAL MATCH');

  // Test 3.1: Case sensitivity
  console.log(`\n${colors.bright}Test 3.1: Case Sensitivity${colors.reset}`);

  const testCases = [
    { search: 'komunikasi', description: 'lowercase' },
    { search: 'Komunikasi', description: 'Title Case' },
    { search: 'KOMUNIKASI', description: 'UPPERCASE' },
    { search: 'KoMuNiKaSi', description: 'MiXeD CaSe' }
  ];

  for (const testCase of testCases) {
    const result = await searchKeyword(testCase.search);
    console.log(`   "${testCase.search}" (${testCase.description}): ${result.found ? 'Found' : 'Not Found'} (${result.count} matches)`);
  }

  // All should return same results (case-insensitive)
  const results = await Promise.all(testCases.map(tc => searchKeyword(tc.search)));
  const counts = results.map(r => r.count);
  const allSame = counts.every(c => c === counts[0]);

  recordTest(
    'Case-insensitive search works correctly',
    allSame,
    `Counts: ${counts.join(', ')} - ${allSame ? 'All same ✓' : 'Different counts ✗'}`
  );

  // Test 3.2: Special characters
  console.log(`\n${colors.bright}Test 3.2: Keywords with Special Characters${colors.reset}`);

  const specialCharTests = [
    'komunikasi',  // normal
    'komunikasi.', // with period
    'komunikasi,', // with comma
  ];

  for (const search of specialCharTests) {
    const result = await searchKeyword(search);
    console.log(`   "${search}": ${result.found ? 'Found' : 'Not Found'} (${result.count} matches)`);
  }

  // Test 3.3: Very short search terms
  console.log(`\n${colors.bright}Test 3.3: Very Short Search Terms${colors.reset}`);

  const shortTerms = ['a', 'an', 'di', 'ke'];

  for (const term of shortTerms) {
    const result = await searchKeyword(term);
    console.log(`   "${term}": ${result.found ? 'Found' : 'Not Found'} (${result.count} matches)`);
    if (result.count > 10) {
      console.log(`      ${colors.yellow}⚠️  Warning: Very short terms may match too many results${colors.reset}`);
    }
  }

  // Test 3.4: Empty and whitespace
  console.log(`\n${colors.bright}Test 3.4: Empty and Whitespace Handling${colors.reset}`);

  const emptyTests = [
    { search: '', description: 'empty string' },
    { search: '   ', description: 'only spaces' },
    { search: '\t', description: 'tab character' }
  ];

  for (const test of emptyTests) {
    try {
      const result = await searchKeyword(test.search);
      console.log(`   ${test.description}: ${result.found ? 'Found' : 'Not Found'} (${result.count} matches)`);

      // Empty searches should ideally return nothing or be handled gracefully
      if (result.count === 0) {
        console.log(`      ${colors.green}✓ Handled correctly (returned 0 results)${colors.reset}`);
      } else {
        console.log(`      ${colors.yellow}⚠️  Warning: Empty search returned ${result.count} results${colors.reset}`);
      }
    } catch (error) {
      console.log(`      ${colors.red}✗ Error: ${error.message}${colors.reset}`);
    }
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
║              PARTIAL MATCH SEARCH VALIDATION SUITE                         ║
║              Task 7: Keyword Lifecycle Analysis                            ║
║                                                                            ║
╚════════════════════════════════════════════════════════════════════════════╝
${colors.reset}`);

  try {
    // Run partial match tests
    await test_PartialMatchSearch();

    // Run edge case tests
    await test_EdgeCases();

    // Generate final report
    const report = generateReport();

    // Save report to file
    const reportContent = JSON.stringify({
      timestamp: new Date().toISOString(),
      testType: 'Partial Match Search',
      summary: report,
      details: testResults.details
    }, null, 2);

    const fs = await import('fs');
    fs.writeFileSync('test-partial-match-report.json', reportContent);
    logInfo('Detailed test report saved to: test-partial-match-report.json');

    console.log(`\n${colors.bright}${colors.cyan}MANUAL TESTING GUIDE:${colors.reset}`);
    console.log(`
1. Open browser: http://localhost:3000/statistics
2. Navigate to "Keyword Lifecycle Analysis" section
3. Test these search terms:

   Multi-word keywords:
   - "etnografi komunikasi" (full match)
   - "etnografi" (first word)
   - "komunikasi" (last word)

   Case sensitivity:
   - "KOMUNIKASI" (uppercase)
   - "Komunikasi" (title case)
   - "komunikasi" (lowercase)

   Partial words:
   - "komun" (should match "komunikasi")
   - "etno" (should match "etnografi")

4. Verify all searches return results (if data exists)
5. Check console for "[Lifecycle Debug]" messages
6. Compare results with this automated test output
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
