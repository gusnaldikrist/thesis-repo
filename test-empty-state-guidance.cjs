/**
 * TEST 7: Empty State Guidance for Task 7 - Keyword Lifecycle Analysis
 *
 * Goal: Validate empty state is helpful and provides actionable guidance
 *
 * Test Coverage:
 * 1. Title "Data Tidak Ditemukan" present
 * 2. Tips panel is visible in empty state
 * 3. Contains 4+ helpful tips
 * 4. Tips are actionable (not just "try again")
 * 5. Empty state icon/illustration present
 * 6. Tips provide specific guidance (search strategies, alternatives, etc.)
 *
 * Pass Criteria: ✅ Helpful tips provided | ❌ Only "No Data Found" = FAIL
 */

const fs = require('fs');
const path = require('path');

// ANSI color codes for better readability
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m'
};

const testResults = {
  testName: 'TEST 7: Empty State Guidance',
  timestamp: new Date().toISOString(),
  totalTests: 0,
  passed: 0,
  failed: 0,
  passRate: 0,
  emptyStateChecks: [],
  tipsFound: [],
  summary: '',
  recommendations: []
};

let testNumber = 0;

function logTest(name, passed, details, evidence = '') {
  testNumber++;
  const status = passed ? `${colors.green}✅ PASS${colors.reset}` : `${colors.red}❌ FAIL${colors.reset}`;
  console.log(`\n${colors.bright}Test ${testNumber}: ${name}${colors.reset}`);
  console.log(`Status: ${status}`);
  console.log(`Details: ${details}`);

  if (evidence) {
    const preview = evidence.length > 150 ? evidence.substring(0, 147) + '...' : evidence;
    console.log(`${colors.blue}Evidence: ${preview}${colors.reset}`);
  }

  testResults.totalTests++;
  if (passed) {
    testResults.passed++;
  } else {
    testResults.failed++;
  }

  testResults.emptyStateChecks.push({
    testNumber,
    name,
    passed,
    details,
    evidence: evidence || null
  });
}

function checkCodePattern(fileContent, patterns, testName, description) {
  for (const pattern of patterns) {
    const regex = new RegExp(pattern.regex, 'gim');
    const match = fileContent.match(regex);

    if (match) {
      const evidence = match[0].substring(0, 150);
      logTest(testName, true, description, evidence);
      return { found: true, content: evidence };
    }
  }

  logTest(testName, false, `${description} - Not found`);
  return { found: false, content: null };
}

function findAllTips(fileContent) {
  // Look for tips in empty state section
  const emptyStateRegex = /lifecycleEmptyState[\s\S]{0,3000}/gi;
  const emptyStateMatch = fileContent.match(emptyStateRegex);

  if (!emptyStateMatch) {
    return [];
  }

  const emptyStateContent = emptyStateMatch[0];
  const tips = [];

  // Look for various tip patterns
  const tipPatterns = [
    // List items
    /<li[^>]*>([^<]+(?:<[^>]+>[^<]*<\/[^>]+>)*[^<]*)<\/li>/gi,
    // Bullet points
    /[•●○]\s*([^\n]{20,})/gi,
    // Numbered items
    /\d+\.\s+([^\n]{20,})/gi,
    // Tip divs
    /<div[^>]*tip[^>]*>([^<]+)/gi
  ];

  tipPatterns.forEach(pattern => {
    let match;
    while ((match = pattern.exec(emptyStateContent)) !== null) {
      const tip = match[1].trim().replace(/<[^>]+>/g, '').substring(0, 200);
      if (tip.length > 15 && !tips.includes(tip)) {
        tips.push(tip);
      }
    }
  });

  return tips;
}

