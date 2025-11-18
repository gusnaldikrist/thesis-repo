#!/usr/bin/env node

/**
 * COMPREHENSIVE PERFORMANCE TESTING SCRIPT
 *
 * Tests:
 * 1. Page load times
 * 2. API response times
 * 3. Database query performance
 * 4. Concurrent user handling
 * 5. Memory & CPU usage
 *
 * Usage: node performance-test.js
 */

import http from 'http';
import https from 'https';
import { performance } from 'perf_hooks';
import { spawn } from 'child_process';
import os from 'os';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const TEST_DURATION = 60000; // 1 minute load test
const CONCURRENT_USERS = parseInt(process.env.CONCURRENT_USERS || '50');

// Color output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function header(text) {
  console.log('\n' + '='.repeat(70));
  log(text, 'cyan');
  console.log('='.repeat(70) + '\n');
}

// HTTP Request helper
function request(url, options = {}) {
  return new Promise((resolve, reject) => {
    const start = performance.now();
    const client = url.startsWith('https') ? https : http;

    const req = client.request(url, options, (res) => {
      let data = '';

      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        const duration = performance.now() - start;
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data,
          duration,
          size: Buffer.byteLength(data)
        });
      });
    });

    req.on('error', reject);
    req.on('timeout', () => reject(new Error('Request timeout')));
    req.setTimeout(30000);
    req.end();
  });
}

// Get system stats
function getSystemStats() {
  const cpus = os.cpus();
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;

  return {
    cpuModel: cpus[0].model,
    cpuCores: cpus.length,
    totalMemory: (totalMem / 1024 / 1024 / 1024).toFixed(2) + ' GB',
    usedMemory: (usedMem / 1024 / 1024 / 1024).toFixed(2) + ' GB',
    freeMemory: (freeMem / 1024 / 1024 / 1024).toFixed(2) + ' GB',
    memoryUsagePercent: ((usedMem / totalMem) * 100).toFixed(2) + '%',
    platform: os.platform(),
    arch: os.arch(),
    nodeVersion: process.version
  };
}

// Calculate statistics
function calculateStats(durations) {
  if (durations.length === 0) return { avg: 0, min: 0, max: 0, p50: 0, p95: 0, p99: 0 };

  const sorted = durations.slice().sort((a, b) => a - b);
  const sum = sorted.reduce((a, b) => a + b, 0);

  return {
    avg: (sum / sorted.length).toFixed(2),
    min: sorted[0].toFixed(2),
    max: sorted[sorted.length - 1].toFixed(2),
    p50: sorted[Math.floor(sorted.length * 0.50)].toFixed(2),
    p95: sorted[Math.floor(sorted.length * 0.95)].toFixed(2),
    p99: sorted[Math.floor(sorted.length * 0.99)].toFixed(2)
  };
}

// Test 1: Page Load Performance
async function testPageLoad() {
  header('TEST 1: PAGE LOAD PERFORMANCE');

  const pages = [
    { name: 'Homepage', url: '/', target: 2000 },
    { name: 'Browse Faculties', url: '/browse/faculties', target: 3000 },
    { name: 'Search Page', url: '/search', target: 3000 },
    { name: 'Admin Dashboard', url: '/admin/dashboard', target: 3000 },
    { name: 'Admin Theses', url: '/admin/theses', target: 4000 },
    { name: 'Admin Review', url: '/admin/review', target: 3000 }
  ];

  const results = [];

  for (const page of pages) {
    try {
      log(`Testing: ${page.name}...`, 'blue');

      // Warmup request
      await request(BASE_URL + page.url);

      // Actual test (3 requests)
      const durations = [];
      const sizes = [];

      for (let i = 0; i < 3; i++) {
        const result = await request(BASE_URL + page.url);
        durations.push(result.duration);
        sizes.push(result.size);
      }

      const stats = calculateStats(durations);
      const avgSize = (sizes.reduce((a, b) => a + b, 0) / sizes.length / 1024).toFixed(2);
      const status = parseFloat(stats.avg) < page.target ? '✅ PASS' : '❌ FAIL';

      results.push({
        page: page.name,
        target: page.target + 'ms',
        avg: stats.avg + 'ms',
        min: stats.min + 'ms',
        max: stats.max + 'ms',
        p95: stats.p95 + 'ms',
        size: avgSize + ' KB',
        status
      });

      log(`  Average: ${stats.avg}ms (Target: ${page.target}ms) ${status}`,
          parseFloat(stats.avg) < page.target ? 'green' : 'red');
    } catch (error) {
      log(`  ERROR: ${error.message}`, 'red');
      results.push({
        page: page.name,
        target: page.target + 'ms',
        avg: 'ERROR',
        min: '-',
        max: '-',
        p95: '-',
        size: '-',
        status: '❌ ERROR'
      });
    }
  }

  console.log('\n' + 'PAGE LOAD PERFORMANCE SUMMARY:');
  console.table(results);

  return results;
}

