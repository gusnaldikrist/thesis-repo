# Testing & Development Scripts

This folder contains all testing scripts, test reports, and analysis tools for the Thesis Repository System.

## Performance Testing Scripts

### Main Performance Tests
- **test-performance.js** - Comprehensive performance testing script
- **analyze-queries.js** - Database query analysis script
- **performance-test.js** - Performance testing script
- **database-performance-test.js** - Database-specific performance tests
- **analyze-performance.js** - Performance analysis script

### Feature-Specific Tests
- **test-chart-rendering.cjs** - Tests chart rendering functionality
- **test-department-filter-efficiency.cjs** - Tests department filter performance
- **test-empty-state-guidance.cjs** - Tests empty state UI
- **test-insight-accuracy.cjs** - Tests statistics accuracy
- **test-keyword-lifecycle.js** - Tests keyword management
- **test-lifespan-accuracy.js** - Tests thesis lifespan calculations
- **test-loading-state.cjs** - Tests loading states
- **test-partial-match.js** - Tests search partial matching
- **test-tooltip-completeness.cjs** - Tests tooltip coverage
- **test-ui-localization.cjs** - Tests UI translations

## Test Reports (JSON)

Each test script generates a JSON report:
- `test-*-report.json` - Detailed test results in JSON format

These reports are used to track test results over time.

## Usage

### Running Performance Tests
```bash
# Main performance test
node scripts/test-performance.js

# Database performance test
node scripts/database-performance-test.js

# Analyze queries
node scripts/analyze-queries.js
```

### Running Feature Tests
```bash
# Example: Test chart rendering
node scripts/test-chart-rendering.cjs

# Example: Test keyword lifecycle
node scripts/test-keyword-lifecycle.js
```

## Requirements

All scripts require:
- Database connection configured in `.env`
- Prisma Client installed (`npm install`)
- Test data in database (run `npm run seed` if needed)

## Output

Scripts generate reports that are saved to `docs/`:
- Markdown reports: `docs/TEST_REPORT_*.md`
- JSON reports: `scripts/test-*-report.json`

## Adding New Tests

When creating new test scripts:
1. Follow naming convention: `test-{feature-name}.{js|cjs}`
2. Generate both JSON and MD reports
3. Save JSON reports in `scripts/`
4. Save MD reports in `docs/`
5. Document the test in this README
