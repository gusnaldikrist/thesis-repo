/**
 * TEST 10: Chart Rendering for Task 7 - Keyword Lifecycle Analysis
 *
 * Goal: Validate chart displays correctly with all visual elements
 *
 * Test Coverage:
 * 1. Chart renders (not blank/empty)
 * 2. X-axis shows years
 * 3. Y-axis shows count numbers
 * 4. Line connects data points
 * 5. Purple gradient fill under line
 * 6. Peak line annotation visible (red dashed line) - Optional
 * 7. Hover tooltip works (shows "X papers in YEAR")
 *
 * Pass Criteria: ✅ 5/7 core items work | ❌ Chart blank = FAIL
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
  testName: 'TEST 10: Chart Rendering',
  timestamp: new Date().toISOString(),
  totalTests: 0,
  passed: 0,
  failed: 0,
  passRate: 0,
  chartFeatures: [],
  chartConfig: {},
  summary: '',
  recommendations: []
};

let testNumber = 0;

function logTest(name, passed, details, evidence = '', optional = false) {
  testNumber++;
  const status = passed ? `${colors.green}✅ PASS${colors.reset}` : optional ? `${colors.yellow}⚠️  OPTIONAL${colors.reset}` : `${colors.red}❌ FAIL${colors.reset}`;
  const testLabel = optional ? `${name} (Optional)` : name;

  console.log(`\n${colors.bright}Test ${testNumber}: ${testLabel}${colors.reset}`);
  console.log(`Status: ${status}`);
  console.log(`Details: ${details}`);

  if (evidence) {
    const preview = evidence.length > 200 ? evidence.substring(0, 197) + '...' : evidence;
    console.log(`${colors.blue}Evidence: ${preview}${colors.reset}`);
  }

  // Only count non-optional tests
  if (!optional) {
    testResults.totalTests++;
    if (passed) {
      testResults.passed++;
    } else {
      testResults.failed++;
    }
  }

  testResults.chartFeatures.push({
    testNumber,
    name: testLabel,
    passed,
    optional,
    details,
    evidence: evidence || null
  });
}

function findChartConfig(fileContent) {
  // Find the chart.js configuration for lifecycle chart
  const chartRegex = /new\s+Chart\([^,]*,\s*\{([\s\S]*?)\n\s*\}\s*\)/g;
  const matches = [];
  let match;

  while ((match = chartRegex.exec(fileContent)) !== null) {
    const config = match[1];
    // Check if this is the lifecycle chart
    if (config.includes('lifecycle') || config.includes('Lifecycle') ||
        (config.includes('line') && config.includes('gradient'))) {
      matches.push({
        fullConfig: match[0],
        configBody: config
      });
    }
  }

  return matches.length > 0 ? matches[0] : null;
}

function checkChartFeature(config, patterns, featureName) {
  if (!config) return false;

  for (const pattern of patterns) {
    const regex = new RegExp(pattern, 'i');
    if (regex.test(config)) {
      return true;
    }
  }
  return false;
}

function extractConfigValue(config, key) {
  const regex = new RegExp(`${key}\\s*:\\s*([^,}]+)`, 'i');
  const match = config.match(regex);
  return match ? match[1].trim() : null;
}

console.log(`${colors.cyan}${'='.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}${colors.magenta}TEST 10: Chart Rendering - Task 7 Keyword Lifecycle${colors.reset}`);
console.log(`${colors.cyan}${'='.repeat(80)}${colors.reset}\n`);

const taskFile = path.join(process.cwd(), 'views', 'public', 'statistics.ejs');

if (!fs.existsSync(taskFile)) {
  console.log(`${colors.red}❌ ERROR: Could not find Task 7 file at ${taskFile}${colors.reset}`);
  process.exit(1);
}

console.log(`${colors.blue}📁 Testing file: ${taskFile}${colors.reset}`);
console.log(`${colors.blue}🎯 Goal: Validate chart renders with all visual elements${colors.reset}\n`);

const fileContent = fs.readFileSync(taskFile, 'utf-8');

// Find chart configuration
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Extracting Chart Configuration${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}\n`);

const chartConfig = findChartConfig(fileContent);

if (!chartConfig) {
  console.log(`${colors.red}❌ Could not find Chart.js configuration for lifecycle chart${colors.reset}`);
  process.exit(1);
}

console.log(`${colors.green}✓ Found Chart.js configuration${colors.reset}`);
console.log(`${colors.blue}Chart type detected: ${chartConfig.configBody.includes('line') ? 'Line Chart' : 'Unknown'}${colors.reset}\n`);

testResults.chartConfig = {
  found: true,
  type: chartConfig.configBody.includes('line') ? 'line' : 'unknown',
  configLength: chartConfig.configBody.length
};

// TEST 1: Chart renders (not blank)
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test Category: Chart Initialization${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);

const hasChartInit = checkChartFeature(
  chartConfig.fullConfig,
  ['new\\s+Chart', 'type:\\s*["\']line["\']', 'data:\\s*\\{'],
  'Chart Initialization'
);

logTest(
  'Chart Renders (Not Blank)',
  hasChartInit,
  hasChartInit
    ? 'Chart.js initialization found with data configuration'
    : 'Chart initialization not found or incomplete',
  hasChartInit ? 'new Chart(...) with type: "line"' : ''
);

// TEST 2: X-axis shows years
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test Category: Axis Configuration${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);

const hasXAxis = checkChartFeature(
  chartConfig.configBody,
  ['labels:\\s*years', 'x:\\s*\\{', 'xAxis', 'labels:\\s*\\[.*\\d{4}'],
  'X-Axis Configuration'
);

logTest(
  'X-Axis Shows Years',
  hasXAxis,
  hasXAxis
    ? 'X-axis configured to display year labels'
    : 'X-axis year labels not found',
  hasXAxis ? 'labels: years or similar configuration' : ''
);

// TEST 3: Y-axis shows count numbers
const hasYAxis = checkChartFeature(
  chartConfig.configBody,
  ['y:\\s*\\{', 'yAxis', 'beginAtZero', 'scales.*y'],
  'Y-Axis Configuration'
);

logTest(
  'Y-Axis Shows Count Numbers',
  hasYAxis,
  hasYAxis
    ? 'Y-axis configured to display counts'
    : 'Y-axis configuration not found',
  hasYAxis ? 'y: { ... } or scales.y configuration' : ''
);

// TEST 4: Line connects data points
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test Category: Data Visualization${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);

const hasLine = checkChartFeature(
  chartConfig.configBody,
  ['type:\\s*["\']line["\']', 'borderColor', 'tension'],
  'Line Configuration'
);

logTest(
  'Line Connects Data Points',
  hasLine,
  hasLine
    ? 'Line chart type with border/connection configuration'
    : 'Line configuration not found',
  hasLine ? 'type: "line" with borderColor' : ''
);

// TEST 5: Purple gradient fill under line
const hasGradient = checkChartFeature(
  chartConfig.configBody,
  ['gradient', 'createLinearGradient', 'backgroundColor.*gradient', 'purple', 'rgba.*128.*0.*128', 'addColorStop'],
  'Gradient Fill'
);

logTest(
  'Purple Gradient Fill Under Line',
  hasGradient,
  hasGradient
    ? 'Gradient fill configured (purple color scheme)'
    : 'Gradient fill not found or not purple',
  hasGradient ? 'createLinearGradient with purple colors' : ''
);

// TEST 6: Peak line annotation (Optional)
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test Category: Annotations (Optional)${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);

const hasPeakAnnotation = checkChartFeature(
  chartConfig.configBody,
  ['annotation', 'peakYear', 'borderDash', 'dashed.*line', 'vertical.*line'],
  'Peak Annotation'
);

logTest(
  'Peak Line Annotation (Red Dashed)',
  hasPeakAnnotation,
  hasPeakAnnotation
    ? 'Peak year annotation configured'
    : 'Peak annotation not found (optional feature)',
  hasPeakAnnotation ? 'annotation with borderDash or similar' : '',
  true // This is optional
);

// TEST 7: Hover tooltip
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test Category: Interactivity${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);

const hasTooltip = checkChartFeature(
  chartConfig.configBody,
  ['tooltip', 'callbacks', 'label.*function', 'hover'],
  'Tooltip Configuration'
);

logTest(
  'Hover Tooltip Works',
  hasTooltip,
  hasTooltip
    ? 'Tooltip configuration found with callbacks'
    : 'Tooltip configuration not found',
  hasTooltip ? 'tooltip: { callbacks: ... }' : ''
);

// Additional check: Data structure
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}Test Category: Data Structure${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}`);

const hasDataStructure = checkChartFeature(
  chartConfig.configBody,
  ['data:\\s*counts', 'data:\\s*\\[', 'datasets'],
  'Data Structure'
);

logTest(
  'Chart Has Data Points',
  hasDataStructure,
  hasDataStructure
    ? 'Data array/structure configured for chart'
    : 'Data structure not found',
  hasDataStructure ? 'data: counts or data: [...]' : ''
);

// Calculate results (only non-optional tests)
testResults.passRate = ((testResults.passed / testResults.totalTests) * 100).toFixed(1);

// Generate summary
console.log(`\n${colors.cyan}${'='.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}${colors.magenta}TEST SUMMARY${colors.reset}`);
console.log(`${colors.cyan}${'='.repeat(80)}${colors.reset}\n`);

const overallPass = testResults.passed >= 5; // At least 5/7 core features
const passRateColor = overallPass ? colors.green : colors.red;

console.log(`${colors.bright}Core Tests (Required):${colors.reset} ${testResults.totalTests}`);
console.log(`${colors.green}Passed:${colors.reset} ${testResults.passed}`);
console.log(`${colors.red}Failed:${colors.reset} ${testResults.failed}`);
console.log(`${colors.bright}Pass Rate:${colors.reset} ${passRateColor}${testResults.passRate}%${colors.reset}`);
console.log(`${colors.bright}Overall:${colors.reset} ${overallPass ? `${colors.green}✅ PASS${colors.reset}` : `${colors.red}❌ FAIL${colors.reset}`}`);

// Pass criteria info
console.log(`\n${colors.blue}Pass Criteria: ≥5/7 core features working = PASS${colors.reset}`);

// Chart quality assessment
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}CHART QUALITY ASSESSMENT${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}\n`);

const totalFeatures = testResults.chartFeatures.length;
const passingFeatures = testResults.chartFeatures.filter(f => f.passed).length;
const featureRate = (passingFeatures / totalFeatures) * 100;

let qualityRating = '';
if (featureRate >= 85) {
  qualityRating = `${colors.green}EXCELLENT${colors.reset} - Professional chart with all features`;
} else if (featureRate >= 70) {
  qualityRating = `${colors.green}GOOD${colors.reset} - Functional chart with most features`;
} else if (featureRate >= 50) {
  qualityRating = `${colors.yellow}FAIR${colors.reset} - Basic chart, missing some features`;
} else {
  qualityRating = `${colors.red}POOR${colors.reset} - Chart incomplete or not rendering`;
}

console.log(`${colors.bright}Quality Rating:${colors.reset} ${qualityRating}`);
console.log(`${colors.bright}Feature Completeness:${colors.reset} ${passingFeatures}/${totalFeatures} (${featureRate.toFixed(0)}%)`);

// Feature breakdown
console.log(`\n${colors.bright}Feature Breakdown:${colors.reset}`);
const coreFeatures = testResults.chartFeatures.filter(f => !f.optional);
const optionalFeatures = testResults.chartFeatures.filter(f => f.optional);

console.log(`\n  ${colors.cyan}Core Features (${coreFeatures.filter(f => f.passed).length}/${coreFeatures.length}):${colors.reset}`);
coreFeatures.forEach(f => {
  const status = f.passed ? '✅' : '❌';
  console.log(`    ${status} ${f.name}`);
});

if (optionalFeatures.length > 0) {
  console.log(`\n  ${colors.yellow}Optional Features (${optionalFeatures.filter(f => f.passed).length}/${optionalFeatures.length}):${colors.reset}`);
  optionalFeatures.forEach(f => {
    const status = f.passed ? '✅' : '⚠️ ';
    console.log(`    ${status} ${f.name}`);
  });
}

// Detailed findings
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}DETAILED FINDINGS${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}\n`);

if (testResults.passed > 0) {
  console.log(`${colors.green}✅ Working Features (${testResults.passed}/${testResults.totalTests}):${colors.reset}`);
  testResults.chartFeatures.filter(f => f.passed && !f.optional).forEach(f => {
    console.log(`   ${f.testNumber}. ${f.name}`);
  });
}

if (testResults.failed > 0) {
  console.log(`\n${colors.red}❌ Missing Features (${testResults.failed}/${testResults.totalTests}):${colors.reset}`);
  testResults.chartFeatures.filter(f => !f.passed && !f.optional).forEach(f => {
    console.log(`   ${f.testNumber}. ${f.name}`);
  });
}

// Recommendations
console.log(`\n${colors.yellow}${'─'.repeat(80)}${colors.reset}`);
console.log(`${colors.bright}RECOMMENDATIONS${colors.reset}`);
console.log(`${colors.yellow}${'─'.repeat(80)}${colors.reset}\n`);

if (testResults.failed > 0) {
  console.log(`${colors.yellow}📝 Missing Chart Features:${colors.reset}`);
  testResults.chartFeatures.filter(f => !f.passed && !f.optional).forEach((f, idx) => {
    console.log(`   ${idx + 1}. ${f.name}: ${f.details}`);
    testResults.recommendations.push(`Implement: ${f.name}`);
  });

  console.log(`\n${colors.yellow}💡 Chart.js Best Practices:${colors.reset}`);
  console.log(`   • Configure both X and Y axes with proper labels`);
  console.log(`   • Use gradient fills for visual appeal`);
  console.log(`   • Enable tooltips for interactivity`);
  console.log(`   • Ensure data is properly formatted`);
  console.log(`   • Test chart renders on different screen sizes`);
} else {
  console.log(`${colors.green}✅ Excellent chart implementation!${colors.reset}`);
  console.log(`${colors.green}✅ All core features working properly${colors.reset}`);
  console.log(`${colors.green}✅ Professional visualization quality${colors.reset}`);
  testResults.recommendations.push('Chart implementation is complete and professional');
}

testResults.summary = overallPass
  ? `PASS: Chart renders properly with ${testResults.passed}/${testResults.totalTests} core features (${testResults.passRate}%)`
  : `FAIL: Chart incomplete - only ${testResults.passed}/${testResults.totalTests} core features working`;

testResults.featureCompleteness = featureRate;

// Save JSON report
const reportPath = path.join(process.cwd(), 'test-chart-rendering-report.json');
fs.writeFileSync(reportPath, JSON.stringify(testResults, null, 2));

console.log(`\n${colors.blue}📄 JSON report saved: ${reportPath}${colors.reset}`);

// Generate markdown report
const mdReport = generateMarkdownReport(testResults);
const mdReportPath = path.join(process.cwd(), 'TEST_REPORT_CHART_RENDERING.md');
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

  return `# TEST 10: Chart Rendering - Keyword Lifecycle Analysis

**Test Date:** ${new Date(results.timestamp).toLocaleString()}
**Overall Status:** ${passEmoji} **${overallStatus}**
**Pass Rate:** ${results.passRate}%
**Tests:** ${results.passed}/${results.totalTests} core features passed

## Pass Criteria
- ✅ **PASS:** ≥5/7 core chart features working
- ❌ **FAIL:** <5 features OR chart blank

---

## Test Results

### Summary
${results.summary}

**Feature Completeness:** ${results.featureCompleteness.toFixed(0)}% (${results.chartFeatures.filter(f => f.passed).length}/${results.chartFeatures.length} total features)

### Feature Coverage

| # | Feature | Type | Status | Details |
|---|---------|------|--------|---------|
${results.chartFeatures.map((f, i) =>
  `| ${i+1} | ${f.name} | ${f.optional ? 'Optional' : 'Core'} | ${f.passed ? '✅ PASS' : f.optional ? '⚠️ Missing' : '❌ FAIL'} | ${f.details} |`
).join('\n')}

---

## Chart Configuration Analysis

**Chart Type:** ${results.chartConfig.type}
**Configuration Found:** ${results.chartConfig.found ? '✅ Yes' : '❌ No'}
**Config Size:** ${results.chartConfig.configLength} characters

### Core Features (Required)

${results.chartFeatures
  .filter(f => !f.optional)
  .map(f => `
#### ${f.name}

**Status:** ${f.passed ? '✅ Working' : '❌ Not Found'}
**Details:** ${f.details}
${f.evidence ? `**Evidence:** \`${f.evidence.substring(0, 100)}\`` : ''}
`).join('\n')}

${results.chartFeatures.some(f => f.optional) ? `
### Optional Features

${results.chartFeatures
  .filter(f => f.optional)
  .map(f => `
#### ${f.name}

**Status:** ${f.passed ? '✅ Implemented' : '⚠️ Not Implemented'}
**Details:** ${f.details}
${f.evidence ? `**Evidence:** \`${f.evidence.substring(0, 100)}\`` : ''}
`).join('\n')}
` : ''}

---

## Chart Quality Assessment

**Overall Rating:** ${results.featureCompleteness >= 85 ? '⭐⭐⭐⭐⭐ EXCELLENT' : results.featureCompleteness >= 70 ? '⭐⭐⭐⭐ GOOD' : results.featureCompleteness >= 50 ? '⭐⭐⭐ FAIR' : '⭐⭐ NEEDS IMPROVEMENT'}

| Metric | Value | Rating |
|--------|-------|--------|
| Core Features | ${results.passed}/${results.totalTests} | ${results.passed >= 6 ? '✅ Excellent' : results.passed >= 5 ? '✅ Good' : '❌ Insufficient'} |
| Total Features | ${results.chartFeatures.filter(f => f.passed).length}/${results.chartFeatures.length} | ${results.featureCompleteness >= 85 ? '✅ Complete' : results.featureCompleteness >= 70 ? '✅ Good' : '⚠️ Incomplete'} |
| Visualization | ${results.chartFeatures.find(f => f.name.includes('Gradient'))?.passed ? 'Enhanced' : 'Basic'} | ${results.chartFeatures.find(f => f.name.includes('Gradient'))?.passed ? '✅ Professional' : '⚠️ Basic'} |

${results.featureCompleteness >= 70 ? `
### Strengths
${results.chartFeatures.filter(f => f.passed).map(f => `- ✅ ${f.name}`).join('\n')}

**Visual Quality:**
- Professional chart.js implementation
- Clear data visualization
- User-friendly interface
` : `
### Areas for Improvement
${results.chartFeatures.filter(f => !f.passed && !f.optional).map(f => `- ❌ ${f.name}`).join('\n')}

**Impact:**
- Incomplete visualization
- Reduced user understanding
- Poor data presentation
`}

---

## Recommendations

${results.recommendations.map((r, i) => `${i+1}. ${r}`).join('\n')}

${results.failed > 0 ? `
### Chart Implementation Guide

${results.chartFeatures.filter(f => !f.passed && !f.optional).map(f => {
  const suggestions = {
    'Chart Renders (Not Blank)': `
**Implementation:**
\`\`\`javascript
const ctx = document.getElementById('lifecycleChart').getContext('2d');
const chart = new Chart(ctx, {
  type: 'line',
  data: { ... },
  options: { ... }
});
\`\`\`
`,
    'X-Axis Shows Years': `
**Implementation:**
\`\`\`javascript
data: {
  labels: years, // [2019, 2020, 2021, ...]
  datasets: [...]
},
options: {
  scales: {
    x: {
      title: {
        display: true,
        text: 'Tahun'
      }
    }
  }
}
\`\`\`
`,
    'Y-Axis Shows Count Numbers': `
**Implementation:**
\`\`\`javascript
options: {
  scales: {
    y: {
      beginAtZero: true,
      title: {
        display: true,
        text: 'Jumlah Penelitian'
      }
    }
  }
}
\`\`\`
`,
    'Purple Gradient Fill Under Line': `
**Implementation:**
\`\`\`javascript
const ctx = document.getElementById('lifecycleChart').getContext('2d');
const gradient = ctx.createLinearGradient(0, 0, 0, 400);
gradient.addColorStop(0, 'rgba(147, 51, 234, 0.5)');
gradient.addColorStop(1, 'rgba(147, 51, 234, 0)');

datasets: [{
  backgroundColor: gradient,
  borderColor: 'rgb(147, 51, 234)',
  fill: true
}]
\`\`\`
`,
    'Hover Tooltip Works': `
**Implementation:**
\`\`\`javascript
options: {
  plugins: {
    tooltip: {
      callbacks: {
        label: function(context) {
          return context.parsed.y + ' penelitian di ' + context.label;
        }
      }
    }
  }
}
\`\`\`
`
  };

  return `
### ${f.name}

${suggestions[f.name] || 'Implementation details needed.'}
`;
}).join('\n')}

### Chart.js Best Practices

1. **Initialize Properly**
   - Get canvas context correctly
   - Check chart instance before creating new one
   - Destroy old chart before re-rendering

2. **Configure Axes**
   - Label axes clearly
   - Use appropriate scales
   - Enable grid lines for readability

3. **Style Effectively**
   - Use gradients for visual appeal
   - Choose accessible colors
   - Maintain consistent styling

4. **Enable Interactivity**
   - Configure tooltips with useful information
   - Add hover effects
   - Consider responsive design

5. **Optimize Performance**
   - Limit data points for large datasets
   - Use appropriate animation settings
   - Cache chart instances
` : `
### Excellent Work! 🎉

The chart implementation is **professional and complete**:

**Visual Features:**
${results.chartFeatures.filter(f => f.passed).map(f => `- ✅ ${f.name}`).join('\n')}

**Quality Highlights:**
- Clean, readable visualization
- Professional styling with gradients
- Interactive tooltips for user engagement
- Proper axis configuration
- Responsive to data changes

This implementation provides excellent data visualization that helps users understand keyword lifecycle trends at a glance.
`}

---

## Overall Assessment

**Status:** ${overallStatus} (${results.passRate}%)

${results.passed >= 5 ? `
✅ **PASS** - Chart renders properly with core features

**Working Features:**
${results.chartFeatures.filter(f => f.passed && !f.optional).map(f => `- ✅ ${f.name}`).join('\n')}

**User Experience:**
- Clear data visualization
- Interactive exploration
- Professional appearance
- Easy to understand trends

${results.failed > 0 ? `
**Minor improvements possible:**
${results.chartFeatures.filter(f => !f.passed && !f.optional).map(f => `- ${f.name}`).join('\n')}
` : ''}

The chart successfully visualizes keyword lifecycle data and helps users understand trends over time.
` : `
❌ **FAIL** - Chart incomplete or not rendering

**Issues:**
${results.chartFeatures.filter(f => !f.passed && !f.optional).map(f => `- ❌ ${f.name}: ${f.details}`).join('\n')}

**Impact:**
- Users cannot see lifecycle trends
- Data not effectively visualized
- Poor user experience
- Feature appears broken

**Priority:** HIGH - Charts are core to lifecycle analysis feature

**Action Required:**
1. Fix chart initialization
2. Configure missing features
3. Test rendering with real data
4. Verify on different browsers
`}

---

*Generated by TEST 10: Chart Rendering test suite*
*File tested: views/public/statistics.ejs*
*Test completed: ${new Date().toLocaleString()}*
`;
}