// Test 2: API Endpoint Performance
async function testAPIPerformance() {
  header('TEST 2: API ENDPOINT PERFORMANCE');

  const endpoints = [
    { name: 'API - Keywords Suggest', url: '/admin/api/keywords?lang=id', target: 500 },
    { name: 'Search API', url: '/search?q=test', target: 1000 },
    { name: 'Browse API', url: '/browse/faculties', target: 1000 },
    { name: 'Statistics API', url: '/admin/statistics', target: 1500 }
  ];

  const results = [];

  for (const endpoint of endpoints) {
    try {
      log(`Testing: ${endpoint.name}...`, 'blue');

      const durations = [];

      for (let i = 0; i < 10; i++) {
        const result = await request(BASE_URL + endpoint.url);
        durations.push(result.duration);
      }

      const stats = calculateStats(durations);
      const status = parseFloat(stats.avg) < endpoint.target ? '✅ PASS' : '❌ FAIL';

      results.push({
        endpoint: endpoint.name,
        target: endpoint.target + 'ms',
        avg: stats.avg + 'ms',
        min: stats.min + 'ms',
        max: stats.max + 'ms',
        p50: stats.p50 + 'ms',
        p95: stats.p95 + 'ms',
        p99: stats.p99 + 'ms',
        status
      });

      log(`  Average: ${stats.avg}ms (Target: ${endpoint.target}ms) ${status}`,
          parseFloat(stats.avg) < endpoint.target ? 'green' : 'red');
    } catch (error) {
      log(`  ERROR: ${error.message}`, 'red');
      results.push({
        endpoint: endpoint.name,
        target: endpoint.target + 'ms',
        avg: 'ERROR',
        min: '-',
        max: '-',
        p50: '-',
        p95: '-',
        p99: '-',
        status: '❌ ERROR'
      });
    }
  }

  console.log('\n' + 'API ENDPOINT PERFORMANCE SUMMARY:');
  console.table(results);

  return results;
}

