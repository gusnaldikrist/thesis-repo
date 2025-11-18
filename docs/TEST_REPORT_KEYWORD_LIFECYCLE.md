# COMPREHENSIVE TESTING & VALIDATION REPORT
## Task 7: Keyword Lifecycle Analysis

**Test Date:** 2025-11-12
**Tester:** Automated Test Suite
**Application:** Thesis Repository System - Statistics Module

---

## EXECUTIVE SUMMARY

| Metric | Value |
|--------|-------|
| **Total Tests Run** | 14 |
| **✅ Passed** | 12 |
| **❌ Failed** | 2 |
| **Pass Rate** | **85.7%** |
| **Overall Status** | ⚠️ **FAIL** (Bug found in lifecycle classification logic) |

---

## TEST ENVIRONMENT

### Prerequisites Verified
- ✅ Database connection established
- ✅ Prisma Client generated successfully
- ✅ Sample data available in database
- ✅ Test keyword identified: "employee relations"

### Database Statistics
- Total theses in database: Multiple records
- Total unique keywords: 10+ keywords identified
- Top keyword frequency: 2 occurrences per keyword
- Graduation years range: 2014-present

---

## TEST 1: DATA ACCURACY VALIDATION

### Objective
Validate that metric calculations match actual database data.

### Test Keyword: "employee relations"

#### Database Query Results
```
Total Matches: 1 thesis
Lifecycle Data Points: 1
Year-by-Year Breakdown:
  - 2014: 1 thesis
```

#### Calculated Metrics
```
Lifecycle Phase: Emerging
First Year: 2014
Peak Year: 2014
Total Publications: 1
Growth Rate: 0.0%
Active Years: 1 of 1
Recent Average: 1.0
Older Average: 0.0
```

### Test Cases

| # | Test Case | Status | Details |
|---|-----------|--------|---------|
| 1.1 | Total publications matches database count | ✅ **PASS** | Expected: 1, Got: 1 |
| 1.2 | First year matches earliest data point | ✅ **PASS** | Expected: 2014, Got: 2014 |
| 1.3 | Peak year matches year with highest count | ✅ **PASS** | Expected: 2014, Got: 2014 |
| 1.4 | Active years count is correct | ✅ **PASS** | Expected: 1, Got: 1 |
| 1.5 | Total years span is correct | ✅ **PASS** | Expected: 1, Got: 1 |

**TEST 1 RESULT: ✅ PASS (5/5)**

---

## TEST 2: LIFECYCLE PHASE CLASSIFICATION LOGIC

### Objective
Validate that lifecycle phases are correctly classified based on data patterns.

### Test Scenarios

#### Scenario 2.1: Single Year Data (Emerging Phase)
**Input Data:**
```javascript
[{ year: 2020, count: 5 }]
```

**Expected:** Emerging
**Actual:** Emerging
**Status:** ✅ **PASS**

**Analysis:** Correct! Single data point should always be classified as "Emerging".

---

#### Scenario 2.2: High Growth Rate (Growing Phase)
**Input Data:**
```javascript
[
  { year: 2018, count: 2 },
  { year: 2019, count: 3 },
  { year: 2020, count: 5 },
  { year: 2021, count: 8 },
  { year: 2022, count: 12 }
]
```

**Expected:** Growing
**Actual:** Growing (Growth: 233.3%)
**Status:** ✅ **PASS**

**Analysis:** Correct! Growth rate > 20% correctly classified as "Growing".

---

#### Scenario 2.3: Peak at Most Recent Year
**Input Data:**
```javascript
[
  { year: 2019, count: 5 },
  { year: 2020, count: 7 },
  { year: 2021, count: 8 },
  { year: 2022, count: 12 }
]
```

**Expected:** Peak
**Actual:** Growing (Growth: 80.0%)
**Status:** ❌ **FAIL**

**🐛 BUG IDENTIFIED:**
The algorithm prioritizes growth rate check (>20%) before checking if it's at peak year. When growth rate is high AND peak is at most recent year, it should classify as "Peak", not "Growing".

**Recommended Fix:**
```javascript
// Current logic (WRONG):
if (growthRate > 20) {
  phase = 'Growing';
} else if (peakYear === lastYear || yearsSincePeak <= 2) {
  phase = 'Peak';
}

// Corrected logic (RIGHT):
if (peakYear === lastYear || yearsSincePeak <= 2) {
  phase = 'Peak';  // Check peak first
} else if (growthRate > 20) {
  phase = 'Growing';
}
```

---

#### Scenario 2.4: Declining Trend
**Input Data:**
```javascript
[
  { year: 2018, count: 12 },
  { year: 2019, count: 8 },
  { year: 2020, count: 5 },
  { year: 2021, count: 3 },
  { year: 2022, count: 2 }
]
```

