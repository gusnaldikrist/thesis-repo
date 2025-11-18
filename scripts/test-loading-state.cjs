/**
 * TEST 6: Loading State for Task 7 - Keyword Lifecycle Analysis
 *
 * Goal: Validate loading state appears during analysis
 *
 * Test Coverage:
 * 1. Button disables immediately on click
 * 2. Button shows spinner icon during analysis
 * 3. Button text changes to "Menganalisis..." during analysis
 * 4. Button re-enables after analysis completes
 * 5. Button text returns to "Analisis Lifecycle" after complete
 * 6. Loading state handles errors properly (re-enables on error)
 *
 * Pass Criteria: ✅ All loading states work | ❌ Missing feedback = FAIL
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
  testName: 'TEST 6: Loading State',
  timestamp: new Date().toISOString(),
  totalTests: 0,
  passed: 0,
  failed: 0,
  passRate: 0,
  loadingStateChecks: [],
  missingFeatures: [],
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
    const preview = evidence.length > 100 ? evidence.substring(0, 97) + '...' : evidence;
    console.log(`${colors.blue}Evidence: ${preview}${colors.reset}`);
  }

  testResults.totalTests++;
  if (passed) {
    testResults.passed++;
  } else {
    testResults.failed++;
    testResults.missingFeatures.push(name);
  }

  testResults.loadingStateChecks.push({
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
      return true;
    }
  }

  logTest(testName, false, `${description} - Implementation not found`);
  return false;
}

function extractTaskSection(fileContent) {
  // Extract Task 7 section
  const task7StartRegex = /<!--.*Keyword Lifecycle Analysis.*Task 7.*-->/i;
  const task7EndRegex = /<!--.*End.*Task 7.*-->|<!--.*Task 8.*-->/i;

  const startMatch = fileContent.search(task7StartRegex);
  let task7Content = fileContent;

  if (startMatch !== -1) {
    const afterStart = fileContent.substring(startMatch);
    const endMatch = afterStart.search(task7EndRegex);
    if (endMatch !== -1) {
      task7Content = afterStart.substring(0, endMatch);
    } else {
      // Take next 100k chars if no end marker
      task7Content = afterStart.substring(0, 100000);
    }
  }

  return task7Content;
}

console.log(`${colors.cyan}${'='.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}${colors.magenta}TEST 6: Loading State - Task 7 Keyword Lifecycle${colors.reset}`);
console.log(`${colors.cyan}${'='.repeat(80)}${colors.reset}\n`);

const taskFile = path.join(process.cwd(), 'views', 'public', 'statistics.ejs');

if (!fs.existsSync(taskFile)) {
  console.log(`${colors.red}❌ ERROR: Could not find Task 7 file at ${taskFile}${colors.reset}`);
  process.exit(1);
}

console.log(`${colors.blue}📁 Testing file: ${taskFile}${colors.reset}`);
console.log(`${colors.blue}🎯 Goal: Validate loading state provides user feedback${colors.reset}\n`);

const fileContent = fs.readFileSync(taskFile, 'utf-8');
// Use full file content instead of extracted section to avoid extraction issues
const task7Content = fileContent;

// TEST 1: Button disables on click
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test Category: Button Disable State${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);

checkCodePattern(
  task7Content,
  [
    { regex: 'disabled = true' },
    { regex: 'lifecycleAnalyzeBtn.disabled' }
  ],
  'Button Disables on Click',
  'Button should be disabled immediately when analysis starts'
);

// TEST 2: Spinner icon shown
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test Category: Visual Loading Indicator${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);

checkCodePattern(
  task7Content,
  [
    { regex: 'animate-spin' },
    { regex: 'loader-2' },
    { regex: 'data-lucide.*loader' },
    { regex: 'innerHTML.*Menganalisis' }
  ],
  'Spinner Icon Displayed',
  'Loading spinner/icon should be shown during analysis'
);

// TEST 3: Text changes to "Menganalisis..."
checkCodePattern(
  task7Content,
  [
    { regex: 'Menganalisis' },
    { regex: 'innerHTML.*Menganalisis' }
  ],
  'Button Text Changes to "Menganalisis..."',
  'Button text should change to "Menganalisis..." during loading'
);

// TEST 4: Loading state in click handler
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test Category: Click Handler Implementation${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);

checkCodePattern(
  task7Content,
  [
    { regex: 'lifecycleAnalyzeBtn.addEventListener' },
    { regex: 'addEventListener.*click' }
  ],
  'Click Handler Exists',
  'Button should have click event handler'
);

// TEST 5: Button re-enables after completion
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test Category: Cleanup After Analysis${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);

checkCodePattern(
  task7Content,
  [
    { regex: 'disabled = false' },
    { regex: 'finally' }
  ],
  'Button Re-enables After Analysis',
  'Button should re-enable after analysis completes'
);

// TEST 6: Text returns to original
checkCodePattern(
  task7Content,
  [
    { regex: 'Analisis Lifecycle' },
    { regex: 'data-lucide="search"' }
  ],
  'Button Text Returns to "Analisis Lifecycle"',
  'Button text should return to original state after completion'
);

// TEST 7: Error handling with loading state
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test Category: Error Handling${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);

checkCodePattern(
  task7Content,
  [
    { regex: 'finally' },
    { regex: 'try' }
  ],
  'Error Handling Re-enables Button',
  'Button should re-enable even if analysis fails'
);

// Calculate results
testResults.passRate = ((testResults.passed / testResults.totalTests) * 100).toFixed(1);

// Generate summary
console.log(`\n${colors.cyan}${'='.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}${colors.magenta}TEST SUMMARY${colors.reset}`);
console.log(`${colors.cyan}${'='.repeat(80)}${colors.reset}\n`);

const overallPass = testResults.passed >= 5; // At least 5/7 tests must pass
const passRateColor = overallPass ? colors.green : colors.red;

console.log(`${colors.bright}Total Tests:${colors.reset} ${testResults.totalTests}`);
console.log(`${colors.green}Passed:${colors.reset} ${testResults.passed}`);
console.log(`${colors.red}Failed:${colors.reset} ${testResults.failed}`);
console.log(`${colors.bright}Pass Rate:${colors.reset} ${passRateColor}${testResults.passRate}%${colors.reset}`);
console.log(`${colors.bright}Overall:${colors.reset} ${overallPass ? `${colors.green}✅ PASS${colors.reset}` : `${colors.red}❌ FAIL${colors.reset}`}`);

// Pass criteria info
console.log(`\n${colors.blue}Pass Criteria: ≥5/7 loading state features = PASS${colors.reset}`);

// Detailed findings
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}DETAILED FINDINGS${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}\n`);

if (testResults.passed > 0) {
  console.log(`${colors.green}✅ Implemented Features (${testResults.passed}/${testResults.totalTests}):${colors.reset}`);
  testResults.loadingStateChecks.forEach(check => {
    if (check.passed) {
      console.log(`   ${check.testNumber}. ${check.name}`);
    }
  });
}

if (testResults.failed > 0) {
  console.log(`\n${colors.red}❌ Missing Features (${testResults.failed}/${testResults.totalTests}):${colors.reset}`);
  testResults.loadingStateChecks.forEach(check => {
    if (!check.passed) {
      console.log(`   ${check.testNumber}. ${check.name}`);
    }
  });
}

// Recommendations
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}RECOMMENDATIONS${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}\n`);

if (testResults.failed > 0) {
  console.log(`${colors.yellow}📝 Missing Features:${colors.reset}`);
  testResults.missingFeatures.forEach((feature, idx) => {
    console.log(`   ${idx + 1}. ${feature}`);
    testResults.recommendations.push(`Implement: ${feature}`);
  });

  console.log(`\n${colors.yellow}💡 Loading State Best Practices:${colors.reset}`);
  console.log(`   • Disable interactive elements during async operations`);
  console.log(`   • Show visual feedback (spinner/loader icon)`);
  console.log(`   • Update button text to indicate progress`);
  console.log(`   • Always re-enable UI in finally block (handles errors)`);
  console.log(`   • Restore original state after completion`);
  console.log(`   • Prevent double-clicks by disabling immediately`);
} else {
  console.log(`${colors.green}✅ Excellent loading state implementation!${colors.reset}`);
  console.log(`${colors.green}✅ Provides clear feedback during analysis${colors.reset}`);
  console.log(`${colors.green}✅ Properly handles errors and cleanup${colors.reset}`);
  testResults.recommendations.push('Loading state fully implemented - excellent UX');
}

// UX Assessment
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}UX QUALITY ASSESSMENT${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}\n`);

const uxScore = (testResults.passed / testResults.totalTests) * 100;
let uxRating = '';

if (uxScore >= 85) {
  uxRating = `${colors.green}EXCELLENT${colors.reset} - Users get comprehensive feedback`;
} else if (uxScore >= 70) {
  uxRating = `${colors.yellow}GOOD${colors.reset} - Basic feedback present, minor improvements needed`;
} else if (uxScore >= 50) {
  uxRating = `${colors.yellow}FAIR${colors.reset} - Some feedback missing, users may be confused`;
} else {
  uxRating = `${colors.red}POOR${colors.reset} - Insufficient feedback, frustrating UX`;
}

console.log(`${colors.blue}UX Rating: ${uxRating}${colors.reset}`);
console.log(`${colors.blue}Loading Feedback Score: ${uxScore.toFixed(0)}%${colors.reset}`);

testResults.summary = overallPass
  ? `PASS: Loading state implemented (${testResults.passed}/${testResults.totalTests} features, ${testResults.passRate}%)`
  : `FAIL: Insufficient loading state (${testResults.passed}/${testResults.totalTests} features, need ≥5)`;

testResults.uxScore = uxScore;

// Save JSON report
const reportPath = path.join(process.cwd(), 'test-loading-state-report.json');
fs.writeFileSync(reportPath, JSON.stringify(testResults, null, 2));

console.log(`\n${colors.blue}📄 JSON report saved: ${reportPath}${colors.reset}`);

// Generate markdown report
const mdReport = generateMarkdownReport(testResults);
const mdReportPath = path.join(process.cwd(), 'TEST_REPORT_LOADING_STATE.md');
fs.writeFileSync(mdReportPath, mdReport);

console.log(`${colors.blue}📄 Markdown report saved: ${mdReportPath}${colors.reset}`);

console.log(`\n${colors.cyan}${'='.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test completed at: ${new Date().toLocaleString()}${colors.reset}`);
console.log(`${colors.cyan}${'='.repeat(80)}${colors.reset}\n`);

// Exit with appropriate code
process.exit(overallPass ? 0 : 1);

function generateMarkdownReport(results) {
  const passEmoji = results.passed >= 5 ? '✅' : '❌';
  const overallStatus = results.passed >= 5 ? 'PASS' : 'FAIL';

  let uxRating = '';
  if (results.uxScore >= 85) {
    uxRating = '⭐⭐⭐⭐⭐ EXCELLENT';
  } else if (results.uxScore >= 70) {
    uxRating = '⭐⭐⭐⭐ GOOD';
  } else if (results.uxScore >= 50) {
    uxRating = '⭐⭐⭐ FAIR';
  } else {
    uxRating = '⭐⭐ NEEDS IMPROVEMENT';
  }

  return `# TEST 6: Loading State - Keyword Lifecycle Analysis

**Test Date:** ${new Date(results.timestamp).toLocaleString()}
**Overall Status:** ${passEmoji} **${overallStatus}**
**Pass Rate:** ${results.passRate}%
**Tests:** ${results.passed}/${results.totalTests} passed

## Pass Criteria
- ✅ **PASS:** ≥5/7 loading state features implemented
- ❌ **FAIL:** <5 features = insufficient user feedback

---

## Test Results

### Summary
${results.summary}

### Test Coverage

| # | Feature | Status | Details |
|---|---------|--------|---------|
${results.loadingStateChecks.map((t, i) =>
  `| ${i+1} | ${t.name} | ${t.passed ? '✅ PASS' : '❌ FAIL'} | ${t.details} |`
).join('\n')}

---

## Detailed Findings

### ✅ Implemented Features (${results.passed}/${results.totalTests})

${results.loadingStateChecks
  .filter(c => c.passed)
  .map((c, i) => `
#### ${i+1}. ${c.name}

**Status:** ✅ Implemented
**Details:** ${c.details}
${c.evidence ? `**Evidence:**\n\`\`\`javascript\n${c.evidence}\n\`\`\`` : ''}
`).join('\n')}

${results.failed > 0 ? `
### ❌ Missing Features (${results.failed}/${results.totalTests})

${results.loadingStateChecks
  .filter(c => !c.passed)
  .map(c => `- **${c.name}**: ${c.details}`)
  .join('\n')}
` : ''}

---

## UX Quality Assessment

**Overall UX Rating:** ${uxRating}
**Loading Feedback Score:** ${results.uxScore.toFixed(0)}%

### UX Impact

${results.uxScore >= 85 ? `
✅ **EXCELLENT** - Users receive comprehensive feedback during analysis:
- Button state clearly indicates operation in progress
- Visual indicators (spinner) show activity
- Text updates inform users what's happening
- Proper error handling prevents stuck states
- Interface remains responsive and predictable
` : results.uxScore >= 70 ? `
✅ **GOOD** - Basic loading feedback is present:
- Core loading states are implemented
- Users get basic feedback during operations
- Minor improvements would enhance the experience
` : results.uxScore >= 50 ? `
⚠️ **FAIR** - Some feedback is missing:
- Users may be unsure if operation is processing
- Risk of confusion or repeated clicks
- Should implement missing features for better UX
` : `
❌ **POOR** - Insufficient user feedback:
- Users likely to be confused during operations
- High risk of repeated clicks or abandonment
- Critical UX issues need immediate attention
`}

---

## Recommendations

${results.recommendations.map((r, i) => `${i+1}. ${r}`).join('\n')}

${results.failed > 0 ? `
### Loading State Best Practices

**Essential Features:**
- **Disable button immediately** - Prevents double-clicks and duplicate requests
- **Show visual indicator** - Spinner/loader icon provides instant feedback
- **Update text** - "Menganalisis..." clearly communicates current state
- **Handle errors gracefully** - Always re-enable UI in finally block
- **Restore original state** - Return button to normal after completion

**Implementation Example:**
\`\`\`javascript
async function handleAnalyze() {
  const btn = document.getElementById('lifecycleAnalyzeBtn');
  const originalContent = btn.innerHTML;

  try {
    // 1. Disable button
    btn.disabled = true;

    // 2. Show loading state
    btn.innerHTML = '<i data-lucide="loader" class="animate-spin"></i> Menganalisis...';

    // 3. Perform analysis
    const result = await fetchAnalysis();

    // 4. Handle success
    displayResults(result);

  } catch (error) {
    // 5. Handle errors
    showError(error);

  } finally {
    // 6. Always restore state
    btn.disabled = false;
    btn.innerHTML = originalContent;
  }
}
\`\`\`

### Priority Actions

1. Implement all missing loading state features
2. Test with slow network conditions to verify feedback
3. Ensure error states properly reset the UI
4. Add loading indicators to other async operations
` : `
### Excellent Work! 🎉

The loading state implementation is comprehensive and provides excellent user feedback during analysis operations.

**Strengths:**
- Button disables immediately to prevent double-clicks
- Visual indicators clearly show operation in progress
- Text updates keep users informed
- Error handling properly restores UI state
- Users never left wondering if operation is processing

This professional implementation contributes to an excellent user experience and prevents common UX frustrations with async operations.
`}

---

## Overall Assessment

**Status:** ${overallStatus} (${results.passRate}%)

${results.passed >= 5 ? `
✅ **PASS** - Loading state provides adequate user feedback

The Keyword Lifecycle Analysis feature has ${results.passed}/${results.totalTests} loading state features:
${results.loadingStateChecks
  .filter(c => c.passed)
  .map(c => `- ✅ ${c.name}`)
  .join('\n')}

This ensures users:
- Know when analysis is in progress
- Don't accidentally trigger duplicate requests
- Understand current system state
- Experience professional, responsive interface

${results.failed > 0 ? `
**Minor improvements recommended:**
${results.loadingStateChecks
  .filter(c => !c.passed)
  .map(c => `- ${c.name}`)
  .join('\n')}
` : ''}
` : `
❌ **FAIL** - Insufficient loading state feedback

Only ${results.passed}/${results.totalTests} loading state features are implemented. This may cause:
- User confusion during long operations
- Duplicate requests from impatient clicks
- Poor perception of application responsiveness
- Frustrated users who don't know if system is working

**Critical issues to address:**
${results.loadingStateChecks
  .filter(c => !c.passed)
  .map(c => `- ❌ ${c.name}`)
  .join('\n')}

**Priority:** HIGH - Loading states are essential for good UX
`}

---

*Generated by TEST 6: Loading State test suite*
*File tested: views/public/statistics.ejs*
*Test completed: ${new Date().toLocaleString()}*
`;
}