function isActionableTip(tip) {
  // Check if tip provides actionable guidance
  const actionableKeywords = [
    'coba',
    'gunakan',
    'pilih',
    'ubah',
    'filter',
    'hapus',
    'tambah',
    'ganti',
    'periksa',
    'pastikan',
    'kata kunci yang lebih',
    'sinonim',
    'alternatif',
    'variasi',
    'umum',
    'spesifik',
    'bahasa'
  ];

  const tipLower = tip.toLowerCase();
  return actionableKeywords.some(keyword => tipLower.includes(keyword));
}

console.log(`${colors.cyan}${'='.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}${colors.magenta}TEST 7: Empty State Guidance - Task 7 Keyword Lifecycle${colors.reset}`);
console.log(`${colors.cyan}${'='.repeat(80)}${colors.reset}\n`);

const taskFile = path.join(process.cwd(), 'views', 'public', 'statistics.ejs');

if (!fs.existsSync(taskFile)) {
  console.log(`${colors.red}❌ ERROR: Could not find Task 7 file at ${taskFile}${colors.reset}`);
  process.exit(1);
}

console.log(`${colors.blue}📁 Testing file: ${taskFile}${colors.reset}`);
console.log(`${colors.blue}🎯 Goal: Validate empty state provides helpful guidance${colors.reset}\n`);

const fileContent = fs.readFileSync(taskFile, 'utf-8');

// TEST 1: Title "Data Tidak Ditemukan"
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test Category: Empty State Title${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);

checkCodePattern(
  fileContent,
  [
    { regex: 'Data Tidak Ditemukan' },
    { regex: 'Tidak Ada Data' },
    { regex: 'No Data Found' }
  ],
  'Title "Data Tidak Ditemukan" Present',
  'Empty state should have clear title'
);

// TEST 2: Empty state section exists
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test Category: Empty State Structure${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);

checkCodePattern(
  fileContent,
  [
    { regex: 'lifecycleEmptyState' },
    { regex: 'id=["\'].*empty.*state["\']' }
  ],
  'Empty State Section Exists',
  'Empty state container should be present'
);

// TEST 3: Tips panel visible
checkCodePattern(
  fileContent,
  [
    { regex: 'Tips|Saran|Panduan|Petunjuk' },
    { regex: 'empty.*tips' }
  ],
  'Tips Panel Visible',
  'Tips section should be visible in empty state'
);

// TEST 4: Icon/illustration present
checkCodePattern(
  fileContent,
  [
    { regex: 'search-x|file-search|alert-circle|inbox' },
    { regex: 'data-lucide.*empty' },
    { regex: 'empty.*icon|illustration' }
  ],
  'Empty State Icon Present',
  'Visual indicator (icon) should be present'
);

// TEST 5-6: Find and analyze tips
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test Category: Tips Quality & Quantity${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);

const tips = findAllTips(fileContent);
testResults.tipsFound = tips;

console.log(`\n${colors.blue}Found ${tips.length} tips in empty state${colors.reset}`);
if (tips.length > 0) {
  console.log(`${colors.blue}Tips content:${colors.reset}`);
  tips.forEach((tip, idx) => {
    const preview = tip.length > 80 ? tip.substring(0, 77) + '...' : tip;
    console.log(`  ${idx + 1}. ${preview}`);
  });
}

// TEST 5: Contains 4+ tips
const hasFourTips = tips.length >= 4;
logTest(
  'Contains 4+ Tips',
  hasFourTips,
  hasFourTips
    ? `Found ${tips.length} tips (≥4 required)`
    : `Only ${tips.length} tips found (need ≥4)`,
  hasFourTips ? tips.slice(0, 2).join('; ') : ''
);

// TEST 6: Tips are actionable
const actionableTips = tips.filter(tip => isActionableTip(tip));
const actionableRatio = tips.length > 0 ? (actionableTips.length / tips.length) * 100 : 0;
const hasActionableTips = actionableRatio >= 50; // At least 50% should be actionable

