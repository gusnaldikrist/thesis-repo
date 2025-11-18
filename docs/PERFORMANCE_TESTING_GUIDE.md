# COMPREHENSIVE PERFORMANCE TESTING GUIDE

**Application:** Thesis Repository Management System
**Tech Stack:** Node.js, Express.js, Prisma ORM, PostgreSQL
**Target:** 500-1000 concurrent users
**Date:** 2025-11-10

---

## TABLE OF CONTENTS

1. [Prerequisites](#prerequisites)
2. [Quick Start](#quick-start)
3. [Test Suites](#test-suites)
4. [Performance Targets](#performance-targets)
5. [Common Bottlenecks](#common-bottlenecks)
6. [Optimization Strategies](#optimization-strategies)
7. [Monitoring & Profiling](#monitoring--profiling)
8. [Production Checklist](#production-checklist)

---

## PREREQUISITES

### Required Tools:

```bash
# Node.js performance testing
npm install -g autocannon  # HTTP load testing
npm install -g clinic      # Node.js performance profiling

# Database performance
# PostgreSQL must be running

# Optional but recommended
npm install -g artillery   # Advanced load testing
npm install -g k6          # Grafana k6 for complex scenarios
```

### System Requirements:

- **RAM:** Minimum 8GB (16GB recommended for load testing)
- **CPU:** 4+ cores recommended
- **Disk:** SSD recommended for database
- **Network:** Local testing (localhost) or dedicated test environment

---

## QUICK START

### 1. Basic Performance Test

```bash
# Start the application
npm start

# In another terminal, run performance tests
node performance-test.js

# With custom configuration
BASE_URL=http://localhost:3000 CONCURRENT_USERS=100 node performance-test.js
```

### 2. Database Performance Test

```bash
# Ensure database is running and populated
node database-performance-test.js
```

### 3. Quick HTTP Load Test

```bash
# Test homepage with 100 concurrent connections for 30 seconds
autocannon -c 100 -d 30 http://localhost:3000/

# Test API endpoint
autocannon -c 50 -d 20 http://localhost:3000/search?q=komunikasi

# With custom headers
autocannon -c 100 -d 30 -H "Cookie: connect.sid=..." http://localhost:3000/admin/dashboard
```

### 4. Alternative Testing Tools

#### Apache Bench (ab)

```bash
# Basic load test - 1000 requests, 50 concurrent
ab -n 1000 -c 50 http://localhost:3000/

# Test Search API with query parameters
ab -n 500 -c 25 "http://localhost:3000/search?q=komunikasi"

# Test Keywords API endpoint
ab -n 1000 -c 100 "http://localhost:3000/admin/api/keywords?lang=id"

# Test Statistics API with authentication
ab -n 200 -c 20 -C "connect.sid=YOUR_SESSION_COOKIE" \
   http://localhost:3000/admin/statistics

# Detailed output with gnuplot data
ab -n 1000 -c 50 -g results.tsv http://localhost:3000/
```

#### cURL for Performance Testing

```bash
# Simple timing test
curl -w "@curl-format.txt" -o /dev/null -s http://localhost:3000/search?q=test

# Create curl-format.txt with:
echo 'time_namelookup:  %{time_namelookup}\n
time_connect:  %{time_connect}\n
time_appconnect:  %{time_appconnect}\n
time_pretransfer:  %{time_pretransfer}\n
time_redirect:  %{time_redirect}\n
time_starttransfer:  %{time_starttransfer}\n
----------\n
time_total:  %{time_total}\n' > curl-format.txt

# Test Keywords API with timing
curl -w "Total time: %{time_total}s\n" \
     -o /dev/null -s \
     "http://localhost:3000/admin/api/keywords?lang=id"

# Test Statistics API with authentication
curl -w "Response time: %{time_total}s, Status: %{http_code}\n" \
     -o /dev/null -s \
     -b "connect.sid=YOUR_SESSION_COOKIE" \
     http://localhost:3000/admin/statistics

# Batch testing multiple endpoints
for endpoint in "/" "/search?q=test" "/browse/faculties"; do
  echo "Testing: $endpoint"
  curl -w "Time: %{time_total}s, Status: %{http_code}\n" \
       -o /dev/null -s \
       "http://localhost:3000$endpoint"
done
```

---

## TEST SUITES

### Test Suite 1: Page Load Performance

**Covered by:** `performance-test.js`

**Critical Pages & Targets:**

| Page | Target (First Load) | Target (Cached) | Priority |
|------|---------------------|-----------------|----------|
| Homepage | < 2s | < 1s | Critical |
| Browse Faculties | < 3s | < 1.5s | High |
| Search Results | < 3s | < 2s | Critical |
| Thesis Detail | < 2s | < 1s | Critical |
| Admin Dashboard | < 3s | < 2s | High |
| Admin Theses List | < 4s | < 2s | Medium |
| Admin Review Queue | < 3s | < 2s | High |
| Thesis File Upload | < 5s | < 3s | Medium |

**Metrics to Measure:**

- **TTFB** (Time to First Byte): Should be < 200ms
- **FCP** (First Contentful Paint): Should be < 1.5s
- **LCP** (Largest Contentful Paint): Should be < 2.5s
- **TTI** (Time to Interactive): Should be < 3.5s
- **CLS** (Cumulative Layout Shift): Should be < 0.1
- **Total Page Size**: Should be < 2MB
- **Number of Requests**: Should be < 50

**How to Test:**

```bash
# Automated test
node performance-test.js

# Manual test with Chrome DevTools
1. Open Chrome DevTools (F12)
2. Go to Network tab
3. Enable "Disable cache"
4. Reload page (Ctrl+Shift+R)
5. Check:
   - DOMContentLoaded time
   - Load time
   - Total size
   - Number of requests

# Lighthouse test
1. Open Chrome DevTools (F12)
2. Go to Lighthouse tab
3. Select "Performance" category
4. Click "Generate report"
5. Target score: > 90/100
```

---

### Test Suite 2: API Endpoint Performance

**Covered by:** `performance-test.js`

**Critical Endpoints & Targets:**

| Endpoint | Method | Target Response Time | Load Test Target |
|----------|--------|----------------------|------------------|
| /search?q=... | GET | < 1000ms | 100 req/s |
| /browse/faculties | GET | < 1000ms | 50 req/s |
| /thesis/:id | GET | < 400ms | 75 req/s |
| /admin/api/keywords | GET | < 500ms | 200 req/s |
| /admin/statistics | GET | < 1500ms | 30 req/s |
| /admin/theses | GET | < 600ms | 50 req/s |
| /admin/review | GET | < 500ms | 30 req/s |

**How to Test:**

```bash
# Test Search API endpoint
autocannon -c 50 -d 20 http://localhost:3000/search?q=test

# Test Keywords API endpoint (autocomplete/suggestions)
autocannon -c 100 -d 30 http://localhost:3000/admin/api/keywords?lang=id

# Test Statistics API endpoint
autocannon -c 30 -d 20 http://localhost:3000/admin/statistics

# Test Browse API with varying load
for users in 10 25 50 100 200; do
  echo "Testing with $users concurrent users..."
  autocannon -c $users -d 30 http://localhost:3000/browse/faculties
done

# Advanced test with Artillery
artillery quick --count 100 --num 10 http://localhost:3000/search

# Test with custom headers (for authenticated endpoints)
autocannon -c 50 -d 30 \
  -H "Cookie: connect.sid=YOUR_SESSION_COOKIE" \
  http://localhost:3000/admin/statistics
```

---

### Test Suite 3: Database Query Performance

**Covered by:** `database-performance-test.js`

**Query Types & Targets:**

| Query Type | Target | Notes |
|------------|--------|-------|
| Simple SELECT | < 50ms | Single table, no joins |
| SELECT with JOIN | < 100ms | 1-2 joins |
| Complex SELECT | < 150ms | Multiple joins + includes |
| COUNT query | < 30ms | Indexed column |
| GROUP BY | < 100ms | Aggregation queries |
| Full-text search | < 200ms | ILIKE or tsquery |
| INSERT | < 50ms | Single record |
| UPDATE | < 75ms | Single record |
| BULK INSERT | < 500ms | 100 records |

**Critical Queries Tested:**

1. **Full-text Search on Titles** (ILIKE pattern matching)
2. **Complex JOIN for Browse Page** (Thesis + Department + Faculty + Lecturer)
3. **COUNT Queries for Pagination** (Indexed status column)
4. **Keywords Aggregation** (For autocomplete functionality)
5. **Statistics Aggregation** (GROUP BY with conditional counts)

**How to Test:**

```bash
# Run comprehensive automated tests
node database-performance-test.js

# Tests include:
# - N+1 query detection
# - Query performance benchmarks
# - Index effectiveness (EXPLAIN ANALYZE)
# - Connection pool performance
# - Performance under load (varying data volumes)
# - Database statistics and unused indexes

# Manual query profiling with EXPLAIN ANALYZE
psql -d thesis_repo -c "EXPLAIN (ANALYZE, BUFFERS, VERBOSE)
  SELECT t.*, d.name as dept, f.name as faculty
  FROM \"Thesis\" t
  LEFT JOIN \"Department\" d ON t.\"departmentId\" = d.id
  LEFT JOIN \"Faculty\" f ON d.\"facultyId\" = f.id
  WHERE t.status = 'APPROVED'
  LIMIT 50;"

# Enable Prisma query logging
# Add to your database configuration (src/config/database.js):
const prisma = new PrismaClient({
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'stdout', level: 'info' },
    { emit: 'stdout', level: 'warn' },
    { emit: 'stdout', level: 'error' }
  ]
});

prisma.$on('query', (e) => {
  console.log('Query: ' + e.query);
  console.log('Duration: ' + e.duration + 'ms');
});

# Enable PostgreSQL slow query log
# Edit postgresql.conf:
log_min_duration_statement = 100  # Log queries > 100ms
log_line_prefix = '%t [%p]: user=%u,db=%d,app=%a,client=%h '
log_statement = 'all'
log_duration = on

# Restart PostgreSQL and monitor logs
tail -f /var/log/postgresql/postgresql-*.log | grep "duration:"

# Find slow queries in PostgreSQL
SELECT query, mean_exec_time, calls
FROM pg_stat_statements
WHERE mean_exec_time > 100
ORDER BY mean_exec_time DESC
LIMIT 20;
```

**Testing Under Different Data Volumes:**

```bash
# Current database size
psql -d thesis_repo -c "SELECT COUNT(*) FROM \"Thesis\";"

# Test with 500 records (baseline)
npm run seed -- --count=500
node database-performance-test.js

# Test with 1000 records
npm run seed -- --count=1000
node database-performance-test.js

# Test with 5000 records
npm run seed -- --count=5000
node database-performance-test.js

# Test with 10000 records (production simulation)
npm run seed -- --count=10000
node database-performance-test.js

# Compare performance degradation across different volumes
# The test will automatically show degradation percentages
```

**Expected Degradation Thresholds:**

- **< 500 records**: Baseline (all queries should be fast)
- **500-1000 records**: < 20% degradation
- **1000-5000 records**: < 50% degradation
- **5000-10000 records**: < 100% degradation
- **> 10000 records**: Index optimization critical

If degradation exceeds these thresholds, consider:
- Adding indexes on frequently queried columns
- Implementing query result caching
- Database connection pooling (PgBouncer)
- Query optimization or restructuring

---

### Test Suite 4: Concurrent Load Testing

**Covered by:** `performance-test.js`

**Load Test Scenarios:**

| Scenario | Users | Duration | Target Success Rate |
|----------|-------|----------|---------------------|
| Light Load | 10 | 60s | 99.9% |
| Normal Load | 50 | 120s | 99.5% |
| Peak Load | 100 | 300s | 99% |
| Stress Test | 250 | 600s | 95% |
| Spike Test | 500 | 60s | 90% |

**How to Test:**

```bash
# Light load test
autocannon -c 10 -d 60 http://localhost:3000/

# Normal load test
autocannon -c 50 -d 120 http://localhost:3000/

# Peak load test
autocannon -c 100 -d 300 http://localhost:3000/

# Stress test
autocannon -c 250 -d 600 http://localhost:3000/

# Spike test (ramp up quickly)
artillery quick --count 500 --num 5 http://localhost:3000/
```

**Metrics to Monitor:**

- **Response Time P50:** Should be < 500ms
- **Response Time P95:** Should be < 2000ms
- **Response Time P99:** Should be < 5000ms
- **Error Rate:** Should be < 1%
- **Throughput:** Should sustain > 100 req/s
- **CPU Usage:** Should be < 80%
- **Memory Usage:** Should be < 70% of available RAM
- **Database Connections:** Should not exceed pool limit

---

### Test Suite 5: File Upload/Download Performance

**Target Performance:**

| Operation | File Size | Target Time | Throughput |
|-----------|-----------|-------------|------------|
| Upload PDF | 1MB | < 2s | > 500 KB/s |
| Upload PDF | 10MB | < 10s | > 1 MB/s |
| Upload PDF | 50MB | < 30s | > 1.5 MB/s |
| Download PDF | 1MB | < 1s | > 1 MB/s |
| Download PDF | 10MB | < 5s | > 2 MB/s |
| Concurrent Downloads | 10 users | < 10s each | N/A |

**How to Test:**

```bash
# Test file upload
time curl -X POST http://localhost:3000/upload/thesis/files \
  -F "file=@test-file-1mb.pdf" \
  -F "fileType=full-text" \
  -H "Cookie: connect.sid=..."

# Test file download
time curl -o /dev/null http://localhost:3000/thesis/123/download/456

# Test concurrent downloads
for i in {1..10}; do
  curl -o test-$i.pdf http://localhost:3000/thesis/123/download/456 &
done
wait

# Measure throughput
curl -w "@curl-format.txt" -o /dev/null http://localhost:3000/thesis/123/download/456

# curl-format.txt:
time_namelookup:  %{time_namelookup}s\n
time_connect:  %{time_connect}s\n
time_appconnect:  %{time_appconnect}s\n
time_pretransfer:  %{time_pretransfer}s\n
time_redirect:  %{time_redirect}s\n
time_starttransfer:  %{time_starttransfer}s\n
----------\n
time_total:  %{time_total}s\n
speed_download:  %{speed_download} bytes/s\n
size_download:  %{size_download} bytes\n
```

---

## PERFORMANCE TARGETS

### Overall Performance Targets:

**Excellent (90-100 points):**
- All page loads < target
- All API responses < target
- All database queries < target
- Error rate < 0.1%
- P95 response time < 2s
- Throughput > 150 req/s

**Good (70-89 points):**
- 90% of page loads < target
- 95% of API responses < target
- 90% of queries < target
- Error rate < 1%
- P95 response time < 3s
- Throughput > 100 req/s

**Needs Improvement (< 70 points):**
- Multiple targets missed
- Error rate > 1%
- P95 response time > 3s
- Throughput < 100 req/s

---

## COMMON BOTTLENECKS

### 1. N+1 Query Problem

**Symptom:** Page loads slowly, many database queries

**Example:**
```javascript
// BAD: N+1 queries
const theses = await prisma.thesis.findMany();
for (const thesis of theses) {
  const department = await prisma.department.findUnique({
    where: { id: thesis.departmentId }
  });
}

// GOOD: Eager loading
const theses = await prisma.thesis.findMany({
  include: { department: true }
});
```

**Detection:**
```bash
# Run database-performance-test.js
node database-performance-test.js

# Look for "N+1 Detected" warnings
```

**Fix:**
- Use `include` to eagerly load relations
- Use `select` to load only needed fields
- Consider dataloader pattern for complex cases

---

### 2. Missing Database Indexes

**Symptom:** Slow search/filter queries

**Detection:**
```sql
-- Find queries with sequential scans
SELECT schemaname, tablename, indexname, idx_scan
FROM pg_stat_user_indexes
WHERE idx_scan = 0 AND indexrelid IS NOT NULL;

-- Check query plan
EXPLAIN ANALYZE SELECT * FROM "Thesis" WHERE title ILIKE '%komunikasi%';
```

**Fix:**
```sql
-- Add index on frequently queried columns
CREATE INDEX idx_thesis_status ON "Thesis"(status);
CREATE INDEX idx_thesis_graduation_year ON "Thesis"("graduationYear");
CREATE INDEX idx_thesis_department ON "Thesis"("departmentId");

-- Full-text search index
CREATE INDEX idx_thesis_title_gin ON "Thesis" USING GIN (to_tsvector('indonesian', title));
CREATE INDEX idx_thesis_abstract_gin ON "Thesis" USING GIN (to_tsvector('indonesian', "abstractId"));
```

---

### 3. Unoptimized Queries

**Symptom:** High database CPU usage

**Common Issues:**
- SELECT * (retrieving unused columns)
- Large OFFSET values in pagination
- Unnecessary JOINs
- Missing WHERE clauses
- Cartesian products

**Fix:**
```javascript
// BAD: Select all columns
const theses = await prisma.thesis.findMany({
  include: {
    department: true,
    faculty: true,
    files: true,
    advisors: true,
    examiners: true
  }
});

// GOOD: Select only needed columns
const theses = await prisma.thesis.findMany({
  select: {
    id: true,
    title: true,
    authorName: true,
    graduationYear: true,
    department: {
      select: { name: true }
    }
  }
});

// BAD: Large offset pagination
const page = 100;
const theses = await prisma.thesis.findMany({
  skip: page * 20,  // Skip 2000 records!
  take: 20
});

// GOOD: Cursor-based pagination
const theses = await prisma.thesis.findMany({
  cursor: { id: lastSeenId },
  take: 20
});
```

---

### 4. Memory Leaks

**Symptom:** Increasing memory usage over time, eventual crash

**Detection:**
```bash
# Monitor with clinic
clinic doctor -- node server.js

# Or use heapdump
node --inspect server.js
# Open chrome://inspect in Chrome
# Take heap snapshots over time
```

**Common Causes:**
- Global caches without limits
- Event listeners not removed
- Closures holding references
- Large in-memory datasets

**Fix:**
```javascript
// BAD: Unbounded cache
const cache = {};
app.get('/data', (req, res) => {
  cache[req.query.id] = largeData;  // Never cleaned up!
});

// GOOD: Bounded cache with LRU
import LRU from 'lru-cache';
const cache = new LRU({ max: 500, maxAge: 1000 * 60 * 5 });

// BAD: Event listener leak
setInterval(() => {
  prisma.$on('query', handleQuery);  // Adds new listener every time!
}, 1000);

// GOOD: Add listener once
prisma.$on('query', handleQuery);
```

---

### 5. Inefficient Caching

**Symptom:** Repeated expensive queries

**Detection:**
```bash
# Check cache hit rate
redis-cli INFO stats | grep keyspace_hits
redis-cli INFO stats | grep keyspace_misses
```

**Fix:**
```javascript
// Implement multi-layer caching
import Redis from 'redis';
const redis = Redis.createClient();

async function getThesis(id) {
  // Layer 1: In-memory cache (fast but limited)
  const memCached = inMemoryCache.get(id);
  if (memCached) return memCached;

  // Layer 2: Redis cache (fast and scalable)
  const redisCached = await redis.get(`thesis:${id}`);
  if (redisCached) {
    const data = JSON.parse(redisCached);
    inMemoryCache.set(id, data);
    return data;
  }

  // Layer 3: Database (source of truth)
  const data = await prisma.thesis.findUnique({ where: { id } });
  await redis.setex(`thesis:${id}`, 300, JSON.stringify(data));
  inMemoryCache.set(id, data);
  return data;
}
```

---

### 6. Blocking Operations

**Symptom:** Request queue builds up, timeouts

**Common Issues:**
- Synchronous file operations
- CPU-intensive tasks in request handler
- Blocking crypto operations
- Large JSON.stringify/parse

**Fix:**
```javascript
// BAD: Blocking file read
const data = fs.readFileSync('/large-file.pdf');  // Blocks event loop!

// GOOD: Async file read
const data = await fs.promises.readFile('/large-file.pdf');

// BAD: CPU-intensive task
app.post('/process', (req, res) => {
  const result = expensiveCalculation(req.body);  // Blocks!
  res.json(result);
});

// GOOD: Worker threads
import { Worker } from 'worker_threads';

app.post('/process', async (req, res) => {
  const worker = new Worker('./worker.js');
  worker.postMessage(req.body);
  worker.on('message', result => res.json(result));
});
```

---

## OPTIMIZATION STRATEGIES

### 1. Database Optimization

```sql
-- Regular maintenance
VACUUM ANALYZE;

-- Update table statistics
ANALYZE "Thesis";

-- Rebuild indexes
REINDEX TABLE "Thesis";

-- Monitor slow queries
ALTER SYSTEM SET log_min_duration_statement = 100;
SELECT pg_reload_conf();

-- Optimize configuration (postgresql.conf)
shared_buffers = 256MB
effective_cache_size = 1GB
maintenance_work_mem = 64MB
checkpoint_completion_target = 0.9
wal_buffers = 16MB
default_statistics_target = 100
random_page_cost = 1.1
effective_io_concurrency = 200
work_mem = 4MB
min_wal_size = 1GB
max_wal_size = 4GB
max_worker_processes = 4
max_parallel_workers_per_gather = 2
max_parallel_workers = 4
```

### 2. Application Optimization

```javascript
// Enable compression
import compression from 'compression';
app.use(compression());

// Enable caching headers
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/admin')) {
    res.set('Cache-Control', 'public, max-age=300');
  }
  next();
});

// Connection pooling
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL + '?connection_limit=20&pool_timeout=10'
    }
  }
});

// Implement rate limiting (already done)
import rateLimit from 'express-rate-limit';
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100
});
app.use(limiter);

// Static file caching
app.use(express.static('public', {
  maxAge: '1d',
  etag: true
}));
```

### 3. Frontend Optimization

```html
<!-- Lazy load images -->
<img src="placeholder.jpg" data-src="real-image.jpg" loading="lazy">

<!-- Preload critical resources -->
<link rel="preload" href="/critical.css" as="style">
<link rel="preload" href="/critical.js" as="script">

<!-- Defer non-critical JavaScript -->
<script src="/analytics.js" defer></script>

<!-- Use CDN for libraries -->
<script src="https://cdn.jsdelivr.net/npm/alpinejs@3.x.x/dist/cdn.min.js"></script>

<!-- Minify and bundle assets -->
<!-- Use tools like Webpack, Rollup, or Vite -->
```

---

## MONITORING & PROFILING

### Real-time Monitoring

```bash
# Monitor Node.js process
npm install -g pm2
pm2 start server.js --name thesis-app
pm2 monit

# Monitor with clinic
clinic doctor -- node server.js
clinic bubbleprof -- node server.js
clinic flame -- node server.js

# Monitor PostgreSQL
pg_top -d thesis_repo

# Monitor system resources
htop
iotop
```

### Application Performance Monitoring (APM)

```javascript
// Option 1: New Relic
import newrelic from 'newrelic';

// Option 2: Datadog
import tracer from 'dd-trace';
tracer.init();

// Option 3: Elastic APM
import apm from 'elastic-apm-node';
apm.start({
  serviceName: 'thesis-repository',
  serverUrl: 'http://localhost:8200'
});

// Option 4: Prometheus + Grafana
import promClient from 'prom-client';
const register = new promClient.Registry();
promClient.collectDefaultMetrics({ register });

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});
```

---

## PRODUCTION CHECKLIST

### Before Deployment:

- [ ] Run all performance tests
- [ ] Load test with expected traffic + 50%
- [ ] Database indexes created for all frequently queried columns
- [ ] Query result caching implemented
- [ ] Connection pooling configured
- [ ] Rate limiting enabled
- [ ] Compression enabled
- [ ] Static file caching configured
- [ ] CDN configured for static assets
- [ ] Database backup and recovery tested
- [ ] Monitoring and alerting set up
- [ ] Error tracking configured (Sentry, etc.)
- [ ] SSL/TLS certificates installed
- [ ] Security headers configured
- [ ] CORS properly configured
- [ ] Environment variables secured
- [ ] Log rotation configured
- [ ] Health check endpoint implemented
- [ ] Graceful shutdown implemented
- [ ] Auto-scaling rules configured
- [ ] Disaster recovery plan documented
- [ ] Performance baseline documented

### Post-Deployment:

- [ ] Monitor error rates
- [ ] Monitor response times
- [ ] Monitor CPU/memory usage
- [ ] Monitor database performance
- [ ] Monitor disk usage
- [ ] Monitor cache hit rates
- [ ] Set up alerts for anomalies
- [ ] Review slow query logs
- [ ] Optimize based on real traffic patterns
- [ ] Regular performance audits

---

## PERFORMANCE TESTING SCHEDULE

### Development:
- **Daily:** Run basic performance tests before commits
- **Weekly:** Full performance test suite
- **Before Release:** Comprehensive load testing

### Staging:
- **Weekly:** Automated performance regression tests
- **Before Production:** Full load test matching production traffic

### Production:
- **Continuous:** Real-time monitoring
- **Monthly:** Performance audit and optimization
- **Quarterly:** Capacity planning and load testing

---

**End of Guide**

For questions or issues, refer to the project documentation or contact the development team.