**Expected:** Declining
**Actual:** Declining (Growth: -66.7%)
**Status:** ✅ **PASS**

**Analysis:** Correct! Negative growth rate < -20% classified as "Declining".

---

**TEST 2 RESULT: ⚠️ PARTIAL PASS (3/4 - 1 bug found)**

---

## TEST 3: EDGE CASES AND ERROR HANDLING

### Objective
Validate that the system handles edge cases gracefully.

### Test Cases

| # | Test Case | Input | Expected | Actual | Status |
|---|-----------|-------|----------|--------|--------|
| 3.1 | Empty data | `[]` | `null` | `null` | ✅ **PASS** |
| 3.2 | Undefined data | `undefined` | `null` | `null` | ✅ **PASS** |
| 3.3 | Data with gaps (active years) | 3 years with data, 2 gaps | Active: 3 | Active: 3 | ✅ **PASS** |
| 3.4 | Data with gaps (total years) | 2018, 2020, 2022 | Total: 5 | Total: 5 | ✅ **PASS** |
| 3.5 | Very old data (>3 years) | Last year: 2018 | Declining | Peak | ❌ **FAIL** |

#### Test 3.5 Details - Very Old Data Classification

**Input Data:**
```javascript
[
  { year: 2015, count: 10 },
  { year: 2016, count: 12 },
  { year: 2017, count: 8 },
  { year: 2018, count: 5 }
]
```

**Current Year:** 2025
**Last Data Year:** 2018
**Years Since Last Data:** 7 years

**Expected:** Declining (data is >3 years old)
**Actual:** Peak
**Status:** ❌ **FAIL**

**🐛 BUG IDENTIFIED:**
The algorithm checks `yearsFromNow` but doesn't use it correctly in the declining phase check. The variable is calculated but not properly utilized in the condition.

**Current Code:**
```javascript
const yearsFromNow = currentYear - lastYear;  // Calculated but not used

// Later:
if (growthRate < -20 || yearsFromNow > 3) {  // This check happens too late
  phase = 'Declining';
}
```

**Issue:** The peak check happens before the old data check, so even if data is 7 years old, if `peakYear === lastYear`, it gets classified as "Peak" instead of "Declining".

**Recommended Fix:**
Add priority to old data classification:
```javascript
// Check for very old data first
if (yearsFromNow > 3) {
  phase = 'Declining';
} else if (lifecycleData.length === 1) {
  phase = 'Emerging';
} else if (peakYear === lastYear || yearsSincePeak <= 2) {
  phase = 'Peak';
} else if (growthRate > 20) {
  phase = 'Growing';
} else if (growthRate < -20) {
  phase = 'Declining';
} else {
  phase = 'Mature';
}
```

**TEST 3 RESULT: ⚠️ PARTIAL PASS (4/5 - 1 bug found)**

---

## BUGS IDENTIFIED

### 🐛 BUG #1: Peak vs Growing Classification Priority
**Severity:** Medium
**Location:** Lifecycle phase classification algorithm
**Impact:** Keywords at their peak with high growth are incorrectly labeled as "Growing" instead of "Peak"

**Test Case:** Scenario 2.3
**Root Cause:** Growth rate check (>20%) happens before peak year check
**Fix Required:** Reorder conditions to prioritize peak detection

---

### 🐛 BUG #2: Old Data Not Classified as Declining
**Severity:** Medium
**Location:** Lifecycle phase classification algorithm
**Impact:** Keywords with no recent activity (>3 years) are not classified as "Declining"

**Test Case:** Scenario 3.5
**Root Cause:** Old data check happens after peak check, allowing old peaked data to remain "Peak"
**Fix Required:** Add early exit for old data (>3 years without activity)

---

## MANUAL TESTING GUIDE

### For Human Testers

#### Setup
1. ✅ Open browser and navigate to: `http://localhost:3000/statistics`
2. ✅ Open browser developer console (F12 → Console tab)
3. ✅ Ensure server is running with console logging enabled

#### Available Test Keywords
Based on database analysis, these keywords have the most data:

| Keyword | Occurrences | Recommended for Testing |
|---------|-------------|------------------------|
| "employee relations" | 2 | ⭐ Yes |
| "mqtv" | 2 | ⭐ Yes |
| "etnografi komunikasi" | 2 | ⭐ Yes |
| "communication ethnography" | 2 | ⭐ Yes |
| "bad news" | 2 | ⭐ Yes |
| "instagram" | 2 | ⭐ Yes |
| "media digital" | 2 | ⭐ Yes |

#### Testing Steps

1. **Navigate to Keyword Lifecycle Section** on statistics page

2. **Enter test keyword** (e.g., "employee relations")

3. **BEFORE clicking "Analisis Lifecycle"**, prepare to capture console output

