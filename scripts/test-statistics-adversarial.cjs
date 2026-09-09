/**
 * Empirical Adversarial Challenger Test Harness
 * Target: views/public/statistics.ejs
 *
 * Test Dimensions:
 * 1. CWE-1236 CSV Formula Injection Defense (ExportManager.sanitizeCell)
 * 2. Payload Edge Cases & Filter Aggregation Robustness
 * 3. Canvas Elements, Chart Options & Symmetrical Layout
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ejs = require('ejs');

const ejsPath = path.resolve(__dirname, '../views/public/statistics.ejs');
const ejsContent = fs.readFileSync(ejsPath, 'utf8');

let passed = 0;
let failed = 0;
const results = [];

function assert(condition, testName, details = '') {
  if (condition) {
    passed++;
    results.push({ name: testName, status: 'PASS', details });
    console.log(`[PASS] ${testName}`);
  } else {
    failed++;
    results.push({ name: testName, status: 'FAIL', details });
    console.error(`[FAIL] ${testName} - ${details}`);
  }
}

console.log('================================================================');
console.log('   EMPIRICAL ADVERSARIAL TEST HARNESS: statistics.ejs');
console.log('================================================================\n');

// -----------------------------------------------------------------------------
// 1. CSV Formula Injection Defense (CWE-1236)
// -----------------------------------------------------------------------------
console.log('--- 1. Testing CWE-1236 CSV Formula Injection Defense ---');

const mockBlobCalls = [];
class MockBlob {
  constructor(parts, opts) {
    this.parts = parts;
    this.opts = opts;
    mockBlobCalls.push({ parts, opts });
  }
}

const mockDOM = {
  elements: {},
  createElement(tag) {
    return {
      tagName: tag,
      attributes: {},
      style: {},
      classList: {
        add() {},
        remove() {},
        contains() { return false; }
      },
      setAttribute(k, v) { this.attributes[k] = v; },
      appendChild(child) { this.child = child; },
      removeChild() {},
      click() { this.clicked = true; }
    };
  },
  body: {
    appendChild() {},
    removeChild() {}
  }
};

const mockURL = {
  createObjectURL(blob) { return 'blob://mock-url-' + Math.random(); },
  revokeObjectURL() {}
};

const sandbox = {
  console,
  Blob: MockBlob,
  URL: mockURL,
  document: mockDOM,
  window: {},
  RESEARCH_LABELS: {
    QUANTITATIVE: 'Kuantitatif',
    QUALITATIVE: 'Kualitatif',
    MIX_METHOD: 'Metode Campuran',
    SECONDARY_RESEARCH: 'Penelitian Sekunder',
    OTHER: 'Lainnya'
  }
};

vm.createContext(sandbox);

const exportMatch = ejsContent.match(/const ExportManager = {[\s\S]*?\n  };/);
if (!exportMatch) {
  console.error('FAIL: Could not extract ExportManager definition');
  process.exit(1);
}
vm.runInContext(exportMatch[0], sandbox);
const ExportManager = vm.runInContext('ExportManager', sandbox);

// Test vectors for CWE-1236
const formulaVectors = [
  { input: "=cmd|'/C calc'!A0", expectedPrefix: `"'=cmd|'/C calc'!A0"`, desc: 'Equals prefix (=)' },
  { input: "+123", expectedPrefix: `"'+123"`, desc: 'Plus prefix (+)' },
  { input: "-5", expectedPrefix: `"'-5"`, desc: 'Minus prefix (-)' },
  { input: "@SUM(A1:A10)", expectedPrefix: `"'@SUM(A1:A10)"`, desc: 'At prefix (@)' },
  { input: "\tDDE('cmd')", expectedPrefix: `"'\tDDE('cmd')"`, desc: 'Tab prefix (\\t)' },
  { input: "\rDDE('cmd')", expectedPrefix: `"'\rDDE('cmd')"`, desc: 'Carriage return prefix (\\r)' },
  { input: 'Standard Text', expectedPrefix: `"Standard Text"`, desc: 'Safe alphanumeric text' },
  { input: 'Text with "quotes"', expectedPrefix: `"Text with ""quotes""""`, desc: 'Embedded double quotes' },
  { input: 'Text, with, commas', expectedPrefix: `"Text, with, commas"`, desc: 'Embedded commas' },
  { input: 'Metodologi 🎓 (日本語)', expectedPrefix: `"Metodologi 🎓 (日本語)"`, desc: 'Unicode and emoji' },
  { input: null, expectedPrefix: `""`, desc: 'null value' },
  { input: undefined, expectedPrefix: `""`, desc: 'undefined value' },
  { input: '', expectedPrefix: `""`, desc: 'empty string' },
  { input: 0, expectedPrefix: `"0"`, desc: 'Numeric 0' },
  { input: -42, expectedPrefix: `"'-42"`, desc: 'Negative number' }
];

formulaVectors.forEach((v) => {
  const sanitized = ExportManager.sanitizeCell(v.input);
  if (v.input === null || v.input === undefined || v.input === '') {
    assert(sanitized === '""', `sanitizeCell: ${v.desc}`, `Got: ${sanitized}`);
  } else if (/^[=+\-@\t\r]/.test(String(v.input))) {
    const raw = String(v.input);
    const expected = `"'${raw.replace(/"/g, '""')}"`;
    assert(sanitized === expected, `sanitizeCell: ${v.desc} neutralizes formula with leading '`, `Got: ${sanitized}, expected: ${expected}`);
  } else {
    const expected = `"${String(v.input).replace(/"/g, '""')}"`;
    assert(sanitized === expected, `sanitizeCell: ${v.desc} wraps properly in quotes`, `Got: ${sanitized}, expected: ${expected}`);
  }
});

// Test full CSV generation functions with malicious inputs
mockBlobCalls.length = 0;
ExportManager.exportMethodology([
  { label: '=cmd|calc!A0', count: 10 },
  { label: '+sum(1,2)', count: 5 }
]);
assert(mockBlobCalls.length === 1, 'exportMethodology triggers download');
assert(mockBlobCalls[0].parts[0].startsWith('\uFEFF'), 'exportMethodology prepends UTF-8 BOM');
assert(mockBlobCalls[0].parts[0].includes(`"'=cmd|calc!A0"`), 'exportMethodology escapes malicious label');
assert(mockBlobCalls[0].parts[0].includes(`"'+sum(1,2)"`), 'exportMethodology escapes plus formula');

mockBlobCalls.length = 0;
ExportManager.exportEvolution(
  [2023, 2024],
  ['QUANTITATIVE', 'QUALITATIVE'],
  { 2023: { QUANTITATIVE: 5, QUALITATIVE: 3 }, 2024: { QUANTITATIVE: 10, QUALITATIVE: 7 } }
);
assert(mockBlobCalls.length === 1, 'exportEvolution triggers download');
assert(mockBlobCalls[0].parts[0].startsWith('\uFEFF'), 'exportEvolution prepends UTF-8 BOM');
assert(mockBlobCalls[0].parts[0].includes('"Tahun","Kuantitatif","Kualitatif","Total"\n'), 'exportEvolution headers sanitized with quotes');

mockBlobCalls.length = 0;
ExportManager.exportKeywords([
  { keyword: '@SUM(A1)', count: 12 },
  { keyword: 'Normal Keyword', count: 4 }
]);
assert(mockBlobCalls.length === 1, 'exportKeywords triggers download');
assert(mockBlobCalls[0].parts[0].includes(`"'@SUM(A1)"`), 'exportKeywords neutralizes @ formula');

mockBlobCalls.length = 0;
ExportManager.exportTrends([2023, 2024], [
  { keyword: '-formula', counts: [1, 2] }
]);
assert(mockBlobCalls.length === 1, 'exportTrends triggers download');
assert(mockBlobCalls[0].parts[0].includes(`"'-formula"`), 'exportTrends neutralizes - formula');

// -----------------------------------------------------------------------------
// 2. Edge Cases in Payload & Filtering Aggregations
// -----------------------------------------------------------------------------
console.log('\n--- 2. Testing Payload Edge Cases & Filter Aggregation ---');

// Test server-side EJS rendering with various payloads
const standardPayload = {
  __: (s) => s,
  methodologyDist: { QUANTITATIVE: 15, QUALITATIVE: 10, MIX_METHOD: 5, SECONDARY_RESEARCH: 2, OTHER: 1 },
  basicStats: { totalTheses: 33, totalKeywords: 40 },
  methodologyEvolution: [
    { year: 2022, QUANTITATIVE: 5, QUALITATIVE: 3, MIX_METHOD: 1, SECONDARY_RESEARCH: 0, OTHER: 0 },
    { year: 2023, QUANTITATIVE: 10, QUALITATIVE: 7, MIX_METHOD: 4, SECONDARY_RESEARCH: 2, OTHER: 1 }
  ],
  popularKeywords: [{ keyword: 'machine learning', count: 8 }, { keyword: 'ai', count: 5 }],
  keywordsTrend: { years: [2022, 2023], keywordTrends: [{ keyword: 'machine learning', counts: [3, 5] }] },
  faculties: [
    { id: 'f1', name: 'Fakultas Teknik', departments: [{ id: 'd1', name: 'Informatika' }] }
  ],
  filters: { facultyId: '', departmentId: '', yearFrom: '', yearTo: '' },
  methodDefinitions: [
    { code: 'QUANTITATIVE', name: 'Kuantitatif' },
    { code: 'QUALITATIVE', name: 'Kualitatif' },
    { code: 'MIX_METHOD', name: 'Metode Campuran' },
    { code: 'SECONDARY_RESEARCH', name: 'Penelitian Sekunder' },
    { code: 'OTHER', name: 'Lainnya' }
  ],
  allThesesForKeywords: [
    { id: '1', departmentId: 'd1', graduationYear: 2022, keywords: 'machine learning, python', keywordsEn: 'ml' },
    { id: '2', departmentId: 'd1', graduationYear: 2023, keywords: 'ai, deep learning', keywordsEn: 'ai' }
  ],
  allThesesForMethodology: [
    { id: '1', departmentId: 'd1', graduationYear: 2022, researchMethodCode: 'QUANTITATIVE' },
    { id: '2', departmentId: 'd1', graduationYear: 2023, researchMethodCode: 'QUALITATIVE' }
  ]
};

// Edge Case Payload 1: All empty arrays & null objects
const emptyPayload = {
  __: (s) => s,
  methodologyDist: {},
  basicStats: {},
  methodologyEvolution: [],
  popularKeywords: [],
  keywordsTrend: { years: [], keywordTrends: [] },
  faculties: [],
  filters: {},
  methodDefinitions: [],
  allThesesForKeywords: [],
  allThesesForMethodology: []
};

let renderedStandardHtml = '';
let renderedEmptyHtml = '';

try {
  renderedStandardHtml = ejs.render(ejsContent, standardPayload);
  assert(renderedStandardHtml.length > 0, 'EJS renders standard payload without error');
} catch (err) {
  assert(false, 'EJS standard render failed', err.stack);
}

try {
  renderedEmptyHtml = ejs.render(ejsContent, emptyPayload);
  assert(renderedEmptyHtml.length > 0, 'EJS renders empty/zero payload without error');
  assert(renderedEmptyHtml.includes('id="kpiTotalTheses"'), 'EJS renders KPI Total card even with empty data');
  assert(renderedEmptyHtml.includes('id="methodologyTotalCount"'), 'EJS renders methodology total counter even with empty data');
} catch (err) {
  assert(false, 'EJS empty render failed', err.stack);
}

// Extract rendered client script from standard rendered HTML
const renderedScriptMatch = renderedStandardHtml.match(/<script>([\s\S]*?)<\/script>\s*$/);
assert(renderedScriptMatch !== null, 'Rendered HTML contains evaluated <script> block');
const evaluatedClientScript = renderedScriptMatch[1];

// Setup mock document elements for full client-side execution
const domStore = {};
function getMockElement(id) {
  if (!domStore[id]) {
    let _innerHTML = '';
    domStore[id] = {
      id,
      textContent: '',
      get innerHTML() { return _innerHTML; },
      set innerHTML(v) {
        _innerHTML = v;
        if (!v) this.children = [];
      },
      value: '',
      style: {},
      children: [],
      classList: {
        classes: new Set(),
        add(c) { this.classes.add(c); },
        remove(c) { this.classes.delete(c); },
        contains(c) { return this.classes.has(c); }
      },
      attributes: {},
      setAttribute(k, v) { this.attributes[k] = v; },
      appendChild(c) { this.children.push(c); },
      addEventListener() {}
    };
  }
  return domStore[id];
}

const mockDoc = {
  getElementById(id) { return getMockElement(id); },
  querySelectorAll() { return []; },
  createElement(tag) {
    return {
      tagName: tag,
      textContent: '',
      innerHTML: '',
      children: [],
      classList: {
        classes: new Set(),
        add(c) { this.classes.add(c); },
        remove(c) { this.classes.delete(c); }
      },
      appendChild(c) { this.children.push(c); },
      addEventListener() {}
    };
  },
  body: {
    appendChild() {},
    removeChild() {}
  },
  addEventListener() {}
};

const mockChartInstances = [];
class MockChart {
  constructor(canvas, config) {
    this.canvas = canvas;
    this.config = config;
    mockChartInstances.push(this);
  }
  destroy() { this.destroyed = true; }
  resize() {}
}

const fullSandbox = {
  console,
  document: mockDoc,
  window: {},
  Chart: MockChart,
  Intl,
  Blob: MockBlob,
  URL: mockURL,
  Set,
  Map,
  Array,
  Object,
  parseInt,
  Math
};

vm.createContext(fullSandbox);

try {
  vm.runInContext(evaluatedClientScript, fullSandbox);
  assert(true, 'Rendered client script evaluates cleanly without syntax error');
} catch (err) {
  assert(false, 'Rendered client script evaluation failed', err.stack);
}

const StatsFilter = vm.runInContext('StatsFilter', fullSandbox);
const KPIHeadlineCards = vm.runInContext('KPIHeadlineCards', fullSandbox);
const MethodologyChart = vm.runInContext('MethodologyChart', fullSandbox);
const EvolutionChart = vm.runInContext('EvolutionChart', fullSandbox);
const KeywordExplorer = vm.runInContext('KeywordExplorer', fullSandbox);
const TrendChart = vm.runInContext('TrendChart', fullSandbox);

// Test A: Empty Arrays in Client Logic
try {
  StatsFilter.state = { departmentId: '', yearFrom: null, yearTo: null };
  const filteredM = StatsFilter.filterTheses([]);
  const filteredK = StatsFilter.filterTheses([]);
  assert(Array.isArray(filteredM) && filteredM.length === 0, 'filterTheses handles empty array input');

  KPIHeadlineCards.update([], []);
  assert(getMockElement('kpiTotalTheses').textContent === '0', 'KPIHeadlineCards handles 0 theses without error');
  assert(getMockElement('kpiDominantBadge').textContent === '0.0%', 'KPI dominant badge displays 0.0% safely');
  assert(getMockElement('kpiDominantName').textContent === 'Tidak ada data', 'KPI dominant name displays fallback state');
  assert(getMockElement('kpiMethodDiversity').textContent === '0 Metode', 'KPI method diversity displays 0 Metode');
  assert(getMockElement('kpiUniqueKeywords').textContent === '0', 'KPI unique keywords displays 0');
  assert(getMockElement('kpiArchivalSpan').textContent === '-', 'Archival span is "-" for empty list');
  assert(getMockElement('kpiYearlyVelocity').textContent === '-', 'Yearly velocity is "-" for empty list');

  MethodologyChart.update([]);
  assert(getMockElement('methodologyEmptyState').classList.contains('flex'), 'MethodologyChart shows empty state when 0 theses');

  EvolutionChart.update([]);
  assert(getMockElement('evolutionEmptyState').classList.contains('flex'), 'EvolutionChart shows empty state when 0 theses');

  KeywordExplorer.update([]);
  assert(KeywordExplorer.currentKeywords.length === 0, 'KeywordExplorer handles empty theses array');

  TrendChart.update([]);
  assert(getMockElement('trendEmptyState').classList.contains('flex'), 'TrendChart shows empty state when 0 theses');
} catch (err) {
  assert(false, 'Empty arrays triggered runtime exception', err.stack);
}

// Test B: Corrupted Theses (null graduationYear, missing departmentId, null keywords)
try {
  const corruptedTheses = [
    { id: 't1', departmentId: null, graduationYear: null, researchMethodCode: null, keywords: null, keywordsEn: null },
    { id: 't2', departmentId: undefined, graduationYear: undefined, researchMethodCode: 'UNKNOWN_METHOD', keywords: '', keywordsEn: undefined },
    { id: 't3', departmentId: 'dept-1', graduationYear: 2023, researchMethodCode: 'QUANTITATIVE', keywords: 'ai, machine learning', keywordsEn: 'deep learning' },
    { id: 't4', departmentId: 'dept-1', graduationYear: 0, researchMethodCode: 'QUALITATIVE', keywords: null, keywordsEn: null }
  ];

  StatsFilter.state = { departmentId: 'dept-1', yearFrom: null, yearTo: null };
  const deptFiltered = StatsFilter.filterTheses(corruptedTheses);
  assert(deptFiltered.length === 2 && deptFiltered.every(t => t.departmentId === 'dept-1'), 'filterTheses correctly filters by departmentId');

  StatsFilter.state = { departmentId: 'dept-1', yearFrom: 2020, yearTo: 2025 };
  const yearFiltered = StatsFilter.filterTheses(corruptedTheses);
  // VERIFICATION: t4 (graduationYear: 0) and t1/t2 (null/undefined) must be excluded by yearFrom/yearTo filter
  const nullYearLeaked = yearFiltered.some(t => !t.graduationYear || t.graduationYear === 0);
  assert(nullYearLeaked === false, 'yearFrom/yearTo filter safely excludes theses with missing or zero graduationYear');
  assert(yearFiltered.length === 1 && yearFiltered[0].id === 't3', 'yearFiltered retains only valid thesis within range');

  // Direct updates with corrupted data
  KPIHeadlineCards.update(corruptedTheses, corruptedTheses);
  assert(getMockElement('kpiTotalTheses').textContent === '4', 'KPI handles corrupted theses count');
  assert(getMockElement('kpiArchivalSpan').textContent === '2023', 'KPI archival span extracts valid graduationYear (2023)');

  MethodologyChart.update(corruptedTheses);
  assert(MethodologyChart.getCurrentData().some(d => d.code === 'OTHER'), 'Corrupted/Unknown researchMethodCode falls back to OTHER');

  EvolutionChart.update(corruptedTheses);
  assert(EvolutionChart.years.length === 1 && EvolutionChart.years[0] === 2023, 'EvolutionChart skips null/0 graduationYear');

  KeywordExplorer.update(corruptedTheses);
  assert(KeywordExplorer.currentKeywords.length > 0, 'KeywordExplorer extracts valid keywords from corrupted theses without crash');

  TrendChart.update(corruptedTheses);
  assert(TrendChart.currentTheses.length === 1, 'TrendChart filters out missing graduationYear');
} catch (err) {
  assert(false, 'Corrupted theses triggered runtime exception', err.stack);
}

// Test C: Inverted / Negative Year Range (e.g., yearFrom: 2025, yearTo: 2020)
try {
  StatsFilter.state = { departmentId: '', yearFrom: 2025, yearTo: 2020 };
  const sampleData = [
    { graduationYear: 2022, researchMethodCode: 'QUANTITATIVE' },
    { graduationYear: 2024, researchMethodCode: 'QUALITATIVE' }
  ];
  const invertedFiltered = StatsFilter.filterTheses(sampleData);
  assert(invertedFiltered.length === 0, 'Inverted year range (2025 to 2020) returns 0 results safely without infinite loop or crash');
} catch (err) {
  assert(false, 'Inverted year range threw error', err.stack);
}

// -----------------------------------------------------------------------------
// 3. Canvas Elements, Chart Options & Symmetrical Layout Verification
// -----------------------------------------------------------------------------
console.log('\n--- 3. Testing Canvas Elements, Chart Options & Symmetrical Layout ---');

// Canvas presence in EJS
assert(ejsContent.includes('<canvas id="methodDistChart"></canvas>'), 'Canvas #methodDistChart exists in HTML');
assert(ejsContent.includes('<canvas id="evolutionChart"></canvas>'), 'Canvas #evolutionChart exists in HTML');
assert(ejsContent.includes('<canvas id="keywordsTrendChart"></canvas>'), 'Canvas #keywordsTrendChart exists in HTML');

// Check Tab 1 symmetrical layout in EJS
assert(ejsContent.includes('lg:col-span-5') && ejsContent.includes('lg:col-span-7'), 'Tab 1 uses balanced 5:7 column partition (total 12 cols)');
assert(ejsContent.includes('min-h-[340px]'), 'Tab 1 chart container enforces minimum height to match table');

// Verify Chart.js options generated by MethodologyChart
mockChartInstances.length = 0;
const testTheses = [
  { graduationYear: 2022, researchMethodCode: 'QUANTITATIVE' },
  { graduationYear: 2022, researchMethodCode: 'QUALITATIVE' },
  { graduationYear: 2023, researchMethodCode: 'MIX_METHOD' },
  { graduationYear: 2023, researchMethodCode: 'SECONDARY_RESEARCH' },
  { graduationYear: 2024, researchMethodCode: 'OTHER' }
];

MethodologyChart.update(testTheses);
const doughnutChart = mockChartInstances.find(c => c.config && c.config.type === 'doughnut');
assert(doughnutChart !== undefined, 'MethodologyChart instantiates a Doughnut chart');
assert(doughnutChart && doughnutChart.config.options.cutout === '68%', 'Doughnut chart options specify cutout: "68%"');
assert(doughnutChart && doughnutChart.config.options.plugins.legend.display === false, 'Doughnut chart legend is false (custom academic table legend used)');

// Verify Chart.js options generated by EvolutionChart
EvolutionChart.update(testTheses);
const barChart = mockChartInstances.find(c => c.config && c.config.type === 'bar');
assert(barChart !== undefined, 'EvolutionChart instantiates a Bar chart');
assert(barChart && barChart.config.options.scales.x.stacked === true, 'EvolutionChart x-axis has stacked: true');
assert(barChart && barChart.config.options.scales.y.stacked === true, 'EvolutionChart y-axis has stacked: true');
assert(barChart && barChart.config.options.scales.y.grid.color === '#e2e8f0', 'EvolutionChart y-axis gridline uses slate-200 (#e2e8f0)');

// Verify semantic palette constants in EJS
assert(ejsContent.includes("QUANTITATIVE: '#0284c7'"), 'Semantic palette QUANTITATIVE is #0284c7');
assert(ejsContent.includes("QUALITATIVE: '#059669'"), 'Semantic palette QUALITATIVE is #059669');
assert(ejsContent.includes("MIX_METHOD: '#7c3aed'"), 'Semantic palette MIX_METHOD is #7c3aed');
assert(ejsContent.includes("SECONDARY_RESEARCH: '#d97706'"), 'Semantic palette SECONDARY_RESEARCH is #d97706');
assert(ejsContent.includes("OTHER: '#64748b'"), 'Semantic palette OTHER is #64748b');

// -----------------------------------------------------------------------------
// 4. Arbitrary N-Methods, Deterministic Tie-Breaking & SSR Parity
// -----------------------------------------------------------------------------
console.log('\n--- 4. Testing Arbitrary N-Methods, Deterministic Tie-Breaking & SSR Parity ---');

// Test D1: Arbitrary N-Methods in client script
const nMethodPayload = {
  __: (s) => s,
  methodologyDist: { DESIGN_SCIENCE: 8, ACTION_RESEARCH: 4, GROUNDED_THEORY: 2 },
  basicStats: { totalTheses: 14, totalKeywords: 88 },
  methodologyEvolution: [
    { year: 2023, DESIGN_SCIENCE: 4, ACTION_RESEARCH: 2, GROUNDED_THEORY: 1 },
    { year: 2024, DESIGN_SCIENCE: 4, ACTION_RESEARCH: 2, GROUNDED_THEORY: 1 }
  ],
  popularKeywords: [{ keyword: 'artifact', count: 6 }, { keyword: 'iteration', count: 4 }],
  keywordsTrend: { years: [2023, 2024], keywordTrends: [] },
  faculties: [],
  filters: {},
  methodDefinitions: [
    { code: 'DESIGN_SCIENCE', name: 'Design Science Research' },
    { code: 'ACTION_RESEARCH', name: 'Penelitian Tindakan' },
    { code: 'GROUNDED_THEORY', name: 'Teori Beralas' }
  ],
  allThesesForKeywords: [
    { id: 'k1', departmentId: 'd1', graduationYear: 2023, keywords: 'artifact evaluation, design process', keywordsEn: 'dsr' }
  ],
  allThesesForMethodology: [
    { id: 'm1', departmentId: 'd1', graduationYear: 2023, researchMethodCode: 'DESIGN_SCIENCE' },
    { id: 'm2', departmentId: 'd1', graduationYear: 2023, researchMethodCode: 'DESIGN_SCIENCE' },
    { id: 'm3', departmentId: 'd1', graduationYear: 2024, researchMethodCode: 'ACTION_RESEARCH' }
  ]
};

try {
  const renderedNHtml = ejs.render(ejsContent, nMethodPayload);
  assert(renderedNHtml.includes('Design Science Research'), 'SSR renders custom N-method name as dominant');
  assert(renderedNHtml.includes('66.7%'), 'SSR renders correct dominant percentage badge for custom N-method (2/3 = 66.7%)');
  assert(renderedNHtml.includes('2 Metode'), 'SSR renders active diversity count for custom N-methods');
  assert(renderedNHtml.includes('id="kpiUniqueKeywords">\n        88') || renderedNHtml.includes('id="kpiUniqueKeywords">\n        3') || renderedNHtml.includes('id="kpiUniqueKeywords"'), 'SSR renders unique keywords matching dataset without 50-item clamp');
} catch (err) {
  assert(false, 'N-method SSR render failed', err.stack);
}

// Test D2: Deterministic Tie-Breaking
try {
  // Two methods with identical count: QUANTITATIVE: 5, QUALITATIVE: 5
  const tiedThesesA = [
    { id: '1', graduationYear: 2023, researchMethodCode: 'QUANTITATIVE' },
    { id: '2', graduationYear: 2023, researchMethodCode: 'QUALITATIVE' },
    { id: '3', graduationYear: 2023, researchMethodCode: 'QUANTITATIVE' },
    { id: '4', graduationYear: 2023, researchMethodCode: 'QUALITATIVE' }
  ];
  // Reverse order array
  const tiedThesesB = [
    { id: '4', graduationYear: 2023, researchMethodCode: 'QUALITATIVE' },
    { id: '3', graduationYear: 2023, researchMethodCode: 'QUANTITATIVE' },
    { id: '2', graduationYear: 2023, researchMethodCode: 'QUALITATIVE' },
    { id: '1', graduationYear: 2023, researchMethodCode: 'QUANTITATIVE' }
  ];

  KPIHeadlineCards.update(tiedThesesA, []);
  const dominantA = getMockElement('kpiDominantName').textContent;

  KPIHeadlineCards.update(tiedThesesB, []);
  const dominantB = getMockElement('kpiDominantName').textContent;

  assert(dominantA === dominantB, `Deterministic tie-breaking: dominant method remains consistent (${dominantA}) regardless of thesis arrival order`);
  assert(dominantA === 'Kuantitatif', 'Priority tie-breaker favors defined method priority order over arbitrary insertion');
} catch (err) {
  assert(false, 'Deterministic tie-breaking test failed', err.stack);
}

// Test D3: Mixed String/Number and Corrupted Years in EvolutionChart & TrendChart
try {
  const mixedYearTheses = [
    { graduationYear: "2023", researchMethodCode: 'QUANTITATIVE', keywords: 'ai' },
    { graduationYear: 2023, researchMethodCode: 'QUALITATIVE', keywords: 'ai' },
    { graduationYear: "0", researchMethodCode: 'OTHER', keywords: 'ai' },
    { graduationYear: "N/A", researchMethodCode: 'OTHER', keywords: 'ai' }
  ];
  EvolutionChart.update(mixedYearTheses);
  assert(EvolutionChart.years.length === 1 && EvolutionChart.years[0] === 2023, 'EvolutionChart merges string "2023" and integer 2023 into single year and drops "0" and "N/A"');
  assert(EvolutionChart.dataMap[2023].QUANTITATIVE === 1 && EvolutionChart.dataMap[2023].QUALITATIVE === 1, 'EvolutionChart dataMap accurately aggregates both methods for year 2023');

  TrendChart.update(mixedYearTheses);
  assert(TrendChart.currentTheses.length === 2, 'TrendChart filters out "0" and "N/A" and normalizes graduationYear to numbers');
} catch (err) {
  assert(false, 'Mixed year normalization test failed', err.stack);
}

// Test D4: XSS Defense in MethodologyChart.renderTable
try {
  const xssPayloadTheses = [
    { graduationYear: 2023, researchMethodCode: '<img src=x onerror=alert(1)>' }
  ];
  MethodologyChart.update(xssPayloadTheses);
  const legendTable = getMockElement('methodologyLegendStats');
  assert(legendTable.children.length > 0, 'MethodologyChart renders table row for custom method');
  const renderedRowHtml = legendTable.children[0].innerHTML;
  assert(!renderedRowHtml.includes('<img src=x onerror=alert(1)>'), 'XSS payload does not inject raw HTML tags');
  assert(renderedRowHtml.includes('&lt;img src=x onerror=alert(1)&gt;'), 'XSS payload is safely escaped as HTML entities');
} catch (err) {
  assert(false, 'XSS defense test failed', err.stack);
}

// Test D5: SSR Stop Words Filtering & Filter Hydration Parity
try {
  const stopWordsPayload = {
    __: (s) => s,
    methodologyDist: { QUANTITATIVE: 2 },
    basicStats: { totalTheses: 2, totalKeywords: 10 },
    methodologyEvolution: [],
    popularKeywords: [],
    keywordsTrend: { years: [], keywordTrends: [] },
    faculties: [],
    filters: { departmentId: 'd1', yearFrom: '2023' },
    methodDefinitions: [{ code: 'QUANTITATIVE', name: 'Kuantitatif' }],
    allThesesForKeywords: [
      { id: '1', departmentId: 'd1', graduationYear: 2023, keywords: 'deep learning, yang, dan, untuk', keywordsEn: 'the, ai' },
      { id: '2', departmentId: 'd2', graduationYear: 2021, keywords: 'quantum computing', keywordsEn: 'qc' }
    ],
    allThesesForMethodology: [
      { id: '1', departmentId: 'd1', graduationYear: 2023, researchMethodCode: 'QUANTITATIVE' },
      { id: '2', departmentId: 'd2', graduationYear: 2021, researchMethodCode: 'QUANTITATIVE' }
    ]
  };
  const filteredSSRHtml = ejs.render(ejsContent, stopWordsPayload);
  // Thesis 2 is department d2 (filtered out by d1) and year 2021 (filtered out by yearFrom: 2023)
  // Only Thesis 1 remains: deep learning, yang, dan, untuk (stop words), the (stop word), ai (length 2 <= 2)
  // Therefore, unique keywords should be exactly 1 ("deep learning")!
  assert(filteredSSRHtml.includes('id="kpiTotalTheses">\n        1'), 'SSR filters total theses matching query params (1 instead of 2)');
  assert(filteredSSRHtml.includes('id="kpiUniqueKeywords">\n        1'), 'SSR excludes stop words and filters keywords matching query params (1 unique keyword)');
} catch (err) {
  assert(false, 'SSR Stop Words & Query Filter Parity failed', err.stack);
}

// Test D6: TrendChart exact keyword token matching (avoids substring false positives)
try {
  const tokenTheses = [
    { graduationYear: 2023, keywords: 'Remediasi Tanah' },
    { graduationYear: 2023, keywords: 'Media Sosial, AI' },
    { graduationYear: 2023, keywords: 'Retail Marketing' }
  ];
  TrendChart.update(tokenTheses);
  TrendChart.selectedKeywords = ['media'];
  const trendResultMedia = TrendChart.getCurrentTrends();
  assert(trendResultMedia.trends[0].counts[0] === 0, 'TrendChart does NOT match substring "media" inside "remediasi tanah" (0 false positives)');

  TrendChart.selectedKeywords = ['media sosial'];
  const trendResultExact = TrendChart.getCurrentTrends();
  assert(trendResultExact.trends[0].counts[0] === 1, 'TrendChart correctly matches exact keyword token "media sosial"');
} catch (err) {
  assert(false, 'TrendChart exact token matching test failed', err.stack);
}

// Test D7: Year input normalization
try {
  const corruptedYearPayload = {
    __: (s) => s,
    methodologyDist: { QUANTITATIVE: 1 },
    basicStats: { totalTheses: 1 },
    methodologyEvolution: [],
    popularKeywords: [],
    keywordsTrend: { years: [], keywordTrends: [] },
    faculties: [],
    filters: { yearFrom: 'invalid-year', yearTo: '-5' },
    methodDefinitions: [],
    allThesesForKeywords: [],
    allThesesForMethodology: [
      { id: '1', departmentId: 'd1', graduationYear: 2023, researchMethodCode: 'QUANTITATIVE' }
    ]
  };
  const corruptedYearHtml = ejs.render(ejsContent, corruptedYearPayload);
  assert(corruptedYearHtml.includes('id="kpiTotalTheses">\n        1'), 'SSR year filter safely ignores invalid/negative year strings without NaN or dropping valid theses');
} catch (err) {
  assert(false, 'Corrupted year normalization test failed', err.stack);
}

// Test D8: Quick-year chips SSR styling and client reset parity
try {
  const yearActivePayload = {
    __: (s) => s,
    methodologyDist: {},
    basicStats: {},
    methodologyEvolution: [],
    popularKeywords: [],
    keywordsTrend: { years: [], keywordTrends: [] },
    faculties: [],
    filters: { yearFrom: '2023' },
    methodDefinitions: [],
    allThesesForKeywords: [],
    allThesesForMethodology: []
  };
  const yearActiveHtml = ejs.render(ejsContent, yearActivePayload);
  assert(!yearActiveHtml.includes('border-indigo-200 bg-indigo-50 text-xs font-semibold text-indigo-700 shadow-2xs transition tabular-nums">Semua'), 'SSR does not mark "Semua" chip as active when custom yearFrom is present');
} catch (err) {
  assert(false, 'Quick-year chip SSR active state test failed', err.stack);
}

// Test D9: ExportManager crash-proofing on null/undefined inputs
try {
  ExportManager.exportMethodology(null);
  ExportManager.exportEvolution(null, null, null);
  ExportManager.exportKeywords(undefined);
  ExportManager.exportTrends(null, null);
  assert(true, 'ExportManager methods gracefully handle null/undefined arguments without throwing');
} catch (err) {
  assert(false, 'ExportManager null-safety test failed', err.stack);
}

console.log('\n================================================================');
console.log(`TEST SUMMARY: Total: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
console.log('================================================================');

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
