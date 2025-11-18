/**
 * TEST 9: Insight Accuracy for Task 7 - Keyword Lifecycle Analysis
 *
 * Goal: Validate insight text matches lifecycle stage accurately
 *
 * Test Coverage:
 * Each lifecycle stage should have specific, relevant insights:
 * 1. Awal Mula → "topik emerging", "peluang pionir"
 * 2. Pertumbuhan → "naik daun", "waktu yang tepat"
 * 3. Matang → "sudah mature", "angle baru"
 * 4. Menurun → "melewati puncak", "paradigm shift"
 * 5. Usang → "outdated", "keyword alternatif"
 * 6. Stagnan → "volume rendah", "terlalu niche"
 *
 * Pass Criteria: ✅ Insights relevant to stage | ❌ Generic/incorrect = FAIL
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
  testName: 'TEST 9: Insight Accuracy',
  timestamp: new Date().toISOString(),
  totalTests: 0,
  passed: 0,
  failed: 0,
  passRate: 0,
  stageInsights: {},
  summary: '',
  recommendations: []
};

let testNumber = 0;

// Define expected keywords for each stage
const expectedInsights = {
  'Inception': {
    stage: 'Awal Mula',
    keywords: ['emerging', 'pionir', 'baru mulai', 'peluang', 'volume.*sedikit', 'penelitian.*baru'],
    description: 'Should indicate new/emerging topic with pioneer opportunities'
  },
  'Growth': {
    stage: 'Pertumbuhan',
    keywords: ['naik', 'populer', 'meningkat', 'waktu.*tepat', 'sedang.*berkembang', 'menarik.*minat'],
    description: 'Should indicate growing popularity and good timing'
  },
  'Maturity': {
    stage: 'Matang',
    keywords: ['mature', 'stabil', 'puncak', 'angle.*baru', 'sudah.*banyak', 'pastikan.*baru'],
    description: 'Should indicate maturity and need for new angles'
  },
  'Decline': {
    stage: 'Menurun',
    keywords: ['menurun', 'melewati.*puncak', 'berkurang', 'paradigm.*shift', 'terlalu.*banyak'],
    description: 'Should indicate declining interest or saturation'
  },
  'Obsolete': {
    stage: 'Usang',
    keywords: ['usang', 'outdated', 'jarang', 'alternatif', 'digantikan', 'tidak.*relevan'],
    description: 'Should indicate obsolescence and suggest alternatives'
  },
  'Stagnant': {
    stage: 'Stagnan',
    keywords: ['stagnan', 'rendah', 'niche', 'tidak.*berkembang', 'volume.*rendah', 'kurang.*populer'],
    description: 'Should indicate low volume and niche status'
  }
};

function logTest(name, passed, details, evidence = '') {
  testNumber++;
  const status = passed ? `${colors.green}✅ PASS${colors.reset}` : `${colors.red}❌ FAIL${colors.reset}`;
  console.log(`\n${colors.bright}Test ${testNumber}: ${name}${colors.reset}`);
  console.log(`Status: ${status}`);
  console.log(`Details: ${details}`);

  if (evidence) {
    const preview = evidence.length > 200 ? evidence.substring(0, 197) + '...' : evidence;
    console.log(`${colors.blue}Evidence: ${preview}${colors.reset}`);
  }

  testResults.totalTests++;
  if (passed) {
    testResults.passed++;
  } else {
    testResults.failed++;
  }
}

function findStageTooltips(fileContent) {
  // Find getStageLocalization function which defines tooltips for each stage
  const localizationRegex = /function\s+getStageLocalization[\s\S]*?return\s+localizations\[stage\]/;
  const match = fileContent.match(localizationRegex);

  if (!match) {
    return null;
  }

  const localizationCode = match[0];
  const stages = {};

  // Extract each stage's tooltip
  Object.keys(expectedInsights).forEach(stageKey => {
    const stageRegex = new RegExp(`'${stageKey}'\\s*:\\s*\\{[^}]*tooltip:\\s*'([^']*)'`, 'i');
    const stageMatch = localizationCode.match(stageRegex);

    if (stageMatch) {
      stages[stageKey] = {
        tooltip: stageMatch[1],
        found: true
      };
    } else {
      stages[stageKey] = {
        tooltip: '',
        found: false
      };
    }
  });

  return stages;
}

function checkInsightKeywords(tooltip, expectedKeywords) {
  const tooltipLower = tooltip.toLowerCase();
  const matchedKeywords = [];
  const missingKeywords = [];

  expectedKeywords.forEach(keyword => {
    const regex = new RegExp(keyword, 'i');
    if (regex.test(tooltipLower)) {
      matchedKeywords.push(keyword);
    } else {
      missingKeywords.push(keyword);
    }
  });

  return {
    matched: matchedKeywords,
    missing: missingKeywords,
    matchRate: (matchedKeywords.length / expectedKeywords.length) * 100
  };
}

console.log(`${colors.cyan}${'='.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}${colors.magenta}TEST 9: Insight Accuracy - Task 7 Keyword Lifecycle${colors.reset}`);
console.log(`${colors.cyan}${'='.repeat(80)}${colors.reset}\n`);

const taskFile = path.join(process.cwd(), 'views', 'public', 'statistics.ejs');

if (!fs.existsSync(taskFile)) {
  console.log(`${colors.red}❌ ERROR: Could not find Task 7 file at ${taskFile}${colors.reset}`);
  process.exit(1);
}

console.log(`${colors.blue}📁 Testing file: ${taskFile}${colors.reset}`);
console.log(`${colors.blue}🎯 Goal: Validate insights match lifecycle stages accurately${colors.reset}\n`);

const fileContent = fs.readFileSync(taskFile, 'utf-8');

// Find stage tooltips
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Extracting Stage Insights${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}\n`);

const stageTooltips = findStageTooltips(fileContent);

if (!stageTooltips) {
  console.log(`${colors.red}❌ Could not find stage localization function${colors.reset}`);
  process.exit(1);
}

console.log(`${colors.green}✓ Found stage localization function${colors.reset}\n`);

// Test each stage
Object.keys(expectedInsights).forEach((stageKey, index) => {
  const expectedData = expectedInsights[stageKey];
  const stageData = stageTooltips[stageKey];

  console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
  console.log(`${colors.bright}Stage ${index + 1}: ${expectedData.stage} (${stageKey})${colors.reset}`);
  console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);

  if (!stageData.found) {
    logTest(
      `${expectedData.stage} - Insight Exists`,
      false,
      'Tooltip not found for this stage',
      ''
    );
    testResults.stageInsights[stageKey] = {
      stage: expectedData.stage,
      found: false,
      tooltip: '',
      matched: [],
      missing: expectedData.keywords,
      matchRate: 0
    };
    return;
  }

  // Show the actual tooltip
  console.log(`\n${colors.blue}Actual Insight:${colors.reset}`);
  console.log(`"${stageData.tooltip.substring(0, 150)}${stageData.tooltip.length > 150 ? '...' : ''}"`);

  // Check keywords
  const keywordCheck = checkInsightKeywords(stageData.tooltip, expectedData.keywords);

  console.log(`\n${colors.blue}Expected Keywords:${colors.reset} ${expectedData.keywords.join(', ')}`);
  console.log(`${colors.green}Matched (${keywordCheck.matched.length}):${colors.reset} ${keywordCheck.matched.join(', ') || 'None'}`);
  if (keywordCheck.missing.length > 0) {
    console.log(`${colors.yellow}Missing (${keywordCheck.missing.length}):${colors.reset} ${keywordCheck.missing.join(', ')}`);
  }

  // Pass if at least 1 keyword matches (flexible criteria)
  const passed = keywordCheck.matched.length >= 1;

  logTest(
    `${expectedData.stage} - Insight Accuracy`,
    passed,
    passed
      ? `Relevant insight (${keywordCheck.matched.length}/${expectedData.keywords.length} keywords matched, ${keywordCheck.matchRate.toFixed(0)}%)`
      : `Generic/irrelevant insight (0 expected keywords matched)`,
    keywordCheck.matched.length > 0 ? keywordCheck.matched.join(', ') : 'No relevant keywords found'
  );

  testResults.stageInsights[stageKey] = {
    stage: expectedData.stage,
    found: true,
    tooltip: stageData.tooltip,
    matched: keywordCheck.matched,
    missing: keywordCheck.missing,
    matchRate: keywordCheck.matchRate
  };
});

// Calculate results
testResults.passRate = ((testResults.passed / testResults.totalTests) * 100).toFixed(1);

// Generate summary
console.log(`\n${colors.cyan}${'='.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}${colors.magenta}TEST SUMMARY${colors.reset}`);
console.log(`${colors.cyan}${'='.repeat(80)}${colors.reset}\n`);

const overallPass = testResults.passed >= 5; // At least 5/6 stages must pass
const passRateColor = overallPass ? colors.green : colors.red;

console.log(`${colors.bright}Total Tests:${colors.reset} ${testResults.totalTests}`);
console.log(`${colors.green}Passed:${colors.reset} ${testResults.passed}`);
console.log(`${colors.red}Failed:${colors.reset} ${testResults.failed}`);
console.log(`${colors.bright}Pass Rate:${colors.reset} ${passRateColor}${testResults.passRate}%${colors.reset}`);
console.log(`${colors.bright}Overall:${colors.reset} ${overallPass ? `${colors.green}✅ PASS${colors.reset}` : `${colors.red}❌ FAIL${colors.reset}`}`);

// Pass criteria info
console.log(`\n${colors.blue}Pass Criteria: ≥5/6 stages with relevant insights = PASS${colors.reset}`);

// Insight quality assessment
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}INSIGHT QUALITY ASSESSMENT${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}\n`);

const avgMatchRate = Object.values(testResults.stageInsights)
  .filter(s => s.found)
  .reduce((sum, s) => sum + s.matchRate, 0) / Object.keys(testResults.stageInsights).length;

console.log(`${colors.bright}Average Keyword Match Rate:${colors.reset} ${avgMatchRate.toFixed(1)}%`);

let qualityRating = '';
if (avgMatchRate >= 50) {
  qualityRating = `${colors.green}EXCELLENT${colors.reset} - Highly specific insights`;
} else if (avgMatchRate >= 30) {
  qualityRating = `${colors.green}GOOD${colors.reset} - Relevant insights with room for improvement`;
} else if (avgMatchRate >= 15) {
  qualityRating = `${colors.yellow}FAIR${colors.reset} - Some relevance but could be more specific`;
} else {
  qualityRating = `${colors.red}POOR${colors.reset} - Generic insights, not stage-specific`;
}

console.log(`${colors.bright}Quality Rating:${colors.reset} ${qualityRating}\n`);

// Show stage-by-stage results
console.log(`${colors.bright}Stage-by-Stage Results:${colors.reset}`);
Object.keys(testResults.stageInsights).forEach(stageKey => {
  const insight = testResults.stageInsights[stageKey];
  const status = insight.matchRate >= 16.67 ? '✅' : '❌'; // At least 1/6 keywords
  const rateColor = insight.matchRate >= 50 ? colors.green : insight.matchRate >= 16.67 ? colors.yellow : colors.red;
  console.log(`  ${status} ${insight.stage}: ${rateColor}${insight.matchRate.toFixed(0)}%${colors.reset} (${insight.matched.length}/${insight.matched.length + insight.missing.length} keywords)`);
});

// Recommendations
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}RECOMMENDATIONS${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}\n`);

if (testResults.failed > 0) {
  console.log(`${colors.yellow}📝 Stages Needing Improvement:${colors.reset}`);
  Object.keys(testResults.stageInsights).forEach(stageKey => {
    const insight = testResults.stageInsights[stageKey];
    if (insight.matchRate < 16.67) {
      console.log(`\n   ${colors.red}${insight.stage}:${colors.reset}`);
      console.log(`      Current: "${insight.tooltip.substring(0, 80)}..."`);
      console.log(`      Missing keywords: ${insight.missing.join(', ')}`);
      testResults.recommendations.push(`Improve ${insight.stage} insight to include: ${insight.missing.slice(0, 2).join(', ')}`);
    }
  });

  console.log(`\n${colors.yellow}💡 Insight Writing Tips:${colors.reset}`);
  console.log(`   • Be specific to each lifecycle stage`);
  console.log(`   • Include actionable guidance`);
  console.log(`   • Mention stage characteristics clearly`);
  console.log(`   • Provide context on implications`);
  console.log(`   • Use language that matches the stage`);
} else {
  console.log(`${colors.green}✅ All stage insights are relevant and specific${colors.reset}`);
  console.log(`${colors.green}✅ Insights provide clear guidance for each stage${colors.reset}`);
  console.log(`${colors.green}✅ Stage characteristics well-communicated${colors.reset}`);
  testResults.recommendations.push('Insights are accurate and stage-specific - excellent work');
}

testResults.summary = overallPass
  ? `PASS: Insights accurately match stages (${testResults.passed}/${testResults.totalTests} stages, ${avgMatchRate.toFixed(0)}% avg match)`
  : `FAIL: Insights too generic or inaccurate (${testResults.passed}/${testResults.totalTests} stages, ${avgMatchRate.toFixed(0)}% avg match)`;

testResults.averageMatchRate = avgMatchRate;

// Save JSON report
const reportPath = path.join(process.cwd(), 'test-insight-accuracy-report.json');
fs.writeFileSync(reportPath, JSON.stringify(testResults, null, 2));

console.log(`\n${colors.blue}📄 JSON report saved: ${reportPath}${colors.reset}`);

// Generate markdown report
const mdReport = generateMarkdownReport(testResults);
const mdReportPath = path.join(process.cwd(), 'TEST_REPORT_INSIGHT_ACCURACY.md');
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

  return `# TEST 9: Insight Accuracy - Keyword Lifecycle Analysis

**Test Date:** ${new Date(results.timestamp).toLocaleString()}
**Overall Status:** ${passEmoji} **${overallStatus}**
**Pass Rate:** ${results.passRate}%
**Tests:** ${results.passed}/${results.totalTests} passed

## Pass Criteria
- ✅ **PASS:** ≥5/6 stages have relevant, specific insights
- ❌ **FAIL:** <5 stages OR insights too generic

---

## Test Results

### Summary
${results.summary}

**Average Keyword Match Rate:** ${results.averageMatchRate.toFixed(1)}%

---

## Stage-by-Stage Analysis

${Object.keys(results.stageInsights).map(stageKey => {
  const insight = results.stageInsights[stageKey];
  const status = insight.matchRate >= 16.67 ? '✅ PASS' : '❌ FAIL';
  const expected = expectedInsights[stageKey];

  return `### ${insight.stage} (${stageKey})

**Status:** ${status}
**Match Rate:** ${insight.matchRate.toFixed(0)}% (${insight.matched.length}/${insight.matched.length + insight.missing.length} keywords)

**Actual Insight:**
> ${insight.tooltip}

**Expected Keywords:** ${expected.keywords.join(', ')}

**Analysis:**
- ✅ **Matched:** ${insight.matched.length > 0 ? insight.matched.join(', ') : 'None'}
- ${insight.missing.length > 0 ? `❌ **Missing:** ${insight.missing.join(', ')}` : '✅ All keywords present'}

**Expected Characteristics:** ${expected.description}

---
`;
}).join('\n')}

## Quality Assessment

### Overall Insight Quality

**Rating:** ${results.averageMatchRate >= 50 ? '⭐⭐⭐⭐⭐ EXCELLENT' : results.averageMatchRate >= 30 ? '⭐⭐⭐⭐ GOOD' : results.averageMatchRate >= 15 ? '⭐⭐⭐ FAIR' : '⭐⭐ NEEDS IMPROVEMENT'}

| Metric | Value | Rating |
|--------|-------|--------|
| Average Match | ${results.averageMatchRate.toFixed(1)}% | ${results.averageMatchRate >= 50 ? '✅ Excellent' : results.averageMatchRate >= 30 ? '✅ Good' : results.averageMatchRate >= 15 ? '⚠️ Fair' : '❌ Poor'} |
| Stages Passing | ${results.passed}/${results.totalTests} | ${results.passed >= 5 ? '✅ Good' : '❌ Insufficient'} |
| Specificity | ${results.averageMatchRate >= 30 ? 'High' : results.averageMatchRate >= 15 ? 'Medium' : 'Low'} | ${results.averageMatchRate >= 30 ? '✅ Stage-specific' : '⚠️ Too generic'} |

${results.averageMatchRate >= 30 ? `
### Strengths
- ✅ Insights are specific to each lifecycle stage
- ✅ Clear guidance provided for users
- ✅ Stage characteristics well-communicated
- ✅ Actionable recommendations included
` : `
### Areas for Improvement
- ⚠️ Insights could be more stage-specific
- ⚠️ Include more characteristic keywords
- ⚠️ Provide clearer guidance for each stage
- ⚠️ Make implications more explicit
`}

---

## Recommendations

${results.recommendations.map((r, i) => `${i+1}. ${r}`).join('\n')}

${results.failed > 0 || results.averageMatchRate < 30 ? `
### Insight Writing Best Practices

**For Each Stage:**

**Awal Mula (Inception):**
- Mention: "emerging", "pionir", "peluang", "baru mulai"
- Emphasize: Pioneer opportunities, new topic
- Suggest: Be among first researchers

**Pertumbuhan (Growth):**
- Mention: "naik daun", "populer", "waktu tepat", "meningkat"
- Emphasize: Growing interest, good timing
- Suggest: Jump in now while expanding

**Matang (Maturity):**
- Mention: "mature", "stabil", "angle baru", "sudah banyak"
- Emphasize: Need for new perspectives
- Suggest: Find unique angle or niche

**Menurun (Decline):**
- Mention: "menurun", "melewati puncak", "berkurang"
- Emphasize: Past peak, declining interest
- Suggest: Consider more current topics

**Usang (Obsolete):**
- Mention: "outdated", "usang", "digantikan", "alternatif"
- Emphasize: No longer relevant
- Suggest: Use modern alternatives

**Stagnan (Stagnant):**
- Mention: "stagnan", "rendah", "niche", "kurang populer"
- Emphasize: Low volume, limited interest
- Suggest: Validate relevance externally

### Example Improvements

${Object.keys(results.stageInsights)
  .filter(key => results.stageInsights[key].matchRate < 30)
  .map(key => {
    const insight = results.stageInsights[key];
    const expected = expectedInsights[key];
    return `
**${insight.stage}:**

Current:
> ${insight.tooltip}

Suggested (include ${insight.missing.slice(0, 2).join(' and ')}):
> ${generateSuggestedInsight(key, expected)}
`;
  }).join('\n')}
` : `
### Excellent Work! 🎉

All stage insights are **accurate and specific**:
- Clear stage characteristics communicated
- Actionable guidance provided
- Appropriate keywords used
- Users can understand implications

This professional implementation helps users make informed decisions about their research topics.
`}

---

## Overall Assessment

**Status:** ${overallStatus} (${results.passRate}%)

${results.passed >= 5 ? `
✅ **PASS** - Insights accurately match lifecycle stages

**Strengths:**
${Object.keys(results.stageInsights)
  .filter(key => results.stageInsights[key].matchRate >= 16.67)
  .map(key => {
    const insight = results.stageInsights[key];
    return `- ✅ **${insight.stage}:** ${insight.matchRate.toFixed(0)}% match - ${insight.matched.join(', ')}`;
  }).join('\n')}

**User Benefits:**
- Understand what each lifecycle stage means
- Get specific guidance for their research
- Make informed decisions about topics
- Recognize implications of each stage

${results.failed > 0 ? `
**Room for improvement:**
${Object.keys(results.stageInsights)
  .filter(key => results.stageInsights[key].matchRate < 16.67)
  .map(key => results.stageInsights[key].stage)
  .join(', ')} could be more specific
` : ''}
` : `
❌ **FAIL** - Insights too generic or inaccurate

Only ${results.passed}/${results.totalTests} stages have relevant insights.

**Issues:**
${Object.keys(results.stageInsights)
  .filter(key => results.stageInsights[key].matchRate < 16.67)
  .map(key => {
    const insight = results.stageInsights[key];
    return `- ❌ **${insight.stage}:** Missing ${insight.missing.slice(0, 3).join(', ')}`;
  }).join('\n')}

**Impact:**
- Users may not understand stage implications
- Generic advice doesn't help decision-making
- Missed opportunity for guidance
- Reduced value of lifecycle analysis

**Priority:** MEDIUM - Improve insights for better UX
`}

---

*Generated by TEST 9: Insight Accuracy test suite*
*File tested: views/public/statistics.ejs*
*Test completed: ${new Date().toLocaleString()}*
`;
}

function generateSuggestedInsight(stageKey, expected) {
  const suggestions = {
    'Inception': 'FASE AWAL MULA: Keyword baru mulai muncul sebagai topik emerging. Volume penelitian masih sedikit. Ini adalah peluang untuk penelitian pionir - Anda bisa jadi yang pertama meneliti topik ini di institusi.',
    'Growth': 'FASE PERTUMBUHAN: Keyword sedang naik daun! Jumlah penelitian meningkat dari tahun ke tahun. Topik ini sedang populer dan waktu yang tepat untuk terjun karena masih banyak ruang eksplorasi.',
    'Maturity': 'FASE MATANG: Keyword sudah mencapai puncak dan sekarang stabil. Topik sudah mature dengan banyak penelitian. Kalau pilih topik ini, pastikan punya angle baru supaya tidak duplikasi.',
    'Decline': 'FASE MENURUN: Keyword melewati masa puncak dan mulai berkurang peminatnya. Kemungkinan ada paradigm shift atau topik sudah terlalu banyak diteliti. Pertimbangkan keyword yang lebih spesifik atau modern.',
    'Obsolete': 'FASE USANG: Keyword sudah sangat jarang digunakan dan kemungkinan outdated. Topik mungkin digantikan teknologi/metode baru. Sebaiknya cari keyword alternatif yang lebih relevan dengan kondisi saat ini.',
    'Stagnant': 'FASE STAGNAN: Keyword memiliki volume rendah dan tidak ada tren pertumbuhan yang jelas. Mungkin topik terlalu niche atau kurang populer di institusi ini. Cek literatur eksternal untuk validasi relevansi.'
  };

  return suggestions[stageKey] || 'Insight for this stage needs improvement.';
}
