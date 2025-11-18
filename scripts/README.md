# Testing & Development Scripts

This folder contains testing and analysis scripts for the Thesis Repository System.

## Files

### Performance Testing
- **test-performance.js** - Comprehensive performance testing script
  - Tests all major admin features
  - Measures database query performance
  - Generates performance reports

### Database Analysis
- **analyze-queries.js** - Detailed query analysis script
  - Analyzes query patterns
  - Identifies optimization opportunities
  - Logs query performance metrics

## Usage

### Running Performance Tests
```bash
node scripts/test-performance.js
```

This will:
- Test all major features (thesis CRUD, search, statistics)
- Measure execution times
- Log database queries
- Generate a performance report

### Analyzing Database Queries
```bash
node scripts/analyze-queries.js
```

This will:
- Monitor all database queries
- Track query patterns
- Identify slow queries
- Suggest optimizations

## Requirements

Both scripts require:
- Database connection configured in `.env`
- Prisma Client installed (`npm install`)
- Test data in database (run `npm run seed` if needed)

## Output

Scripts generate reports in the project root:
- `PERFORMANCE_TEST_REPORT.md`
- `PERFORMANCE_SUMMARY.md`

These reports can be moved to `docs/` for documentation purposes.
