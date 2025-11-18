# Database Performance - Critical Queries Reference

This document contains the critical SQL queries for manual performance testing and optimization.

## Quick Performance Check

Run these queries to quickly identify slow operations:

```bash
# Connect to database
psql -d thesis_repo

# Check current database size
SELECT COUNT(*) FROM "Thesis";
```

---

## CRITICAL QUERIES TO TEST

### 1. Full-text Search on Thesis Titles

**Purpose:** Search functionality for users
**Target:** < 200ms
**Index Required:** Consider GIN index on title for better ILIKE performance

```sql
-- Basic ILIKE search (currently used)
SELECT * FROM "Thesis"
WHERE "title" ILIKE '%digital%'
LIMIT 20;

-- With EXPLAIN ANALYZE
EXPLAIN (ANALYZE, BUFFERS, VERBOSE)
SELECT * FROM "Thesis"
WHERE "title" ILIKE '%digital%'
LIMIT 20;
```

**Optimization Tips:**
- Leading wildcard (`%digital%`) prevents index usage
- Consider PostgreSQL full-text search (tsvector) for better performance
- Or use trigram indexes (pg_trgm extension)

```sql
-- Create trigram index for ILIKE optimization
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX idx_thesis_title_trgm ON "Thesis" USING GIN (title gin_trgm_ops);
```

---

### 2. Complex JOIN for Browse Page

**Purpose:** Main browse/listing page with full thesis details
**Target:** < 150ms
**Index Required:** Foreign keys should be indexed

```sql
-- Full browse query with all joins
SELECT t.*, d.name as dept, f.name as faculty, l.name as advisor
FROM "Thesis" t
LEFT JOIN "Department" d ON t."departmentId" = d.id
LEFT JOIN "Faculty" f ON d."facultyId" = f.id
LEFT JOIN "ThesisAdvisor" ta ON t.id = ta."thesisId" AND ta."role" = 'ADVISOR_1'
LEFT JOIN "Lecturer" l ON ta."lecturerId" = l.id
WHERE t.status = 'APPROVED'
LIMIT 50;

-- With EXPLAIN ANALYZE
EXPLAIN (ANALYZE, BUFFERS, VERBOSE)
SELECT t.*, d.name as dept, f.name as faculty, l.name as advisor
FROM "Thesis" t
LEFT JOIN "Department" d ON t."departmentId" = d.id
LEFT JOIN "Faculty" f ON d."facultyId" = f.id
LEFT JOIN "ThesisAdvisor" ta ON t.id = ta."thesisId" AND ta."role" = 'ADVISOR_1'
LEFT JOIN "Lecturer" l ON ta."lecturerId" = l.id
WHERE t.status = 'APPROVED'
LIMIT 50;
```

**Check for:**
- Sequential scans (should use index scans)
- Hash joins vs Nested Loop joins
- Rows fetched vs rows returned

**Required Indexes:**
```sql
-- Ensure these indexes exist
CREATE INDEX IF NOT EXISTS idx_thesis_status ON "Thesis"(status);
CREATE INDEX IF NOT EXISTS idx_thesis_department ON "Thesis"("departmentId");
CREATE INDEX IF NOT EXISTS idx_department_faculty ON "Department"("facultyId");
CREATE INDEX IF NOT EXISTS idx_thesis_advisor_thesis ON "ThesisAdvisor"("thesisId");
CREATE INDEX IF NOT EXISTS idx_thesis_advisor_lecturer ON "ThesisAdvisor"("lecturerId");
```

---

### 3. COUNT Queries (Pagination)

**Purpose:** Total count for pagination
**Target:** < 30ms
**Index Required:** status column should be indexed

```sql
-- Simple count with WHERE
SELECT COUNT(*) FROM "Thesis" WHERE status = 'APPROVED';

-- With EXPLAIN ANALYZE
EXPLAIN (ANALYZE, BUFFERS)
SELECT COUNT(*) FROM "Thesis" WHERE status = 'APPROVED';
```

**Optimization:**
```sql
-- Create index on status if not exists
CREATE INDEX IF NOT EXISTS idx_thesis_status ON "Thesis"(status);

-- For very large tables, consider approximate counts
SELECT reltuples::bigint AS estimate
FROM pg_class
WHERE relname = 'Thesis';
```

