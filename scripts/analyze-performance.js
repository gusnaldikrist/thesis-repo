#!/usr/bin/env node

/**
 * STATIC CODE PERFORMANCE ANALYZER
 *
 * Analyzes codebase for common performance anti-patterns:
 * - N+1 queries
 * - Missing pagination
 * - Synchronous operations
 * - Memory leaks
 * - Inefficient loops
 *
 * Usage: node analyze-performance.js
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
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

// Performance anti-patterns to detect
const antiPatterns = {
  nPlusOne: {
    name: 'Potential N+1 Query',
    severity: 'HIGH',
    patterns: [
      /for\s*\(.*\)\s*\{[\s\S]*?await\s+prisma\./,
      /\.map\s*\(.*\)\s*=>[\s\S]*?await\s+prisma\./,
      /\.forEach\s*\(.*\)\s*=>[\s\S]*?await\s+prisma\./
    ],
    description: 'Database query inside a loop - causes N+1 query problem'
  },
  syncFileOps: {
    name: 'Synchronous File Operation',
    severity: 'HIGH',
    patterns: [
      /fs\.readFileSync/,
      /fs\.writeFileSync/,
      /fs\.readdirSync/,
      /fs\.statSync/
    ],
    description: 'Blocking file operation - blocks event loop'
  },
  noPagination: {
    name: 'Missing Pagination',
    severity: 'MEDIUM',
    patterns: [
      /findMany\s*\(\s*\{(?![\s\S]*?(take|skip))[\s\S]*?\}\s*\)/
    ],
    description: 'findMany without take/skip - may return all records'
  },
  selectAll: {
    name: 'SELECT * Pattern',
    severity: 'LOW',
    patterns: [
      /findMany\s*\(\s*\{(?![\s\S]*?select)[\s\S]*?include[\s\S]*?\}\s*\)/
    ],
    description: 'Using include without select - may fetch unnecessary columns'
  },
  noCache: {
    name: 'Repeated Expensive Query',
    severity: 'MEDIUM',
    patterns: [
      /findUnique.*system|setting|config/i
    ],
    description: 'Configuration query not cached - should use caching'
  },
  largeLoop: {
    name: 'Large Array Processing',
    severity: 'MEDIUM',
    patterns: [
      /\.map\s*\([^)]*\)\.map\s*\(/,
      /\.filter\s*\([^)]*\)\.filter\s*\(/,
      /\.reduce\s*\([^)]*\)\.reduce\s*\(/
    ],
    description: 'Multiple array operations - consider combining'
  }
};

async function analyzeFile(filePath) {
  const content = await fs.readFile(filePath, 'utf-8');
  const issues = [];

  for (const [key, pattern] of Object.entries(antiPatterns)) {
    for (const regex of pattern.patterns) {
      if (regex.test(content)) {
        const lines = content.split('\n');
        const lineNumbers = [];

        lines.forEach((line, index) => {
          if (regex.test(line)) {
            lineNumbers.push(index + 1);
          }
        });

        issues.push({
          file: path.relative(process.cwd(), filePath),
          type: pattern.name,
          severity: pattern.severity,
          description: pattern.description,
          lines: lineNumbers.slice(0, 3) // Show first 3 occurrences
        });
      }
    }
  }

  return issues;
}

async function walkDir(dir, fileList = []) {
  const files = await fs.readdir(dir);

  for (const file of files) {
    const filePath = path.join(dir, file);
    const stat = await fs.stat(filePath);

    if (stat.isDirectory()) {
      // Skip node_modules, .git, etc.
      if (!['node_modules', '.git', 'dist', 'build', 'coverage'].includes(file)) {
        await walkDir(filePath, fileList);
      }
    } else if (file.endsWith('.js')) {
      fileList.push(filePath);
    }
  }

  return fileList;
}

async function analyzeCodebase() {
  header('STATIC CODE PERFORMANCE ANALYSIS');

  log('Scanning codebase...', 'yellow');

  const srcDir = path.join(__dirname, 'src');
  const files = await walkDir(srcDir);

  log(`Found ${files.length} JavaScript files\n`, 'cyan');

  const allIssues = [];

  for (const file of files) {
    const issues = await analyzeFile(file);
    allIssues.push(...issues);
  }

  // Group by severity
  const critical = allIssues.filter(i => i.severity === 'HIGH');
  const warnings = allIssues.filter(i => i.severity === 'MEDIUM');
  const info = allIssues.filter(i => i.severity === 'LOW');

  header('ANALYSIS RESULTS');

  console.log(`Total Issues Found: ${allIssues.length}`);
  console.log(`  🔴 High Severity: ${critical.length}`);
  console.log(`  🟡 Medium Severity: ${warnings.length}`);
  console.log(`  🔵 Low Severity: ${info.length}\n`);

  if (critical.length > 0) {
    log('\n🔴 HIGH SEVERITY ISSUES:', 'red');
    critical.forEach(issue => {
      console.log(`\nFile: ${issue.file}`);
      console.log(`Type: ${issue.type}`);
      console.log(`Lines: ${issue.lines.join(', ')}`);
      console.log(`Description: ${issue.description}`);
    });
  }

  if (warnings.length > 0) {
    log('\n🟡 MEDIUM SEVERITY ISSUES:', 'yellow');
    warnings.forEach(issue => {
      console.log(`\nFile: ${issue.file}`);
      console.log(`Type: ${issue.type}`);
      console.log(`Lines: ${issue.lines.join(', ')}`);
      console.log(`Description: ${issue.description}`);
    });
  }

  if (info.length > 0) {
    log('\n🔵 LOW SEVERITY ISSUES (Optimization Opportunities):', 'cyan');
    info.forEach(issue => {
      console.log(`\nFile: ${issue.file}`);
      console.log(`Type: ${issue.type}`);
      console.log(`Lines: ${issue.lines.join(', ')}`);
      console.log(`Description: ${issue.description}`);
    });
  }

  // Recommendations
  header('RECOMMENDATIONS');

  if (critical.length > 0) {
    log('\n🔴 CRITICAL FIXES NEEDED:', 'red');
    log('  1. Fix N+1 query problems by using include/select');
    log('  2. Replace synchronous file operations with async versions');
    log('  3. These issues can cause significant performance degradation');
  }

  if (warnings.length > 0) {
    log('\n🟡 RECOMMENDED OPTIMIZATIONS:', 'yellow');
    log('  1. Add pagination to all findMany queries');
    log('  2. Implement caching for configuration/settings queries');
    log('  3. Optimize array processing operations');
  }

  if (info.length > 0) {
    log('\n🔵 OPTIONAL OPTIMIZATIONS:', 'cyan');
    log('  1. Use select to fetch only needed columns');
    log('  2. Combine multiple array operations');
  }

  // Score
  let score = 100;
  score -= critical.length * 15;
  score -= warnings.length * 5;
  score -= info.length * 2;
  score = Math.max(0, score);

  log(`\n\nCODE QUALITY SCORE: ${score}/100`,
      score >= 80 ? 'green' : score >= 60 ? 'yellow' : 'red');

  // Save report
  const report = {
    timestamp: new Date().toISOString(),
    totalIssues: allIssues.length,
    bySeverity: {
      high: critical.length,
      medium: warnings.length,
      low: info.length
    },
    score,
    issues: allIssues
  };

  await fs.writeFile(
    `code-analysis-report-${Date.now()}.json`,
    JSON.stringify(report, null, 2)
  );

  log('\nDetailed report saved to code-analysis-report-*.json', 'cyan');
}

analyzeCodebase().catch(error => {
  log(`ERROR: ${error.message}`, 'red');
  console.error(error);
  process.exit(1);
});