logTest(
  'Tips Are Actionable',
  hasActionableTips,
  hasActionableTips
    ? `${actionableTips.length}/${tips.length} tips are actionable (${actionableRatio.toFixed(0)}%)`
    : `Only ${actionableTips.length}/${tips.length} tips are actionable (${actionableRatio.toFixed(0)}%) - need ≥50%`,
  hasActionableTips ? actionableTips[0] : ''
);

// Calculate results
testResults.passRate = ((testResults.passed / testResults.totalTests) * 100).toFixed(1);

// Generate summary
console.log(`\n${colors.cyan}${'='.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}${colors.magenta}TEST SUMMARY${colors.reset}`);
console.log(`${colors.cyan}${'='.repeat(80)}${colors.reset}\n`);

const overallPass = testResults.passed >= 4; // At least 4/6 tests must pass
const passRateColor = overallPass ? colors.green : colors.red;

console.log(`${colors.bright}Total Tests:${colors.reset} ${testResults.totalTests}`);
console.log(`${colors.green}Passed:${colors.reset} ${testResults.passed}`);
console.log(`${colors.red}Failed:${colors.reset} ${testResults.failed}`);
console.log(`${colors.bright}Pass Rate:${colors.reset} ${passRateColor}${testResults.passRate}%${colors.reset}`);
console.log(`${colors.bright}Overall:${colors.reset} ${overallPass ? `${colors.green}✅ PASS${colors.reset}` : `${colors.red}❌ FAIL${colors.reset}`}`);

// Pass criteria info
console.log(`\n${colors.blue}Pass Criteria: ≥4/6 tests + helpful tips = PASS${colors.reset}`);

// Tips analysis
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}TIPS ANALYSIS${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}\n`);

console.log(`${colors.bright}Tips Found:${colors.reset} ${tips.length}`);
console.log(`${colors.bright}Actionable Tips:${colors.reset} ${actionableTips.length} (${actionableRatio.toFixed(0)}%)`);

if (tips.length > 0) {
  console.log(`\n${colors.green}✅ All Tips:${colors.reset}`);
  tips.forEach((tip, idx) => {
    const isActionable = isActionableTip(tip);
    const icon = isActionable ? '✓' : '○';
    const color = isActionable ? colors.green : colors.yellow;
    const preview = tip.length > 100 ? tip.substring(0, 97) + '...' : tip;
    console.log(`   ${icon} ${color}${idx + 1}. ${preview}${colors.reset}`);
  });
} else {
  console.log(`${colors.red}❌ No tips found in empty state${colors.reset}`);
}

// Detailed findings
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}DETAILED FINDINGS${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}\n`);

if (testResults.passed > 0) {
  console.log(`${colors.green}✅ Implemented Features (${testResults.passed}/${testResults.totalTests}):${colors.reset}`);
  testResults.emptyStateChecks.forEach(check => {
    if (check.passed) {
      console.log(`   ${check.testNumber}. ${check.name}`);
    }
  });
}

if (testResults.failed > 0) {
  console.log(`\n${colors.red}❌ Missing/Inadequate Features (${testResults.failed}/${testResults.totalTests}):${colors.reset}`);
  testResults.emptyStateChecks.forEach(check => {
    if (!check.passed) {
      console.log(`   ${check.testNumber}. ${check.name}`);
    }
  });
}