---

### 4. Keywords Aggregation (Autocomplete)

**Purpose:** Autocomplete functionality for keywords field
**Target:** < 50ms
**Index Required:** Consider index on keywords column

```sql
-- Get all keywords for autocomplete
SELECT keywords FROM "Thesis"
WHERE keywords IS NOT NULL
AND status = 'APPROVED'
LIMIT 100;

-- With EXPLAIN ANALYZE
EXPLAIN (ANALYZE, BUFFERS)
SELECT keywords FROM "Thesis"
WHERE keywords IS NOT NULL
AND status = 'APPROVED'
LIMIT 100;
```

**Better approach for unique keywords:**
```sql
-- Extract unique keywords (if stored as array)
SELECT DISTINCT unnest(string_to_array(keywords, ',')) as keyword
FROM "Thesis"
WHERE keywords IS NOT NULL
ORDER BY keyword;

-- Or if keywords is text, aggregate unique values
SELECT DISTINCT TRIM(keyword) as keyword
FROM "Thesis",
     unnest(string_to_array(keywords, ',')) as keyword
WHERE keywords IS NOT NULL
ORDER BY keyword;
```

---

### 5. Statistics Aggregation

**Purpose:** Dashboard statistics and reporting
**Target:** < 100ms
**Consider:** Query result caching for this query

```sql
-- Basic statistics with conditional counts
SELECT
  COUNT(*) as total,
  SUM(CASE WHEN status='APPROVED' THEN 1 ELSE 0 END) as approved,
  SUM(CASE WHEN status='PENDING' THEN 1 ELSE 0 END) as pending,
  SUM(CASE WHEN status='REJECTED' THEN 1 ELSE 0 END) as rejected
FROM "Thesis";

-- With EXPLAIN ANALYZE
EXPLAIN (ANALYZE, BUFFERS)
SELECT
  COUNT(*) as total,
  SUM(CASE WHEN status='APPROVED' THEN 1 ELSE 0 END) as approved,
  SUM(CASE WHEN status='PENDING' THEN 1 ELSE 0 END) as pending,
  SUM(CASE WHEN status='REJECTED' THEN 1 ELSE 0 END) as rejected
FROM "Thesis";

-- Alternative with GROUP BY (can be faster)
SELECT status, COUNT(*) as count
FROM "Thesis"
GROUP BY status;
```

**Optimization:**
- Cache this query result for 5-15 minutes
- Use materialized view for large datasets
- Consider denormalized counts table updated via triggers

---

## PERFORMANCE TESTING UNDER LOAD

### Test Query Performance at Different Data Volumes

```bash
# Baseline test (current data)
psql -d thesis_repo -c "\timing on" -c "SELECT COUNT(*) FROM \"Thesis\";"

# Run each critical query with timing
psql -d thesis_repo -c "\timing on" -f critical_queries.sql
```

### Create Test Dataset

```bash
# Generate 500 test records
npm run seed -- --count=500

# Test performance
node database-performance-test.js

# Generate 1000 test records
npm run seed -- --count=1000
node database-performance-test.js

# Generate 5000 test records
npm run seed -- --count=5000
node database-performance-test.js

# Generate 10000 test records
npm run seed -- --count=10000
node database-performance-test.js
```

---

## IDENTIFYING SLOW QUERIES

### Enable Query Logging in Prisma

Add to `src/config/database.js`:

```javascript
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'stdout', level: 'info' },
    { emit: 'stdout', level: 'warn' },
    { emit: 'stdout', level: 'error' }
  ]
});

// Log slow queries (> 100ms)
prisma.$on('query', (e) => {
  if (e.duration > 100) {
    console.log('🐢 SLOW QUERY:', e.duration + 'ms');
    console.log('Query:', e.query);
    console.log('Params:', e.params);
  }
});

export default prisma;
```

### Enable PostgreSQL Slow Query Log

Edit `postgresql.conf`:

```ini
# Log queries slower than 100ms
log_min_duration_statement = 100

# Enhanced logging
log_line_prefix = '%t [%p]: user=%u,db=%d,app=%a,client=%h '
log_statement = 'all'
log_duration = on
log_checkpoints = on
log_connections = on
log_disconnections = on
```

Restart PostgreSQL:
```bash
sudo systemctl restart postgresql
```

Monitor logs:
```bash
tail -f /var/log/postgresql/postgresql-*.log | grep "duration:"
```

### Use pg_stat_statements Extension

```sql
-- Enable extension
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

-- Find slow queries
SELECT
  query,
  calls,
  total_exec_time,
  mean_exec_time,
  max_exec_time,
  stddev_exec_time
FROM pg_stat_statements
WHERE mean_exec_time > 100  -- queries averaging > 100ms
ORDER BY mean_exec_time DESC
LIMIT 20;

-- Find queries with high total time
SELECT
  query,
  calls,
  total_exec_time,
  mean_exec_time
FROM pg_stat_statements
ORDER BY total_exec_time DESC
LIMIT 20;

-- Reset statistics
SELECT pg_stat_statements_reset();
```

---

## CHECKING FOR N+1 QUERY PROBLEMS

### Example N+1 Pattern (BAD)

```javascript
// BAD: This creates N+1 queries
const theses = await prisma.thesis.findMany({
  where: { status: 'APPROVED' },
  take: 100
});

// Then in a loop:
for (const thesis of theses) {
  const department = await prisma.department.findUnique({
    where: { id: thesis.departmentId }  // N additional queries!
  });
}
```

### Fixed with Eager Loading (GOOD)

```javascript
// GOOD: Single query with JOIN
const theses = await prisma.thesis.findMany({
  where: { status: 'APPROVED' },
  take: 100,
  include: {
    department: {
      include: { faculty: true }
    },
    advisors: {
      include: { lecturer: true }
    }
  }
});
```

### Detect N+1 in Logs

Look for repeated similar queries in Prisma logs:
```
Query: SELECT ... FROM Department WHERE id = 1
Query: SELECT ... FROM Department WHERE id = 2
Query: SELECT ... FROM Department WHERE id = 3
...
```

If you see this pattern, you have an N+1 problem!

---

## MISSING INDEXES - DETECTION

### Check for Sequential Scans

```sql
-- Find tables with high sequential scan counts
SELECT
  schemaname,
  tablename,
  seq_scan,
  idx_scan,
  seq_tup_read,
  idx_tup_fetch,
  ROUND(100.0 * seq_scan / NULLIF(seq_scan + idx_scan, 0), 2) AS seq_scan_pct
FROM pg_stat_user_tables
WHERE seq_scan > 0
ORDER BY seq_scan DESC
LIMIT 20;
```

### Check Index Usage

```sql
-- Most used indexes
SELECT
  schemaname,
  tablename,
  indexname,
  idx_scan as scans,
  idx_tup_read as tuples_read,
  idx_tup_fetch as tuples_fetched
FROM pg_stat_user_indexes
WHERE idx_scan > 0
ORDER BY idx_scan DESC
LIMIT 20;

-- Unused indexes (candidates for removal)
SELECT
  schemaname,
  tablename,
  indexname,
  pg_size_pretty(pg_relation_size(indexrelid)) as index_size
FROM pg_stat_user_indexes
WHERE idx_scan = 0
  AND indexrelid IS NOT NULL
  AND indexname NOT LIKE '%_pkey'  -- Exclude primary keys
ORDER BY pg_relation_size(indexrelid) DESC;
```

### Analyze Query Plan for Index Usage

```sql
EXPLAIN (ANALYZE, BUFFERS, VERBOSE)
SELECT * FROM "Thesis"
WHERE status = 'APPROVED'
  AND "graduationYear" = 2024
LIMIT 50;
```

Look for:
- **"Seq Scan"** = Missing index (BAD)
- **"Index Scan"** = Using index (GOOD)
- **"Bitmap Index Scan"** = Using multiple indexes (GOOD)

---

## RECOMMENDED INDEXES

Based on critical queries, ensure these indexes exist:

