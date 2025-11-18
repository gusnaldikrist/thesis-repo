/**
 * TEST 4: Tooltip Completeness for Task 7 - Keyword Lifecycle Analysis
 *
 * Goal: Validate all tooltips exist and are informative
 *
 * Test Coverage:
 * 1. Search box input tooltip
 * 2. Department dropdown label tooltip
 * 3. "Analisis Lifecycle" button tooltip
 * 4. Stage Badge tooltips (Awal Mula/Pertumbuhan/dll)
 * 5. Metric Card 1: Tahun Pertama Muncul
 * 6. Metric Card 2: Tahun Puncak
 * 7. Metric Card 3: Total Penelitian
 * 8. Metric Card 4: Tingkat Pertumbuhan (CAGR)
 * 9. Chart title "Trajektori Lifecycle"
 *
 * Pass Criteria: ✅ 8/9 tooltips present | ❌ <7 fails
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
  testName: 'TEST 4: Tooltip Completeness',
  timestamp: new Date().toISOString(),
  totalTests: 0,
  passed: 0,
  failed: 0,
  passRate: 0,
  tooltips: [],
  tooltipContents: {},
  summary: '',
  recommendations: []
};

let testNumber = 0;

function logTest(name, passed, details, tooltipContent = '') {
  testNumber++;
  const status = passed ? `${colors.green}✅ PASS${colors.reset}` : `${colors.red}❌ FAIL${colors.reset}`;
  console.log(`\n${colors.bright}Test ${testNumber}: ${name}${colors.reset}`);
  console.log(`Status: ${status}`);
  console.log(`Details: ${details}`);

  if (tooltipContent && passed) {
    const preview = tooltipContent.length > 80
      ? tooltipContent.substring(0, 77) + '...'
      : tooltipContent;
    console.log(`${colors.blue}Tooltip: "${preview}"${colors.reset}`);
  }

  testResults.totalTests++;
  if (passed) {
    testResults.passed++;
  } else {
    testResults.failed++;
  }

  testResults.tooltips.push({
    testNumber,
    name,
    passed,
    details,
    tooltipContent: passed ? tooltipContent : null
  });

  if (passed && tooltipContent) {
    testResults.tooltipContents[name] = tooltipContent;
  }
}

function checkTooltip(fileContent, testName, searchPatterns, requirementDescription) {
  for (const pattern of searchPatterns) {
    const regex = new RegExp(pattern.regex, 'i');
    const match = fileContent.match(regex);

    if (match) {
      const tooltipText = match[1] || match[2] || match[0];
      const cleanTooltip = tooltipText
        .replace(/\\n/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      // Check if tooltip is informative (at least 20 chars)
      if (cleanTooltip.length >= 20) {
        logTest(
          testName,
          true,
          `Found informative tooltip (${cleanTooltip.length} chars)`,
          cleanTooltip
        );
        return true;
      } else {
        logTest(
          testName,
          false,
          `Tooltip found but too short (${cleanTooltip.length} chars): "${cleanTooltip}"`
        );
        return false;
      }
    }
  }

  logTest(testName, false, `${requirementDescription} - Tooltip not found`);
  return false;
}

console.log(`${colors.cyan}${'='.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}${colors.magenta}TEST 4: Tooltip Completeness - Task 7 Keyword Lifecycle${colors.reset}`);
console.log(`${colors.cyan}${'='.repeat(80)}${colors.reset}\n`);

const taskFile = path.join(process.cwd(), 'views', 'public', 'statistics.ejs');

if (!fs.existsSync(taskFile)) {
  console.log(`${colors.red}❌ ERROR: Could not find Task 7 file at ${taskFile}${colors.reset}`);
  process.exit(1);
}

console.log(`${colors.blue}📁 Testing file: ${taskFile}${colors.reset}\n`);

const fileContent = fs.readFileSync(taskFile, 'utf-8');

// TEST 1: Search box input tooltip
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test Category: Input Controls${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);

checkTooltip(
  fileContent,
  'Search Box Tooltip',
  [
    { regex: 'id="lifecycleKeyword"[^>]*title="([^"]+)"' },
    { regex: 'placeholder="[^"]*keyword[^"]*"[^>]*title="([^"]+)"' },
    { regex: 'Ketik keyword yang ingin dianalisis[^"]*"([^"]*)"' }
  ],
  'Search input should have tooltip explaining how to search'
);

// TEST 2: Department dropdown label tooltip
checkTooltip(
  fileContent,
  'Department Dropdown Tooltip',
  [
    { regex: 'id="lifecycleDepartment"[^>]*title="([^"]+)"' },
    { regex: 'Filter analisis berdasarkan jurusan[^"]*"([^"]*)"' },
    { regex: 'Jurusan[^>]{0,50}title="([^"]+)"' }
  ],
  'Department dropdown should have tooltip explaining filtering'
);

// TEST 3: "Analisis Lifecycle" button tooltip
checkTooltip(
  fileContent,
  'Analisis Lifecycle Button Tooltip',
  [
    { regex: 'id="lifecycleAnalyzeBtn"[^>]*title="([^"]+)"' },
    { regex: 'Klik untuk menganalisis lifecycle[^"]*"([^"]*)"' },
    { regex: 'Analisis Lifecycle[^>]{0,100}title="([^"]+)"' }
  ],
  'Analyze button should have tooltip explaining what analysis shows'
);

// TEST 4: Stage Badge tooltips
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test Category: Stage Badges${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);

checkTooltip(
  fileContent,
  'Stage Badge Tooltips (Awal Mula/Pertumbuhan/etc)',
  [
    { regex: 'FASE AWAL MULA:[^"]*([^"]{50,})"' },
    { regex: 'FASE PERTUMBUHAN:[^"]*([^"]{50,})"' },
    { regex: 'tooltip:[^\']*\'([^\']*FASE[^\']{50,})\'' },
    { regex: 'stageLocal\\.tooltip' }
  ],
  'Stage badges should have tooltips explaining each lifecycle phase'
);

// TEST 5-8: Metric Cards
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test Category: Metric Cards${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);

checkTooltip(
  fileContent,
  'Metric Card 1: Tahun Pertama Muncul',
  [
    { regex: 'TAHUN PERTAMA MUNCUL:[^"]*([^"]{30,})"' },
    { regex: 'Tahun pertama kali keyword[^"]*([^"]{30,})"' }
  ],
  'First year metric should explain when keyword first appeared'
);

checkTooltip(
  fileContent,
  'Metric Card 2: Tahun Puncak',
  [
    { regex: 'TAHUN PUNCAK:[^"]*([^"]{30,})"' },
    { regex: 'Tahun dengan jumlah penelitian TERBANYAK[^"]*([^"]{30,})"' }
  ],
  'Peak year metric should explain when keyword was most popular'
);

checkTooltip(
  fileContent,
  'Metric Card 3: Total Penelitian',
  [
    { regex: 'TOTAL PENELITIAN:[^"]*([^"]{30,})"' },
    { regex: 'Jumlah TOTAL skripsi[^"]*([^"]{30,})"' }
  ],
  'Total research metric should explain cumulative count'
);

checkTooltip(
  fileContent,
  'Metric Card 4: Tingkat Pertumbuhan (CAGR)',
  [
    { regex: 'TINGKAT PERTUMBUHAN:[^"]*([^"]{50,})"' },
    { regex: 'Rata-rata pertumbuhan per tahun[^"]*([^"]{50,})"' },
    { regex: 'CAGR[^"]*([^"]{30,})"' }
  ],
  'Growth rate metric should explain CAGR calculation'
);

// TEST 9: Chart title tooltip
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test Category: Chart Elements${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);

checkTooltip(
  fileContent,
  'Chart Title "Trajektori Lifecycle" Tooltip',
  [
    { regex: 'GRAFIK LIFECYCLE:[^"]*([^"]{50,})"' },
    { regex: 'Trajektori Lifecycle[^>]{0,100}title="([^"]+)"' },
    { regex: 'Menampilkan jumlah penelitian yang menggunakan keyword[^"]*([^"]{50,})"' }
  ],
  'Chart should have tooltip explaining how to read the trajectory'
);

// Calculate results
testResults.passRate = ((testResults.passed / testResults.totalTests) * 100).toFixed(1);

// Generate summary
console.log(`\n${colors.cyan}${'='.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}${colors.magenta}TEST SUMMARY${colors.reset}`);
console.log(`${colors.cyan}${'='.repeat(80)}${colors.reset}\n`);

const overallPass = testResults.passed >= 8;
const passRateColor = overallPass ? colors.green : colors.red;

console.log(`${colors.bright}Total Tests:${colors.reset} ${testResults.totalTests}`);
console.log(`${colors.green}Passed:${colors.reset} ${testResults.passed}`);
console.log(`${colors.red}Failed:${colors.reset} ${testResults.failed}`);
console.log(`${colors.bright}Pass Rate:${colors.reset} ${passRateColor}${testResults.passRate}%${colors.reset}`);
console.log(`${colors.bright}Overall:${colors.reset} ${overallPass ? `${colors.green}✅ PASS${colors.reset}` : `${colors.red}❌ FAIL${colors.reset}`}`);

// Pass criteria info
console.log(`\n${colors.blue}Pass Criteria: ≥8/9 tooltips present = PASS | <7 tooltips = FAIL${colors.reset}`);

// Detailed findings
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}DETAILED FINDINGS${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}\n`);

if (testResults.passed > 0) {
  console.log(`${colors.green}✅ Tooltips Found (${testResults.passed}):${colors.reset}`);
  let detailNum = 1;
  testResults.tooltips.forEach(tooltip => {
    if (tooltip.passed) {
      const length = tooltip.tooltipContent ? tooltip.tooltipContent.length : 0;
      console.log(`   ${detailNum++}. ${tooltip.name} (${length} chars)`);
    }
  });
}

if (testResults.failed > 0) {
  console.log(`\n${colors.red}❌ Missing/Inadequate Tooltips (${testResults.failed}):${colors.reset}`);
  testResults.tooltips.forEach(tooltip => {
    if (!tooltip.passed) {
      console.log(`   • ${tooltip.name}`);
      testResults.recommendations.push(`Add/improve tooltip for: ${tooltip.name}`);
    }
  });
}

// Recommendations
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}RECOMMENDATIONS${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}\n`);

if (testResults.failed > 0) {
  console.log(`${colors.yellow}📝 Action Items:${colors.reset}`);
  testResults.recommendations.forEach((rec, idx) => {
    console.log(`   ${idx + 1}. ${rec}`);
  });
  console.log(`\n${colors.yellow}💡 Tooltip Best Practices:${colors.reset}`);
  console.log(`   • Use title="..." attribute for native HTML tooltips`);
  console.log(`   • Keep tooltips concise (50-150 chars ideal)`);
  console.log(`   • Explain WHY, not just WHAT (add context)`);
  console.log(`   • Use plain language (avoid jargon)`);
  console.log(`   • Test on hover to ensure they appear`);
} else {
  console.log(`${colors.green}✅ Excellent tooltip coverage!${colors.reset}`);
  console.log(`${colors.green}✅ All key UI elements have informative tooltips${colors.reset}`);
  console.log(`${colors.green}✅ Provides great user guidance and improves UX${colors.reset}`);
  testResults.recommendations.push('All tooltips present and informative - excellent UX design');
}

// UX Quality Assessment
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}UX QUALITY ASSESSMENT${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}\n`);

const avgTooltipLength = Object.values(testResults.tooltipContents).reduce((sum, t) => sum + t.length, 0) / Math.max(testResults.passed, 1);
console.log(`${colors.blue}Average tooltip length: ${avgTooltipLength.toFixed(0)} characters${colors.reset}`);

if (avgTooltipLength < 30) {
  console.log(`${colors.yellow}⚠️  Tooltips are quite short - consider adding more context${colors.reset}`);
} else if (avgTooltipLength > 200) {
  console.log(`${colors.yellow}⚠️  Tooltips are quite long - consider making them more concise${colors.reset}`);
} else {
  console.log(`${colors.green}✅ Tooltip length is appropriate (30-200 chars)${colors.reset}`);
}

testResults.summary = overallPass
  ? `PASS: ${testResults.passed}/${testResults.totalTests} tooltips present (${testResults.passRate}%) - Meets requirement ≥8/9`
  : `FAIL: Only ${testResults.passed}/${testResults.totalTests} tooltips present (${testResults.passRate}%) - Need ≥8/9`;

testResults.averageTooltipLength = avgTooltipLength;

// Save JSON report
const reportPath = path.join(process.cwd(), 'test-tooltip-completeness-report.json');
fs.writeFileSync(reportPath, JSON.stringify(testResults, null, 2));

console.log(`\n${colors.blue}📄 JSON report saved: ${reportPath}${colors.reset}`);

// Generate markdown report
const mdReport = generateMarkdownReport(testResults);
const mdReportPath = path.join(process.cwd(), 'TEST_REPORT_TOOLTIP_COMPLETENESS.md');
fs.writeFileSync(mdReportPath, mdReport);

console.log(`${colors.blue}📄 Markdown report saved: ${mdReportPath}${colors.reset}`);

console.log(`\n${colors.cyan}${'='.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test completed at: ${new Date().toLocaleString()}${colors.reset}`);
console.log(`${colors.cyan}${'='.repeat(80)}${colors.reset}\n`);

// Exit with appropriate code
process.exit(overallPass ? 0 : 1);

function generateMarkdownReport(results) {
  const passEmoji = results.passed >= 8 ? '✅' : '❌';
  const overallStatus = results.passed >= 8 ? 'PASS' : 'FAIL';

  return `# TEST 4: Tooltip Completeness - Keyword Lifecycle Analysis

**Test Date:** ${new Date(results.timestamp).toLocaleString()}
**Overall Status:** ${passEmoji} **${overallStatus}**
**Pass Rate:** ${results.passRate}%
**Tests:** ${results.passed}/${results.totalTests} passed

## Pass Criteria
- ✅ **PASS:** ≥8/9 tooltips present and informative
- ❌ **FAIL:** <7 tooltips present

---

## Test Results

### Summary
${results.summary}

### Test Coverage

| # | Element | Status | Tooltip Length |
|---|---------|--------|----------------|
${results.tooltips.map((t, i) =>
  `| ${i+1} | ${t.name} | ${t.passed ? '✅ PASS' : '❌ FAIL'} | ${t.tooltipContent ? t.tooltipContent.length + ' chars' : 'N/A'} |`
).join('\n')}

---

## Detailed Findings

### ✅ Tooltips Present (${results.passed}/${results.totalTests})

${results.tooltips
  .filter(t => t.passed)
  .map((t, i) => `
#### ${i+1}. ${t.name}

**Content:**
> ${t.tooltipContent}

**Length:** ${t.tooltipContent.length} characters
**Quality:** ${t.tooltipContent.length < 30 ? '⚠️ Too short' : t.tooltipContent.length > 200 ? '⚠️ Too long' : '✅ Good length'}
`).join('\n')}

${results.failed > 0 ? `
### ❌ Missing/Inadequate Tooltips (${results.failed}/${results.totalTests})

${results.tooltips
  .filter(t => !t.passed)
  .map(t => `- **${t.name}**: ${t.details}`)
  .join('\n')}
` : ''}

---

## UX Quality Metrics

- **Average Tooltip Length:** ${results.averageTooltipLength.toFixed(0)} characters
- **Tooltip Quality:** ${results.averageTooltipLength < 30 ? '⚠️ Too short - add more context' : results.averageTooltipLength > 200 ? '⚠️ Too long - be more concise' : '✅ Appropriate length (30-200 chars)'}
- **Coverage:** ${results.passRate}%

---

## Recommendations

${results.recommendations.map((r, i) => `${i+1}. ${r}`).join('\n')}

${results.failed > 0 ? `
### Tooltip Best Practices

- Use \`title="..."\` attribute for native HTML tooltips
- Keep tooltips concise (50-150 chars ideal)
- Explain WHY, not just WHAT (add context)
- Use plain language (avoid jargon)
- Test on hover to ensure they appear correctly

### Priority Actions

1. Add missing tooltips to improve discoverability
2. Review tooltip content for clarity
3. Ensure tooltips add value (not just repeat labels)
4. Test tooltips on different screen sizes
` : `
### Excellent Work! 🎉

All required tooltips are present and informative. The UI provides excellent guidance for users, making the Keyword Lifecycle Analysis feature easy to understand and use.
`}

---

## Overall Assessment

**Status:** ${overallStatus} (${results.passRate}%)

${results.passed >= 8 ? `
✅ **PASS** - Tooltip coverage meets requirements (≥8/9)

The Keyword Lifecycle Analysis feature has comprehensive tooltips that:
- Guide users through the interface
- Explain complex metrics clearly
- Provide context for lifecycle phases
- Improve overall user experience

This contributes to excellent UX and makes the feature accessible to all users.
` : `
❌ **FAIL** - Insufficient tooltip coverage (<8/9)

Action required: Add missing tooltips to improve user guidance and discoverability. Users may struggle to understand certain features without adequate tooltips.
`}

---

*Generated by TEST 4: Tooltip Completeness test suite*
*File tested: views/public/statistics.ejs*
*Test completed: ${new Date().toLocaleString()}*
`;
}