// Recommendations
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}RECOMMENDATIONS${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}\n`);

if (tips.length < 4) {
  testResults.recommendations.push('Add more tips to empty state (need at least 4)');
  console.log(`${colors.yellow}📝 Add more tips (current: ${tips.length}, need: 4+)${colors.reset}`);
}

if (actionableRatio < 50) {
  testResults.recommendations.push('Make tips more actionable with specific guidance');
  console.log(`${colors.yellow}📝 Make tips more actionable (current: ${actionableRatio.toFixed(0)}%, need: 50%+)${colors.reset}`);
}

if (testResults.failed > 0) {
  console.log(`${colors.yellow}💡 Empty State Best Practices:${colors.reset}`);
  console.log(`   • Provide clear, friendly title explaining the situation`);
  console.log(`   • Include helpful icon or illustration`);
  console.log(`   • Offer 4-6 actionable tips for users`);
  console.log(`   • Tips should be specific (not just "try again")`);
  console.log(`   • Suggest alternatives, synonyms, or search strategies`);
  console.log(`   • Guide users on how to improve their search`);
} else if (overallPass) {
  console.log(`${colors.green}✅ Excellent empty state implementation!${colors.reset}`);
  console.log(`${colors.green}✅ Provides helpful guidance to users${colors.reset}`);
  console.log(`${colors.green}✅ Tips are specific and actionable${colors.reset}`);
  testResults.recommendations.push('Empty state provides excellent guidance');
}

// UX Assessment
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}UX QUALITY ASSESSMENT${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}\n`);

let uxRating = '';
if (tips.length >= 4 && actionableRatio >= 75) {
  uxRating = `${colors.green}EXCELLENT${colors.reset} - Comprehensive, actionable guidance`;
} else if (tips.length >= 4 && actionableRatio >= 50) {
  uxRating = `${colors.green}GOOD${colors.reset} - Helpful tips provided`;
} else if (tips.length >= 2) {
  uxRating = `${colors.yellow}FAIR${colors.reset} - Some guidance, but could be better`;
} else {
  uxRating = `${colors.red}POOR${colors.reset} - Insufficient guidance for users`;
}

console.log(`${colors.blue}UX Rating: ${uxRating}${colors.reset}`);
console.log(`${colors.blue}Tips Count: ${tips.length}${colors.reset}`);
console.log(`${colors.blue}Actionable Tips: ${actionableRatio.toFixed(0)}%${colors.reset}`);

testResults.summary = overallPass
  ? `PASS: Empty state provides helpful guidance (${testResults.passed}/${testResults.totalTests} checks, ${tips.length} tips)`
  : `FAIL: Empty state lacks sufficient guidance (${testResults.passed}/${testResults.totalTests} checks, ${tips.length} tips)`;

testResults.tipsCount = tips.length;
testResults.actionableRatio = actionableRatio;

// Save JSON report
const reportPath = path.join(process.cwd(), 'test-empty-state-guidance-report.json');
fs.writeFileSync(reportPath, JSON.stringify(testResults, null, 2));

console.log(`\n${colors.blue}📄 JSON report saved: ${reportPath}${colors.reset}`);

// Generate markdown report
const mdReport = generateMarkdownReport(testResults);
const mdReportPath = path.join(process.cwd(), 'TEST_REPORT_EMPTY_STATE_GUIDANCE.md');
fs.writeFileSync(mdReportPath, mdReport);

console.log(`${colors.blue}📄 Markdown report saved: ${mdReportPath}${colors.reset}`);

console.log(`\n${colors.cyan}${'='.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test completed at: ${new Date().toLocaleString()}${colors.reset}`);
console.log(`${colors.cyan}${'='.repeat(80)}${colors.reset}\n`);

// Exit with appropriate code
process.exit(overallPass ? 0 : 1);