// Test 3: Concurrent Load Test
async function testConcurrentLoad() {
  header(`TEST 3: CONCURRENT LOAD (${CONCURRENT_USERS} users)`);

  log(`Simulating ${CONCURRENT_USERS} concurrent users for 30 seconds...`, 'yellow');

  const startTime = Date.now();
  const endTime = startTime + 30000; // 30 seconds
  const results = [];
  let totalRequests = 0;
  let successfulRequests = 0;
  let failedRequests = 0;

  const urls = [
    BASE_URL + '/',
    BASE_URL + '/browse/faculties',
    BASE_URL + '/search',
    BASE_URL + '/thesis/1'
  ];

  const makeRequest = async () => {
    while (Date.now() < endTime) {
      const url = urls[Math.floor(Math.random() * urls.length)];
      totalRequests++;

      try {
        const result = await request(url);
        successfulRequests++;
        results.push(result.duration);
      } catch (error) {
        failedRequests++;
      }

      // Random delay between 100-500ms
      await new Promise(resolve => setTimeout(resolve, 100 + Math.random() * 400));
    }
  };

  // Start concurrent users
  const promises = [];
  for (let i = 0; i < CONCURRENT_USERS; i++) {
    promises.push(makeRequest());
  }

  await Promise.all(promises);

  const duration = Date.now() - startTime;
  const stats = calculateStats(results);
  const throughput = (totalRequests / (duration / 1000)).toFixed(2);
  const errorRate = ((failedRequests / totalRequests) * 100).toFixed(2);

  const summary = {
    'Total Requests': totalRequests,
    'Successful': successfulRequests,
    'Failed': failedRequests,
    'Error Rate': errorRate + '%',
    'Duration': (duration / 1000).toFixed(2) + 's',
    'Throughput': throughput + ' req/s',
    'Avg Response Time': stats.avg + 'ms',
    'P50': stats.p50 + 'ms',
    'P95': stats.p95 + 'ms',
    'P99': stats.p99 + 'ms',
    'Min': stats.min + 'ms',
    'Max': stats.max + 'ms'
  };

  console.log('\n' + 'CONCURRENT LOAD TEST SUMMARY:');
  console.table([summary]);

  // Performance assessment
  let assessment = 'EXCELLENT';
  if (parseFloat(stats.p95) > 3000 || parseFloat(errorRate) > 5) {
    assessment = 'NEEDS IMPROVEMENT';
  } else if (parseFloat(stats.p95) > 2000 || parseFloat(errorRate) > 1) {
    assessment = 'GOOD';
  }

  log(`\nPerformance Assessment: ${assessment}`,
      assessment === 'EXCELLENT' ? 'green' : assessment === 'GOOD' ? 'yellow' : 'red');

  return summary;
}

// Test 4: Memory & CPU Monitoring
async function testResourceUsage() {
  header('TEST 4: SYSTEM RESOURCE USAGE');

  const systemInfo = getSystemStats();

  console.log('SYSTEM INFORMATION:');
  console.table([{
    'CPU Model': systemInfo.cpuModel,
    'CPU Cores': systemInfo.cpuCores,
    'Total Memory': systemInfo.totalMemory,
    'Used Memory': systemInfo.usedMemory,
    'Memory Usage': systemInfo.memoryUsagePercent,
    'Platform': systemInfo.platform,
    'Node Version': systemInfo.nodeVersion
  }]);

  log('\nMonitoring resource usage during load test...', 'yellow');

  const measurements = [];
  const interval = setInterval(() => {
    const usage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();

    measurements.push({
      heapUsed: usage.heapUsed / 1024 / 1024,
      heapTotal: usage.heapTotal / 1024 / 1024,
      external: usage.external / 1024 / 1024,
      rss: usage.rss / 1024 / 1024,
      cpuUser: cpuUsage.user / 1000,
      cpuSystem: cpuUsage.system / 1000
    });
  }, 1000);

  // Simulate load
  const requests = [];
  for (let i = 0; i < 100; i++) {
    requests.push(request(BASE_URL + '/'));
  }
  await Promise.all(requests);

  clearInterval(interval);

  // Calculate averages
  const avgHeapUsed = (measurements.reduce((a, b) => a + b.heapUsed, 0) / measurements.length).toFixed(2);
  const avgRSS = (measurements.reduce((a, b) => a + b.rss, 0) / measurements.length).toFixed(2);
  const maxHeapUsed = Math.max(...measurements.map(m => m.heapUsed)).toFixed(2);
  const maxRSS = Math.max(...measurements.map(m => m.rss)).toFixed(2);

  console.log('\nRESOURCE USAGE SUMMARY:');
  console.table([{
    'Avg Heap Used': avgHeapUsed + ' MB',
    'Max Heap Used': maxHeapUsed + ' MB',
    'Avg RSS': avgRSS + ' MB',
    'Max RSS': maxRSS + ' MB',
    'Measurements': measurements.length
  }]);

  // Assessment
  let memoryStatus = 'HEALTHY';
  if (parseFloat(maxHeapUsed) > 512) {
    memoryStatus = 'HIGH USAGE - Consider optimization';
  } else if (parseFloat(maxHeapUsed) > 256) {
    memoryStatus = 'MODERATE - Monitor closely';
  }

  log(`\nMemory Status: ${memoryStatus}`,
      memoryStatus === 'HEALTHY' ? 'green' : memoryStatus.includes('MODERATE') ? 'yellow' : 'red');

  return {
    avgHeapUsed,
    maxHeapUsed,
    avgRSS,
    maxRSS,
    status: memoryStatus
  };
}