```sql
-- Thesis table
CREATE INDEX IF NOT EXISTS idx_thesis_status ON "Thesis"(status);
CREATE INDEX IF NOT EXISTS idx_thesis_department ON "Thesis"("departmentId");
CREATE INDEX IF NOT EXISTS idx_thesis_graduation_year ON "Thesis"("graduationYear");
CREATE INDEX IF NOT EXISTS idx_thesis_created_at ON "Thesis"("createdAt");

-- For full-text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS idx_thesis_title_trgm ON "Thesis" USING GIN (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_thesis_abstract_trgm ON "Thesis" USING GIN ("abstractId" gin_trgm_ops);

-- ThesisAdvisor (for joins)
CREATE INDEX IF NOT EXISTS idx_thesis_advisor_thesis ON "ThesisAdvisor"("thesisId");
CREATE INDEX IF NOT EXISTS idx_thesis_advisor_lecturer ON "ThesisAdvisor"("lecturerId");
CREATE INDEX IF NOT EXISTS idx_thesis_advisor_role ON "ThesisAdvisor"("role");

-- Department (for joins)
CREATE INDEX IF NOT EXISTS idx_department_faculty ON "Department"("facultyId");

-- Composite indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_thesis_status_year ON "Thesis"(status, "graduationYear");
CREATE INDEX IF NOT EXISTS idx_thesis_dept_status ON "Thesis"("departmentId", status);
```

---

## PERFORMANCE BENCHMARKS

### Expected Query Times

| Record Count | Full-text Search | Complex JOIN | COUNT | Statistics | Keywords |
|-------------|------------------|--------------|-------|------------|----------|
| 500         | < 50ms          | < 50ms       | < 10ms| < 30ms     | < 20ms   |
| 1,000       | < 80ms          | < 80ms       | < 15ms| < 50ms     | < 30ms   |
| 5,000       | < 150ms         | < 120ms      | < 25ms| < 80ms     | < 40ms   |
| 10,000      | < 200ms         | < 150ms      | < 30ms| < 100ms    | < 50ms   |
| 50,000+     | < 500ms         | < 300ms      | < 50ms| < 200ms    | < 100ms  |

### Run Full Performance Test

```bash
# Comprehensive automated test
node database-performance-test.js

# This will test:
# ✓ N+1 query detection
# ✓ Query performance benchmarks
# ✓ Index effectiveness (EXPLAIN ANALYZE)
# ✓ Connection pool performance
# ✓ Performance degradation under load
# ✓ Database statistics
# ✓ Unused index detection
```

---

## TROUBLESHOOTING

### Query Taking Too Long?

1. **Run EXPLAIN ANALYZE** to see execution plan
2. **Check for Sequential Scans** - add indexes if found
3. **Look at row estimates** - if far off, run `ANALYZE "Thesis";`
4. **Check for N+1 patterns** in application code
5. **Consider query caching** for expensive read-heavy queries

### High Database Load?

1. **Check connection pool** - may need PgBouncer
2. **Monitor active connections** - `SELECT count(*) FROM pg_stat_activity;`
3. **Look for long-running queries** - `SELECT * FROM pg_stat_activity WHERE state = 'active';`
4. **Check for locks** - `SELECT * FROM pg_locks;`

### Degraded Performance Over Time?

1. **Run VACUUM ANALYZE** - `VACUUM ANALYZE "Thesis";`
2. **Check for index bloat** - may need REINDEX
3. **Review query patterns** - might need new indexes
4. **Check database size** - may need partitioning

---

## QUICK COMMANDS

```bash
# Database size
psql -d thesis_repo -c "SELECT pg_size_pretty(pg_database_size('thesis_repo'));"

# Table sizes
psql -d thesis_repo -c "SELECT relname, pg_size_pretty(pg_total_relation_size(relid))
  FROM pg_stat_user_tables ORDER BY pg_total_relation_size(relid) DESC;"

# Active queries
psql -d thesis_repo -c "SELECT pid, state, query_start, query FROM pg_stat_activity
  WHERE state = 'active';"

# Kill slow query
psql -d thesis_repo -c "SELECT pg_terminate_backend(PID);"

# Vacuum and analyze
psql -d thesis_repo -c "VACUUM ANALYZE;"
```