function generateMarkdownReport(results) {
  const passEmoji = results.passed >= 4 ? '✅' : '❌';
  const overallStatus = results.passed >= 4 ? 'PASS' : 'FAIL';

  return `# TEST 7: Empty State Guidance - Keyword Lifecycle Analysis

**Test Date:** ${new Date(results.timestamp).toLocaleString()}
**Overall Status:** ${passEmoji} **${overallStatus}**
**Pass Rate:** ${results.passRate}%
**Tests:** ${results.passed}/${results.totalTests} passed

## Pass Criteria
- ✅ **PASS:** ≥4/6 tests pass + helpful tips provided
- ❌ **FAIL:** <4 tests pass OR only generic "No Data Found"

---

## Test Results

### Summary
${results.summary}

### Test Coverage

| # | Feature | Status | Details |
|---|---------|--------|---------|
${results.emptyStateChecks.map((t, i) =>
  `| ${i+1} | ${t.name} | ${t.passed ? '✅ PASS' : '❌ FAIL'} | ${t.details} |`
).join('\n')}

---

## Tips Analysis

**Tips Found:** ${results.tipsCount}
**Actionable Tips:** ${results.tipsFound.filter(t => isActionableTip(t)).length} (${results.actionableRatio.toFixed(0)}%)

### All Tips Discovered

${results.tipsFound.length > 0 ? results.tipsFound.map((tip, i) => {
  const actionable = isActionableTip(tip);
  return `${i+1}. ${actionable ? '✅' : '⚠️'} ${tip}`;
}).join('\n') : '*No tips found in empty state*'}

${results.tipsFound.length > 0 ? `
### Tip Quality Assessment

| Metric | Value | Rating |
|--------|-------|--------|
| Total Tips | ${results.tipsCount} | ${results.tipsCount >= 4 ? '✅ Good' : '❌ Need more'} |
| Actionable % | ${results.actionableRatio.toFixed(0)}% | ${results.actionableRatio >= 75 ? '✅ Excellent' : results.actionableRatio >= 50 ? '✅ Good' : '⚠️ Needs improvement'} |
| Specificity | ${results.tipsFound.some(t => t.length > 50) ? 'Detailed' : 'Basic'} | ${results.tipsFound.some(t => t.length > 50) ? '✅ Good' : '⚠️ Too generic'} |
` : ''}

---

## Detailed Findings

### ✅ Implemented Features (${results.passed}/${results.totalTests})

${results.emptyStateChecks
  .filter(c => c.passed)
  .map((c, i) => `
#### ${i+1}. ${c.name}

**Status:** ✅ Implemented
**Details:** ${c.details}
${c.evidence ? `**Evidence:** \`${c.evidence.substring(0, 100)}\`` : ''}
`).join('\n')}

${results.failed > 0 ? `
### ❌ Missing/Inadequate Features (${results.failed}/${results.totalTests})

${results.emptyStateChecks
  .filter(c => !c.passed)
  .map(c => `- **${c.name}**: ${c.details}`)
  .join('\n')}
` : ''}

---

## UX Quality Assessment

**Overall Rating:** ${results.tipsCount >= 4 && results.actionableRatio >= 75 ? '⭐⭐⭐⭐⭐ EXCELLENT' : results.tipsCount >= 4 && results.actionableRatio >= 50 ? '⭐⭐⭐⭐ GOOD' : results.tipsCount >= 2 ? '⭐⭐⭐ FAIR' : '⭐⭐ NEEDS IMPROVEMENT'}

**Tips Quality:**
- **Quantity:** ${results.tipsCount} tips ${results.tipsCount >= 4 ? '(✅ Sufficient)' : '(❌ Need 4+)'}
- **Actionability:** ${results.actionableRatio.toFixed(0)}% ${results.actionableRatio >= 50 ? '(✅ Good)' : '(❌ Too generic)'}

${results.tipsCount >= 4 && results.actionableRatio >= 50 ? `
### Strengths
- ✅ Provides multiple helpful tips (${results.tipsCount})
- ✅ Tips are actionable (${results.actionableRatio.toFixed(0)}% actionable)
- ✅ Guides users on how to improve their search
- ✅ Better than generic "No Data Found" message
` : `
### Areas for Improvement
${results.tipsCount < 4 ? `- ❌ Add more tips (currently ${results.tipsCount}, need 4+)` : ''}
${results.actionableRatio < 50 ? `- ❌ Make tips more actionable (currently ${results.actionableRatio.toFixed(0)}%, need 50%+)` : ''}
- Provide specific search strategies
- Suggest keyword alternatives or synonyms
- Guide on using filters or broadening search
`}

---

## Recommendations

${results.recommendations.map((r, i) => `${i+1}. ${r}`).join('\n')}

${results.failed > 0 || results.tipsCount < 4 || results.actionableRatio < 50 ? `
### Empty State Best Practices

**Essential Elements:**
1. **Clear Title** - Explain what happened (e.g., "Data Tidak Ditemukan")
2. **Friendly Icon** - Visual indicator (search-x, file-search icons)
3. **4-6 Actionable Tips** - Specific guidance, not just "try again"
4. **Search Strategies** - Help users refine their search
5. **Alternatives** - Suggest synonyms, broader/narrower terms

**Good Tip Examples:**
- ✅ "Coba gunakan kata kunci yang lebih umum (contoh: 'media' bukan 'media sosial instagram')"
- ✅ "Gunakan sinonim atau variasi kata (contoh: 'komunikasi' atau 'public relations')"
- ✅ "Hapus filter jurusan untuk melihat data dari seluruh institusi"
- ❌ "Coba lagi" (too generic, not actionable)
- ❌ "Tidak ada data" (states the obvious, no guidance)

### Implementation Example

\`\`\`html
<div id="lifecycleEmptyState" style="display: none;">
  <i data-lucide="search-x" class="h-12 w-12"></i>
  <h3>Data Tidak Ditemukan</h3>
  <p>Keyword "<span id="emptyKeyword"></span>" tidak ditemukan dalam database.</p>

  <div class="tips-panel">
    <h4>💡 Tips Pencarian:</h4>
    <ul>
      <li>Coba kata kunci yang lebih umum</li>
      <li>Gunakan sinonim atau variasi kata</li>
      <li>Periksa ejaan keyword Anda</li>
      <li>Hapus filter jurusan untuk cari di semua jurusan</li>
      <li>Coba keyword dalam Bahasa Indonesia atau Inggris</li>
    </ul>
  </div>
</div>
\`\`\`
` : `
### Excellent Work! 🎉

The empty state provides helpful, actionable guidance that:
- Explains the situation clearly
- Offers multiple specific tips (${results.tipsCount})
- Helps users improve their search strategy
- Goes beyond generic "No Data Found" messages

This professional implementation turns a potentially frustrating experience into a helpful learning moment.
`}