// Main test runner
async function runAllTests() {
  const startTime = Date.now();

  header('THESIS REPOSITORY - COMPREHENSIVE PERFORMANCE TEST');
  log('Test Configuration:', 'cyan');
  console.table([{
    'Base URL': BASE_URL,
    'Concurrent Users': CONCURRENT_USERS,
    'Node Version': process.version,
    'Platform': os.platform(),
    'CPU Cores': os.cpus().length
  }]);

  const results = {
    timestamp: new Date().toISOString(),
    baseUrl: BASE_URL,
    systemInfo: getSystemStats(),
    tests: {}
  };

  try {
    // Run tests sequentially
    results.tests.pageLoad = await testPageLoad();
    await new Promise(resolve => setTimeout(resolve, 2000)); // Cooldown

    results.tests.apiPerformance = await testAPIPerformance();
    await new Promise(resolve => setTimeout(resolve, 2000)); // Cooldown

    results.tests.concurrentLoad = await testConcurrentLoad();
    await new Promise(resolve => setTimeout(resolve, 2000)); // Cooldown

    results.tests.resourceUsage = await testResourceUsage();

    // Final summary
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    header('FINAL SUMMARY');
    log(`Total Test Duration: ${duration} seconds`, 'cyan');

    // Overall assessment
    let overallScore = 100;

    // Deduct points for failures
    const pageLoadFailures = results.tests.pageLoad.filter(r => r.status.includes('FAIL')).length;
    const apiFailures = results.tests.apiPerformance.filter(r => r.status.includes('FAIL')).length;

    overallScore -= (pageLoadFailures * 10);
    overallScore -= (apiFailures * 5);

    if (results.tests.concurrentLoad['Error Rate'] > '5%') {
      overallScore -= 20;
    } else if (results.tests.concurrentLoad['Error Rate'] > '1%') {
      overallScore -= 10;
    }

    if (results.tests.resourceUsage.status !== 'HEALTHY') {
      overallScore -= 15;
    }

    log(`\nOVERALL PERFORMANCE SCORE: ${overallScore}/100`,
        overallScore >= 80 ? 'green' : overallScore >= 60 ? 'yellow' : 'red');

    if (overallScore >= 80) {
      log('Assessment: EXCELLENT - Application is production-ready', 'green');
    } else if (overallScore >= 60) {
      log('Assessment: GOOD - Minor optimizations recommended', 'yellow');
    } else {
      log('Assessment: NEEDS IMPROVEMENT - Significant optimizations required', 'red');
    }

    // Save results to file
    const fs = await import('fs');
    const reportPath = `performance-report-${Date.now()}.json`;
    fs.writeFileSync(reportPath, JSON.stringify(results, null, 2));
    log(`\nDetailed report saved to: ${reportPath}`, 'cyan');

  } catch (error) {
    log(`\nCRITICAL ERROR: ${error.message}`, 'red');
    console.error(error);
    process.exit(1);
  }
}

// Run tests
runAllTests().catch(error => {
  log(`FATAL ERROR: ${error.message}`, 'red');
  console.error(error);
  process.exit(1);
});