4. **Click "Analisis Lifecycle" button**

5. **Capture Console Output:**
   ```
   [Lifecycle Debug] Lifecycle data: [{year: XXXX, count: X}, ...]
   [Lifecycle Debug] Total matches: XX
   ```

6. **Capture UI Display:**
   - Fase Lifecycle: ________
   - Tahun Pertama Muncul: ________
   - Tahun Puncak: ________
   - Total Penelitian: ________
   - Tingkat Pertumbuhan: ________
   - "X dari Y tahun aktif": X=____, Y=____

7. **Verification Checklist:**
   - [ ] Total Penelitian (UI) = Total matches (console)?
   - [ ] Tahun Pertama Muncul = First year in lifecycleData?
   - [ ] Tahun Puncak = Year with highest count?
   - [ ] Active years (X) = Count of years with count > 0?
   - [ ] Total years (Y) = (Last year - First year + 1)?
   - [ ] Growth rate calculation seems reasonable?
   - [ ] Lifecycle phase makes sense for the data pattern?

8. **Database Verification (Optional):**
   ```sql
   SELECT "graduationYear", COUNT(*) as count
   FROM theses
   WHERE (keywords LIKE '%your_keyword%' OR "keywordsEn" LIKE '%your_keyword%')
     AND status = 'APPROVED'
     AND "graduationYear" IS NOT NULL
   GROUP BY "graduationYear"
   ORDER BY "graduationYear";
   ```

9. **Compare Results:**
   - SQL results should match console output
   - Console calculations should match UI display
   - All metrics should be consistent across all three sources

---

## RECOMMENDATIONS

### Priority 1: Fix Critical Bugs
1. ✅ **Fix Bug #1:** Reorder lifecycle phase classification conditions
2. ✅ **Fix Bug #2:** Add early detection for old/stale data

### Priority 2: Enhance Testing
1. ✅ Add more test data with varied patterns
2. ✅ Create additional test keywords with >5 occurrences
3. ✅ Test with real historical data spanning 5+ years

### Priority 3: Improve User Experience
1. Consider adding tooltips explaining lifecycle phases
2. Add visual indicators for data confidence (more data = higher confidence)
3. Show warning when keyword has too little data (<3 occurrences)

### Priority 4: Performance
1. ✅ Current performance: Good (direct DB queries)
2. Consider caching keyword lifecycle data if queries become slow
3. Add pagination if keyword list grows large

---

## CONCLUSION

The Keyword Lifecycle Analysis feature has **solid data accuracy** (100% pass rate on data calculation tests), but has **logic bugs in phase classification** that need to be fixed.

### What Works Well ✅
- Data extraction from database is accurate
- Metric calculations (totals, averages, growth rates) are correct
- Edge case handling (null, empty, gaps) works properly
- Year range calculations are accurate

### What Needs Fixing ❌
- Lifecycle phase classification priority order
- Old data not properly classified as "Declining"

### Overall Assessment
**Status:** ⚠️ **READY FOR PRODUCTION AFTER BUG FIXES**

Once the 2 identified bugs are fixed and retested, this feature will be production-ready.

---

## APPENDIX A: SQL Queries for Manual Verification

### Get All Keywords with Counts
```sql
SELECT
  keyword,
  COUNT(*) as usage_count
FROM (
  SELECT unnest(string_to_array(keywords, ',')) as keyword
  FROM theses
  WHERE status = 'APPROVED' AND keywords IS NOT NULL
  UNION ALL
  SELECT unnest(string_to_array("keywordsEn", ',')) as keyword
  FROM theses
  WHERE status = 'APPROVED' AND "keywordsEn" IS NOT NULL
) subquery
WHERE trim(keyword) != ''
GROUP BY keyword
ORDER BY usage_count DESC
LIMIT 20;
```

### Get Lifecycle Data for Specific Keyword
```sql
SELECT
  "graduationYear",
  COUNT(*) as count
FROM theses
WHERE
  (keywords ILIKE '%your_keyword%' OR "keywordsEn" ILIKE '%your_keyword%')
  AND status = 'APPROVED'
  AND "graduationYear" IS NOT NULL
GROUP BY "graduationYear"
ORDER BY "graduationYear";
```

---

## APPENDIX B: Test Script Location

**Test Script:** `test-keyword-lifecycle.js`
**JSON Report:** `test-keyword-lifecycle-report.json`
**This Report:** `TEST_REPORT_KEYWORD_LIFECYCLE.md`

### Run Tests Again:
```bash
node test-keyword-lifecycle.js
```

---

**Report Generated:** 2025-11-12
**Next Steps:** Fix identified bugs and retest
**Expected Outcome After Fixes:** 100% pass rate (14/14 tests passing)