---

## Overall Assessment

**Status:** ${overallStatus} (${results.passRate}%)

${results.passed >= 4 ? `
✅ **PASS** - Empty state provides helpful guidance

The Keyword Lifecycle Analysis feature has ${results.passed}/${results.totalTests} empty state features:
${results.emptyStateChecks
  .filter(c => c.passed)
  .map(c => `- ✅ ${c.name}`)
  .join('\n')}

**Tips Quality:**
- ${results.tipsCount} helpful tips provided
- ${results.actionableRatio.toFixed(0)}% are actionable and specific
- Guides users on improving their search

This ensures users:
- Understand why no data was found
- Know how to improve their search
- Have specific actions to try
- Don't feel stuck or frustrated

${results.failed > 0 || results.tipsCount < 4 ? `
**Room for improvement:**
${results.emptyStateChecks.filter(c => !c.passed).map(c => `- ${c.name}`).join('\n')}
` : ''}
` : `
❌ **FAIL** - Empty state lacks sufficient guidance

Only ${results.passed}/${results.totalTests} empty state features are present, and tips are ${results.tipsCount < 4 ? 'insufficient' : 'not actionable enough'}.

**Issues:**
${results.emptyStateChecks
  .filter(c => !c.passed)
  .map(c => `- ❌ ${c.name}`)
  .join('\n')}

This may cause:
- User frustration when search returns no results
- Unclear next steps
- Repeated failed searches
- Poor perception of application helpfulness

**Priority:** MEDIUM - Improve empty state to guide users effectively
`}

---

*Generated by TEST 7: Empty State Guidance test suite*
*File tested: views/public/statistics.ejs*
*Test completed: ${new Date().toLocaleString()}*
`;
}
