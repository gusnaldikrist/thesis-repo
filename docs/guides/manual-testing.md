# Panduan Manual Testing & Quality Assurance

**Sistem Thesis Repository - Manual Testing Guide**

Panduan lengkap untuk melakukan testing manual terhadap semua fitur sistem. Dokumentasi ini ditujukan untuk QA tester, developer, atau siapa saja yang ingin memastikan sistem berjalan dengan baik.

---

## Daftar Isi

1. [Persiapan Testing](#persiapan-testing)
2. [Test Cases by Feature](#test-cases-by-feature)
3. [Security Testing](#security-testing)
4. [Performance Testing](#performance-testing)
5. [Compatibility Testing](#compatibility-testing)
6. [Regression Testing](#regression-testing)
7. [Bug Reporting](#bug-reporting)
8. [Testing Checklist](#testing-checklist)

---

## Persiapan Testing

### 1. Environment Setup

**Test Environments:**
- **Local Development:** `http://localhost:3000`
- **Staging:** `https://staging.your-domain.com`
- **Production:** `https://your-domain.com`

**Test Data Preparation:**

```sql
-- Create test admin user
INSERT INTO users (username, email, password, role)
VALUES ('testadmin', 'testadmin@example.com', '$2b$10$...', 'ADMIN');

-- Create test advisors
INSERT INTO advisors (name, title, department)
VALUES
  ('Dr. Test Advisor 1', 'Professor', 'Computer Science'),
  ('Dr. Test Advisor 2', 'Associate Professor', 'Information Systems');

-- Create test examiners
INSERT INTO examiners (name, title, affiliation)
VALUES
  ('Dr. Test Examiner 1', 'Professor', 'Universitas Test'),
  ('Dr. Test Examiner 2', 'Senior Lecturer', 'Institut Test');
```

**Test Files:**
- Prepare test PDF files:
  - Small PDF (< 1MB)
  - Medium PDF (5-10MB)
  - Large PDF (45-50MB, near limit)
  - Invalid file (not PDF, e.g., .docx, .jpg)
  - Corrupted PDF

**Test Credentials:**

| Role | Username | Password |
|------|----------|----------|
| Admin | testadmin | TestPass123! |
| Super Admin | testsuperadmin | TestPass123! |

### 2. Browser & Device Matrix

**Desktop Browsers:**
- [ ] Chrome (latest)
- [ ] Firefox (latest)
- [ ] Safari (latest, macOS only)
- [ ] Edge (latest)

**Mobile Browsers:**
- [ ] Chrome Mobile (Android)
- [ ] Safari Mobile (iOS)

**Screen Resolutions:**
- [ ] Desktop: 1920x1080
- [ ] Laptop: 1366x768
- [ ] Tablet: 768x1024
- [ ] Mobile: 375x667

### 3. Testing Tools

**Recommended:**
- Browser DevTools (Network, Console)
- Lighthouse (Performance audit)
- WAVE (Accessibility testing)
- Postman (API testing)
- Screenshot tools

---

## Test Cases by Feature

## 1. Authentication & Authorization

### TC-AUTH-001: Admin Login - Valid Credentials

**Priority:** HIGH
**Type:** Functional

**Pre-conditions:**
- Admin user exists in database
- User is not logged in

**Test Steps:**
1. Navigate to `/auth/login`
2. Enter valid username: `testadmin`
3. Enter valid password: `TestPass123!`
4. Click "Login" button

**Expected Results:**
- [ ] Redirect to admin dashboard (`/admin/dashboard`)
- [ ] Success message displayed
- [ ] Admin menu visible in navigation
- [ ] No console errors

**Actual Results:** _______________

**Status:** [ ] Pass [ ] Fail

---

### TC-AUTH-002: Admin Login - Invalid Credentials

**Priority:** HIGH
**Type:** Negative

**Test Steps:**
1. Navigate to `/auth/login`
2. Enter username: `testadmin`
3. Enter wrong password: `WrongPassword123`
4. Click "Login" button

**Expected Results:**
- [ ] Error message: "Invalid username or password"
- [ ] User remains on login page
- [ ] No sensitive information leaked in error
- [ ] Password field cleared

**Status:** [ ] Pass [ ] Fail

---

### TC-AUTH-003: SQL Injection Attempt

**Priority:** CRITICAL
**Type:** Security

**Test Steps:**
1. Navigate to `/auth/login`
2. Enter username: `admin' OR '1'='1`
3. Enter password: `' OR '1'='1`
4. Click "Login" button

**Expected Results:**
- [ ] Login fails with error message
- [ ] No database error exposed
- [ ] Application doesn't crash
- [ ] Attempt logged (check server logs)

**Status:** [ ] Pass [ ] Fail

---

### TC-AUTH-004: Session Timeout

**Priority:** MEDIUM
**Type:** Security

**Test Steps:**
1. Login as admin
2. Wait for session timeout (default: 24 hours, set to 5 minutes for testing)
3. Try to access admin page

**Expected Results:**
- [ ] Redirect to login page
- [ ] Session expired message
- [ ] Previous session destroyed

**Status:** [ ] Pass [ ] Fail

---

### TC-AUTH-005: CSRF Protection

**Priority:** CRITICAL
**Type:** Security

**Test Steps:**
1. Login as admin
2. Open browser DevTools > Network
3. Submit any form (e.g., add thesis)
4. Check if CSRF token is present in request

**Expected Results:**
- [ ] CSRF token present in form (`_csrf` field)
- [ ] Token validated on server
- [ ] Request fails without valid token

**Status:** [ ] Pass [ ] Fail

---

## 2. Thesis Upload & Management

### TC-THESIS-001: Upload Thesis - Happy Path

**Priority:** CRITICAL
**Type:** Functional

**Pre-conditions:**
- Logged in as admin
- Test PDF file ready (< 50MB)
- At least 1 advisor and 1 examiner exist

**Test Steps:**

**Step 1: Author & Committee**
1. Navigate to `/admin/theses/add`
2. Enter author name: "Test Student Name"
3. Select graduation year: "2024"
4. Select study program: "Master of Computer Science"
5. Select advisor from dropdown
6. Select 2+ examiners from multi-select
7. Click "Next" button

**Expected Results:**
- [ ] All fields accept input correctly
- [ ] Validation works (required fields)
- [ ] Dropdowns load data from database
- [ ] Multi-select allows multiple selections
- [ ] Progress to Step 2

**Step 2: Thesis Metadata**
8. Enter thesis title (ID): "Sistem Manajemen Test"
9. Enter thesis title (EN): "Test Management System"
10. Enter abstract (ID): "Abstrak minimal 100 karakter untuk testing sistem repository thesis yang sedang dikembangkan untuk keperluan institusi pendidikan tinggi."
11. Enter abstract (EN): "Abstract with minimum 100 characters for testing the thesis repository system being developed for higher education institutions."
12. Add 3+ keywords: "testing, repository, sistem"
13. Select research method: "Experimental"
14. Click "Next" button

**Expected Results:**
- [ ] All text fields accept input
- [ ] Character counter shows for abstracts
- [ ] Keyword input allows multiple entries
- [ ] Validation works (min 100 chars for abstract, min 3 keywords)
- [ ] Progress to Step 3

**Step 3: File Upload**
15. Click "Choose File" button
16. Select test PDF file (5MB)
17. Wait for upload progress
18. Select access level: "PUBLIC"
19. Click "Next" button

**Expected Results:**
- [ ] File picker opens
- [ ] Upload progress bar shows
- [ ] File validation works (PDF only)
- [ ] File size validation works (max 50MB)
- [ ] Uploaded file preview shows (filename, size)
- [ ] Progress to Step 4

**Step 4: Review & Submit**
20. Review all entered information
21. Click "Submit" button

**Expected Results:**
- [ ] All data displayed correctly
- [ ] Submit button works
- [ ] Success message shown
- [ ] Redirect to thesis list
- [ ] New thesis appears in list
- [ ] PDF file saved to `uploads/theses/` directory
- [ ] Database record created

**Status:** [ ] Pass [ ] Fail

---

### TC-THESIS-002: Upload Thesis - File Size Limit

**Priority:** HIGH
**Type:** Negative

**Test Steps:**
1. Navigate to upload form Step 3
2. Try to upload PDF > 50MB (e.g., 55MB)

**Expected Results:**
- [ ] Error message: "File size exceeds 50MB limit"
- [ ] Upload rejected
- [ ] No file saved to disk

**Status:** [ ] Pass [ ] Fail

---

### TC-THESIS-003: Upload Thesis - Invalid File Type

**Priority:** HIGH
**Type:** Negative

**Test Steps:**
1. Navigate to upload form Step 3
2. Try to upload non-PDF file (e.g., .docx, .jpg)

**Expected Results:**
- [ ] Error message: "Only PDF files allowed"
- [ ] Upload rejected
- [ ] No file saved to disk

**Status:** [ ] Pass [ ] Fail

---

### TC-THESIS-004: Upload Thesis - Missing Required Fields

**Priority:** MEDIUM
**Type:** Validation

**Test Steps:**
1. Navigate to upload form Step 1
2. Leave author name empty
3. Click "Next" button

**Expected Results:**
- [ ] Validation error shown
- [ ] Error message: "Author name is required"
- [ ] Form does not progress to next step
- [ ] Error styling applied to field

**Status:** [ ] Pass [ ] Fail

---

### TC-THESIS-005: Edit Thesis

**Priority:** HIGH
**Type:** Functional

**Pre-conditions:**
- At least 1 thesis exists in database

**Test Steps:**
1. Navigate to `/admin/theses`
2. Click "Edit" on any thesis
3. Modify title (ID): "Updated Test Title"
4. Click "Update" button

**Expected Results:**
- [ ] Edit form loads with existing data
- [ ] All fields editable
- [ ] Update saves changes to database
- [ ] Success message shown
- [ ] Changes reflected in thesis list
- [ ] Updated timestamp changes

**Status:** [ ] Pass [ ] Fail

---

### TC-THESIS-006: Delete Thesis

**Priority:** HIGH
**Type:** Functional

**Test Steps:**
1. Navigate to `/admin/theses`
2. Click "Delete" on a test thesis
3. Confirm deletion in popup

**Expected Results:**
- [ ] Confirmation dialog appears
- [ ] After confirm, thesis deleted from database
- [ ] PDF file deleted from filesystem
- [ ] Success message shown
- [ ] Thesis removed from list
- [ ] No broken references (cascade delete)

**Status:** [ ] Pass [ ] Fail

---

### TC-THESIS-007: Embargo Management

**Priority:** HIGH
**Type:** Functional

**Test Steps:**
1. Navigate to thesis upload Step 3
2. Select access level: "EMBARGOED"
3. Set embargo date: 30 days from now
4. Complete upload
5. Try to access thesis as public user (logged out)
6. Wait for embargo date to pass (or manually update in DB)
7. Check access again

**Expected Results:**
- [ ] Embargo date field appears when EMBARGOED selected
- [ ] Date picker works correctly
- [ ] Thesis saved with embargo
- [ ] Public user cannot download PDF
- [ ] Message shown: "This thesis is embargoed until [date]"
- [ ] After embargo expires, thesis becomes PUBLIC
- [ ] PDF downloadable after expiry

**Status:** [ ] Pass [ ] Fail

---

### TC-THESIS-008: Restricted Access

**Priority:** MEDIUM
**Type:** Functional

**Test Steps:**
1. Create thesis with access level: "RESTRICTED"
2. Logout
3. Try to access thesis detail page
4. Try to download PDF

**Expected Results:**
- [ ] Thesis detail page visible
- [ ] Metadata visible
- [ ] Download button disabled or shows message
- [ ] Message: "This thesis is restricted. Contact admin for access"
- [ ] No way to bypass restriction

**Status:** [ ] Pass [ ] Fail

---

## 3. Search & Browse Functionality

### TC-SEARCH-001: Basic Search

**Priority:** CRITICAL
**Type:** Functional

**Test Steps:**
1. Navigate to homepage
2. Enter keyword in search box: "sistem"
3. Click "Search" button

**Expected Results:**
- [ ] Search results page loads
- [ ] Results contain keyword in title, abstract, or keywords
- [ ] Result count displayed
- [ ] Each result shows: title, author, year, abstract snippet
- [ ] Pagination works if > 10 results
- [ ] No results message if nothing found

**Status:** [ ] Pass [ ] Fail

---

### TC-SEARCH-002: Advanced Search

**Priority:** HIGH
**Type:** Functional

**Test Steps:**
1. Navigate to `/theses/search`
2. Enter title keyword: "manajemen"
3. Select year: "2024"
4. Select study program: "Computer Science"
5. Select research method: "Experimental"
6. Click "Search" button

**Expected Results:**
- [ ] Results filtered by all criteria
- [ ] Only matching theses shown
- [ ] Filter combination works (AND logic)
- [ ] Clear filters button resets form

**Status:** [ ] Pass [ ] Fail

---

### TC-SEARCH-003: Search Special Characters

**Priority:** MEDIUM
**Type:** Security

**Test Steps:**
1. Enter search query with special chars: `<script>alert('XSS')</script>`
2. Submit search

**Expected Results:**
- [ ] No JavaScript executed
- [ ] Special characters escaped in output
- [ ] No XSS vulnerability
- [ ] Search still works (returns no results or treats as literal)

**Status:** [ ] Pass [ ] Fail

---

### TC-SEARCH-004: Empty Search

**Priority:** LOW
**Type:** Edge Case

**Test Steps:**
1. Submit search with empty query
2. Or search with only spaces

**Expected Results:**
- [ ] Validation error: "Please enter a search term"
- [ ] OR show all theses with message
- [ ] No error/crash

**Status:** [ ] Pass [ ] Fail

---

### TC-BROWSE-001: Browse by Year

**Priority:** MEDIUM
**Type:** Functional

**Test Steps:**
1. Navigate to `/theses/browse/year`
2. Click on a year (e.g., "2024")

**Expected Results:**
- [ ] All theses from that year shown
- [ ] Sorted by submission date (newest first)
- [ ] Pagination works
- [ ] Year filter reflected in URL

**Status:** [ ] Pass [ ] Fail

---

### TC-BROWSE-002: Browse by Department

**Priority:** MEDIUM
**Type:** Functional

**Test Steps:**
1. Navigate to `/theses/browse/department`
2. Click on a department

**Expected Results:**
- [ ] All theses from that department shown
- [ ] Correct filtering
- [ ] Department name displayed in heading

**Status:** [ ] Pass [ ] Fail

---

### TC-BROWSE-003: Browse by Advisor

**Priority:** MEDIUM
**Type:** Functional

**Test Steps:**
1. Navigate to `/theses/browse/advisor`
2. Click on an advisor name

**Expected Results:**
- [ ] All theses supervised by that advisor shown
- [ ] Advisor info displayed (name, title)
- [ ] Sorted correctly

**Status:** [ ] Pass [ ] Fail

---

## 4. Statistics & Analytics

### TC-STATS-001: Dashboard Overview

**Priority:** MEDIUM
**Type:** Functional

**Test Steps:**
1. Navigate to `/admin/statistics` or `/statistics` (public)
2. View overview cards

**Expected Results:**
- [ ] Total theses count accurate
- [ ] Total by year accurate
- [ ] Total by department accurate
- [ ] Cards display correct numbers
- [ ] Numbers match database counts

**Status:** [ ] Pass [ ] Fail

---

### TC-STATS-002: Yearly Trends Chart

**Priority:** MEDIUM
**Type:** Functional

**Test Steps:**
1. Navigate to statistics page
2. View "Theses by Year" chart

**Expected Results:**
- [ ] Chart renders correctly (Chart.js)
- [ ] Data accurate (matches database)
- [ ] X-axis: Years
- [ ] Y-axis: Count
- [ ] Bars clickable (optional)
- [ ] Responsive on mobile

**Status:** [ ] Pass [ ] Fail

---

### TC-STATS-003: Research Methods Distribution

**Priority:** LOW
**Type:** Functional

**Test Steps:**
1. Navigate to statistics "Methodology" tab
2. View pie/donut chart

**Expected Results:**
- [ ] Chart shows distribution of research methods
- [ ] Percentages add up to 100%
- [ ] Legend shows method names
- [ ] Data accurate

**Status:** [ ] Pass [ ] Fail

---

### TC-STATS-004: Keyword Analysis - Word Cloud

**Priority:** MEDIUM
**Type:** Functional

**Test Steps:**
1. Navigate to statistics "Keywords" tab
2. View word cloud

**Expected Results:**
- [ ] Word cloud renders
- [ ] Most frequent keywords larger
- [ ] Clickable words (optional)
- [ ] No performance issues with many keywords

**Status:** [ ] Pass [ ] Fail

---

### TC-STATS-005: Export Statistics - Excel

**Priority:** MEDIUM
**Type:** Functional

**Test Steps:**
1. Navigate to statistics page
2. Click "Export to Excel" button

**Expected Results:**
- [ ] Excel file downloads
- [ ] Filename format: `thesis_statistics_YYYYMMDD.xlsx`
- [ ] File contains all data
- [ ] Properly formatted (headers, columns)
- [ ] Can open in Excel/LibreOffice

**Status:** [ ] Pass [ ] Fail

---

### TC-STATS-006: Export Statistics - CSV

**Priority:** MEDIUM
**Type:** Functional

**Test Steps:**
1. Click "Export to CSV" button

**Expected Results:**
- [ ] CSV file downloads
- [ ] Proper CSV format (comma-separated)
- [ ] UTF-8 encoding (supports Indonesian chars)
- [ ] Can open in Excel/Google Sheets

**Status:** [ ] Pass [ ] Fail

---

### TC-STATS-007: Export Statistics - PDF

**Priority:** LOW
**Type:** Functional

**Test Steps:**
1. Click "Export to PDF" button

**Expected Results:**
- [ ] PDF generates and downloads
- [ ] Contains charts and tables
- [ ] Readable format
- [ ] Includes metadata (export date, etc.)

**Status:** [ ] Pass [ ] Fail

---

## 5. Master Data Management

### TC-MASTER-001: Add Advisor

**Priority:** HIGH
**Type:** Functional

**Test Steps:**
1. Navigate to `/admin/advisors`
2. Click "Add Advisor" button
3. Fill form:
   - Name: "Dr. New Advisor"
   - Title: "Professor"
   - Department: "Computer Science"
   - Email: "newadvisor@example.com" (optional)
4. Click "Save" button

**Expected Results:**
- [ ] Form validation works
- [ ] Advisor saved to database
- [ ] Success message shown
- [ ] New advisor appears in list
- [ ] Available in thesis upload advisor dropdown

**Status:** [ ] Pass [ ] Fail

---

### TC-MASTER-002: Edit Advisor

**Priority:** MEDIUM
**Type:** Functional

**Test Steps:**
1. Navigate to `/admin/advisors`
2. Click "Edit" on an advisor
3. Change name to "Dr. Updated Name"
4. Click "Update" button

**Expected Results:**
- [ ] Edit form loads with existing data
- [ ] Changes saved
- [ ] Success message shown
- [ ] Updated name reflected everywhere (thesis list, etc.)

**Status:** [ ] Pass [ ] Fail

---

### TC-MASTER-003: Delete Advisor with Theses

**Priority:** HIGH
**Type:** Negative

**Test Steps:**
1. Try to delete advisor who has theses

**Expected Results:**
- [ ] Error message: "Cannot delete advisor with associated theses"
- [ ] OR confirmation: "This will affect X theses. Continue?"
- [ ] Deletion prevented OR cascade handled properly
- [ ] No orphaned records

**Status:** [ ] Pass [ ] Fail

---

### TC-MASTER-004: Add Examiner

**Priority:** MEDIUM
**Type:** Functional

**Test Steps:**
1. Navigate to `/admin/examiners`
2. Add new examiner with all fields
3. Save

**Expected Results:**
- [ ] Similar to advisor tests
- [ ] Examiner appears in multi-select on thesis upload

**Status:** [ ] Pass [ ] Fail

---

### TC-MASTER-005: Add Study Program

**Priority:** MEDIUM
**Type:** Functional

**Test Steps:**
1. Navigate to `/admin/study-programs`
2. Add new program
3. Save

**Expected Results:**
- [ ] Program saved
- [ ] Appears in thesis upload dropdown
- [ ] Can associate with department

**Status:** [ ] Pass [ ] Fail

---

## 6. System Settings

### TC-SETTINGS-001: Update Institution Name

**Priority:** MEDIUM
**Type:** Functional

**Test Steps:**
1. Navigate to `/admin/settings`
2. Update institution name: "Test University"
3. Click "Save" button
4. Navigate to homepage

**Expected Results:**
- [ ] Setting saved to database
- [ ] Success message shown
- [ ] New name displayed on homepage
- [ ] New name in page title/meta tags
- [ ] No need to restart server

**Status:** [ ] Pass [ ] Fail

---

### TC-SETTINGS-002: Upload Institution Logo

**Priority:** MEDIUM
**Type:** Functional

**Test Steps:**
1. Navigate to `/admin/settings`
2. Upload logo image (PNG/JPG, < 2MB)
3. Click "Save" button

**Expected Results:**
- [ ] Image validation works (format, size)
- [ ] Image uploaded to server
- [ ] Preview shown in admin
- [ ] Logo displayed on homepage
- [ ] Image properly sized/responsive

**Status:** [ ] Pass [ ] Fail

---

### TC-SETTINGS-003: Update Repository Name

**Priority:** LOW
**Type:** Functional

**Test Steps:**
1. Update repository name: "Test Repository"
2. Save
3. Check homepage and page titles

**Expected Results:**
- [ ] Name updated everywhere
- [ ] Page titles reflect change
- [ ] Footer shows new name

**Status:** [ ] Pass [ ] Fail

---

### TC-SETTINGS-004: Update Homepage Quote

**Priority:** LOW
**Type:** Functional

**Test Steps:**
1. Update homepage quote and author
2. Save
3. View homepage

**Expected Results:**
- [ ] Quote updated
- [ ] Displays correctly on homepage
- [ ] Supports long quotes (text wrapping)

**Status:** [ ] Pass [ ] Fail

---

## 7. Language Switching

### TC-LANG-001: Switch to English

**Priority:** MEDIUM
**Type:** Functional

**Test Steps:**
1. Navigate to homepage (default Indonesian)
2. Click language switcher → "English"

**Expected Results:**
- [ ] All UI text changes to English
- [ ] URL contains `/en/` or `?lang=en`
- [ ] Language preference saved (cookie/session)
- [ ] Navigation menu in English
- [ ] Form labels in English
- [ ] Validation messages in English

**Status:** [ ] Pass [ ] Fail

---

### TC-LANG-002: Switch to Indonesian

**Priority:** MEDIUM
**Type:** Functional

**Test Steps:**
1. While on English version
2. Switch back to Indonesian

**Expected Results:**
- [ ] All text changes to Indonesian
- [ ] Preference saved
- [ ] No broken translations (missing keys)

**Status:** [ ] Pass [ ] Fail

---

### TC-LANG-003: Bilingual Content Display

**Priority:** HIGH
**Type:** Functional

**Test Steps:**
1. View thesis detail page
2. Check if both ID and EN titles/abstracts shown
3. Switch language
4. Check if appropriate language highlighted

**Expected Results:**
- [ ] Both languages visible (or toggle)
- [ ] Correct language emphasized based on setting
- [ ] Fallback to available language if one missing

**Status:** [ ] Pass [ ] Fail

---

## Security Testing

### TC-SEC-001: XSS Prevention - Input Fields

**Priority:** CRITICAL
**Type:** Security

**Test Steps:**
1. In thesis title field, enter: `<script>alert('XSS')</script>`
2. Save thesis
3. View thesis detail page

**Expected Results:**
- [ ] No JavaScript executed
- [ ] Script tags escaped/sanitized
- [ ] Displays as plain text
- [ ] No XSS vulnerability

**Test in all input fields:**
- [ ] Thesis title
- [ ] Abstract
- [ ] Keywords
- [ ] Author name
- [ ] Search query

**Status:** [ ] Pass [ ] Fail

---

### TC-SEC-002: SQL Injection - Search

**Priority:** CRITICAL
**Type:** Security

**Test Steps:**
1. In search box, enter: `test' OR '1'='1`
2. Submit search

**Expected Results:**
- [ ] No SQL error shown
- [ ] Parameterized queries prevent injection
- [ ] Returns normal results or no results
- [ ] No database dump

**Status:** [ ] Pass [ ] Fail

---

### TC-SEC-003: Path Traversal - File Upload

**Priority:** CRITICAL
**Type:** Security

**Test Steps:**
1. Try to upload file with name: `../../etc/passwd.pdf`
2. Or use API to manipulate file path

**Expected Results:**
- [ ] Filename sanitized
- [ ] File saved to designated directory only
- [ ] Cannot escape upload directory
- [ ] No access to system files

**Status:** [ ] Pass [ ] Fail

---

### TC-SEC-004: Direct Object Reference

**Priority:** HIGH
**Type:** Security

**Test Steps:**
1. As public user, try to access admin URLs directly:
   - `/admin/dashboard`
   - `/admin/theses/add`
   - `/admin/settings`

**Expected Results:**
- [ ] Redirect to login page
- [ ] OR 403 Forbidden error
- [ ] No unauthorized access
- [ ] No sensitive data leaked

**Status:** [ ] Pass [ ] Fail

---

### TC-SEC-005: File Download Authorization

**Priority:** HIGH
**Type:** Security

**Test Steps:**
1. Note URL of restricted thesis PDF
2. Logout
3. Try to access PDF URL directly

**Expected Results:**
- [ ] Access denied
- [ ] No direct file serving
- [ ] Authorization checked before serving
- [ ] Cannot bypass with URL manipulation

**Status:** [ ] Pass [ ] Fail

---

### TC-SEC-006: Rate Limiting

**Priority:** MEDIUM
**Type:** Security

**Test Steps:**
1. Make 100+ rapid requests to login endpoint
2. Or search endpoint

**Expected Results:**
- [ ] Rate limit triggered after X requests
- [ ] Error: "Too many requests. Please try again later"
- [ ] Temporary block (e.g., 15 minutes)
- [ ] Prevents brute force / DoS

**Status:** [ ] Pass [ ] Fail

---

### TC-SEC-007: Password Security

**Priority:** CRITICAL
**Type:** Security

**Test Steps:**
1. Create new admin user via database/seed
2. Check password in database

**Expected Results:**
- [ ] Password hashed (bcrypt)
- [ ] Not stored in plain text
- [ ] Hash is different even for same password (salt)

**Status:** [ ] Pass [ ] Fail

---

### TC-SEC-008: HTTPS Enforcement

**Priority:** HIGH
**Type:** Security

**Test Steps:**
1. Try to access site via `http://` (not `https://`)

**Expected Results:**
- [ ] Redirect to HTTPS
- [ ] OR HSTS header present
- [ ] All resources loaded via HTTPS
- [ ] No mixed content warnings

**Status:** [ ] Pass [ ] Fail

---

## Performance Testing

### TC-PERF-001: Page Load Time - Homepage

**Priority:** MEDIUM
**Type:** Performance

**Test Steps:**
1. Open Chrome DevTools → Network tab
2. Hard reload homepage (Ctrl+Shift+R)
3. Check "Load" time in Network tab

**Expected Results:**
- [ ] Page loads in < 3 seconds (on good connection)
- [ ] First Contentful Paint < 1.5s
- [ ] Largest Contentful Paint < 2.5s
- [ ] No blocking resources

**Use Lighthouse:**
- [ ] Performance score > 80

**Status:** [ ] Pass [ ] Fail

---

### TC-PERF-002: Search Performance

**Priority:** MEDIUM
**Type:** Performance

**Test Steps:**
1. Search for common keyword (should return 100+ results)
2. Measure time to results

**Expected Results:**
- [ ] Results shown in < 2 seconds
- [ ] Pagination loads quickly
- [ ] Database query optimized (check query time in logs)

**Status:** [ ] Pass [ ] Fail

---

### TC-PERF-003: Large File Upload

**Priority:** MEDIUM
**Type:** Performance

**Test Steps:**
1. Upload 45MB PDF file
2. Observe upload progress

**Expected Results:**
- [ ] Upload completes successfully
- [ ] Progress bar updates smoothly
- [ ] No timeout errors
- [ ] File saved completely (verify file size)

**Status:** [ ] Pass [ ] Fail

---

### TC-PERF-004: Concurrent Users

**Priority:** LOW
**Type:** Performance

**Test Steps:**
1. Simulate 10+ users accessing site simultaneously
2. Monitor server resources (CPU, RAM)

**Expected Results:**
- [ ] Site remains responsive
- [ ] No crashes or errors
- [ ] Response time < 5 seconds under load

**Tool:** Apache Bench or similar
```bash
ab -n 100 -c 10 http://localhost:3000/
```

**Status:** [ ] Pass [ ] Fail

---

### TC-PERF-005: Database Query Performance

**Priority:** MEDIUM
**Type:** Performance

**Test Steps:**
1. Enable query logging in Prisma
2. Perform search, browse operations
3. Check for N+1 query problems

**Expected Results:**
- [ ] No N+1 queries
- [ ] Proper use of `include` / `select`
- [ ] Indexed fields used in WHERE clauses
- [ ] Query time < 100ms for most queries

**Status:** [ ] Pass [ ] Fail

---

## Compatibility Testing

### TC-COMPAT-001: Chrome Desktop

**Priority:** HIGH
**Type:** Compatibility

**Test Steps:**
1. Open site in Chrome (latest version)
2. Test all major features

**Expected Results:**
- [ ] All features work
- [ ] No console errors
- [ ] Layout correct
- [ ] Forms submit properly

**Status:** [ ] Pass [ ] Fail

---

### TC-COMPAT-002: Firefox Desktop

**Priority:** MEDIUM
**Type:** Compatibility

**Test Steps:**
1. Test in Firefox

**Expected Results:**
- [ ] Same as Chrome
- [ ] CSS renders correctly
- [ ] JavaScript works

**Status:** [ ] Pass [ ] Fail

---

### TC-COMPAT-003: Safari Desktop (macOS)

**Priority:** MEDIUM
**Type:** Compatibility

**Test Steps:**
1. Test in Safari

**Expected Results:**
- [ ] All features work
- [ ] Flexbox/Grid layouts correct
- [ ] Date pickers work (may look different)

**Status:** [ ] Pass [ ] Fail

---

### TC-COMPAT-004: Mobile - Chrome (Android)

**Priority:** HIGH
**Type:** Mobile

**Test Steps:**
1. Open site on Android phone (or Chrome DevTools device mode)
2. Test navigation, search, view thesis

**Expected Results:**
- [ ] Responsive design works
- [ ] Touch targets large enough (min 44px)
- [ ] No horizontal scroll
- [ ] Forms usable on mobile
- [ ] Hamburger menu works

**Status:** [ ] Pass [ ] Fail

---

### TC-COMPAT-005: Mobile - Safari (iOS)

**Priority:** MEDIUM
**Type:** Mobile

**Test Steps:**
1. Test on iPhone/iPad

**Expected Results:**
- [ ] Same as Android
- [ ] iOS-specific bugs handled
- [ ] No position:fixed issues

**Status:** [ ] Pass [ ] Fail

---

### TC-COMPAT-006: Tablet - Portrait & Landscape

**Priority:** LOW
**Type:** Responsive

**Test Steps:**
1. Test on tablet (or DevTools tablet mode)
2. Rotate between portrait and landscape

**Expected Results:**
- [ ] Layout adapts correctly
- [ ] No broken layouts
- [ ] Content readable in both orientations

**Status:** [ ] Pass [ ] Fail

---

### TC-COMPAT-007: Screen Reader Compatibility

**Priority:** MEDIUM
**Type:** Accessibility

**Test Steps:**
1. Use NVDA (Windows) or VoiceOver (Mac)
2. Navigate site with screen reader

**Expected Results:**
- [ ] Semantic HTML used
- [ ] ARIA labels present where needed
- [ ] Images have alt text
- [ ] Forms properly labeled
- [ ] Keyboard navigation works

**Status:** [ ] Pass [ ] Fail

---

## Regression Testing

### TC-REGR-001: After Code Update - Smoke Test

**Priority:** CRITICAL
**Type:** Regression

**Quick smoke test after any deployment:**

**Test Steps:**
1. [ ] Homepage loads
2. [ ] Search works
3. [ ] Login works
4. [ ] Add thesis works
5. [ ] View thesis detail works
6. [ ] Download PDF works
7. [ ] Statistics page loads
8. [ ] Admin dashboard loads

**Expected Results:**
- All core features functional

**Status:** [ ] Pass [ ] Fail

---

### TC-REGR-002: Database Migration

**Priority:** CRITICAL
**Type:** Regression

**Test Steps:**
1. After running Prisma migration
2. Check existing data integrity
3. Test CRUD operations

**Expected Results:**
- [ ] Existing records intact
- [ ] New fields added correctly
- [ ] No data loss
- [ ] All queries work

**Status:** [ ] Pass [ ] Fail

---

### TC-REGR-003: UI Changes

**Priority:** MEDIUM
**Type:** Regression

**Test Steps:**
1. After UI/CSS updates
2. Test on all browsers
3. Check responsive design

**Expected Results:**
- [ ] No broken layouts
- [ ] Existing functionality unaffected
- [ ] Visual regression minimal

**Status:** [ ] Pass [ ] Fail

---

## Bug Reporting

### Bug Report Template

When you find a bug, use this template:

```markdown
**Bug ID:** BUG-[DATE]-[NUMBER]

**Title:** [Short descriptive title]

**Severity:**
[ ] Critical (System crash, data loss)
[ ] High (Major feature broken)
[ ] Medium (Feature partially broken)
[ ] Low (Minor issue, cosmetic)

**Priority:**
[ ] P0 (Fix immediately)
[ ] P1 (Fix in current sprint)
[ ] P2 (Fix in next sprint)
[ ] P3 (Fix when possible)

**Environment:**
- OS: [Windows 10 / macOS / Linux]
- Browser: [Chrome 120 / Firefox 121 / etc.]
- Screen Resolution: [1920x1080]
- Device: [Desktop / Mobile / Tablet]

**Pre-conditions:**
[What needs to be set up before reproducing]

**Steps to Reproduce:**
1. [First step]
2. [Second step]
3. [etc.]

**Expected Result:**
[What should happen]

**Actual Result:**
[What actually happens]

**Screenshots:**
[Attach screenshots/videos if applicable]

**Console Errors:**
```
[Paste any console errors here]
```

**Additional Information:**
[Any other relevant details]

**Reproducibility:**
[ ] Always (100%)
[ ] Often (75%)
[ ] Sometimes (50%)
[ ] Rarely (25%)
```

### Example Bug Report

```markdown
**Bug ID:** BUG-20241118-001

**Title:** Thesis upload fails for files > 40MB despite 50MB limit

**Severity:** High

**Priority:** P1

**Environment:**
- OS: Windows 10
- Browser: Chrome 120.0.6099.129
- Screen Resolution: 1920x1080
- Device: Desktop

**Pre-conditions:**
- Logged in as admin
- Have PDF file sized 45MB ready

**Steps to Reproduce:**
1. Navigate to /admin/theses/add
2. Complete steps 1 and 2
3. In step 3, upload 45MB PDF file
4. Click "Next" button

**Expected Result:**
- Upload should succeed (file is < 50MB limit)
- Progress to step 4

**Actual Result:**
- Upload fails after ~30 seconds
- Error message: "Request timeout"
- Network tab shows "net::ERR_CONNECTION_RESET"

**Screenshots:**
[attached: error-screenshot.png]

**Console Errors:**
```
POST /admin/theses/add/step3 net::ERR_CONNECTION_RESET
```

**Additional Information:**
- Files < 30MB upload successfully
- Issue might be Nginx client_max_body_size configuration
- Need to check proxy_read_timeout as well

**Reproducibility:** Always (100%)
```

---

## Testing Checklist

### Pre-Release Testing Checklist

Use this checklist before any production deployment:

#### Functional Testing
- [ ] All CRUD operations work (Create, Read, Update, Delete)
- [ ] Authentication & authorization work
- [ ] File upload/download work
- [ ] Search & browse work
- [ ] Statistics display correctly
- [ ] Master data management works
- [ ] Settings update correctly
- [ ] Language switching works

#### Security Testing
- [ ] XSS prevention verified
- [ ] SQL injection prevention verified
- [ ] CSRF protection enabled
- [ ] Authorization checks in place
- [ ] File upload restricted to PDFs
- [ ] File size limits enforced
- [ ] No sensitive data in logs
- [ ] HTTPS enabled (production)

#### Performance Testing
- [ ] Page load times acceptable (< 3s)
- [ ] Search performs well (< 2s)
- [ ] Large file uploads work
- [ ] No memory leaks
- [ ] Database queries optimized

#### Compatibility Testing
- [ ] Works on Chrome (latest)
- [ ] Works on Firefox (latest)
- [ ] Works on Safari (if macOS available)
- [ ] Works on Edge (latest)
- [ ] Responsive on mobile (Chrome, Safari)
- [ ] No console errors in any browser

#### Data Integrity
- [ ] Database migrations successful
- [ ] Existing data intact
- [ ] Backup tested and restorable
- [ ] No orphaned records
- [ ] Foreign keys enforced

#### User Experience
- [ ] No broken links
- [ ] All forms validate correctly
- [ ] Error messages helpful
- [ ] Success messages shown
- [ ] Loading indicators present
- [ ] No layout issues

#### Production Readiness
- [ ] Environment variables set correctly
- [ ] Database connection stable
- [ ] File upload directory writable
- [ ] Logs rotate properly
- [ ] Error tracking enabled (if using Sentry, etc.)
- [ ] Monitoring set up (UptimeRobot, etc.)

---

## Test Execution Report

### Test Summary Template

```markdown
**Test Execution Report**

**Date:** [YYYY-MM-DD]
**Tester:** [Your Name]
**Build/Version:** [v1.0.0 / Commit: abc1234]
**Environment:** [Staging / Production / Local]

**Summary:**
- Total Test Cases: [X]
- Passed: [X]
- Failed: [X]
- Blocked: [X]
- Skipped: [X]

**Pass Rate:** [X%]

**Critical Bugs Found:** [X]
**High Bugs Found:** [X]
**Medium Bugs Found:** [X]
**Low Bugs Found:** [X]

**Test Cases Executed:**
| ID | Test Case | Status | Notes |
|----|-----------|--------|-------|
| TC-AUTH-001 | Admin Login Valid | ✅ Pass | |
| TC-AUTH-002 | Admin Login Invalid | ✅ Pass | |
| TC-THESIS-001 | Upload Thesis Happy Path | ❌ Fail | BUG-001 |
| ... | ... | ... | ... |

**Bugs Found:**
| Bug ID | Severity | Status | Title |
|--------|----------|--------|-------|
| BUG-001 | High | Open | Upload fails > 40MB |
| ... | ... | ... | ... |

**Recommendations:**
1. [Fix critical bugs before release]
2. [Consider postponing non-critical bugs]
3. [etc.]

**Sign-off:**
- QA Lead: ________________
- Project Manager: ________________
```

---

## Continuous Testing

### Daily Testing Routine

**For Development Environment:**
- [ ] Run smoke tests after each deployment
- [ ] Check critical user paths work
- [ ] Monitor error logs

**For Staging Environment:**
- [ ] Full regression test weekly
- [ ] Performance test before production deploy
- [ ] Security scan monthly

**For Production Environment:**
- [ ] Smoke test immediately after deployment
- [ ] Monitor uptime and performance
- [ ] Check error rates in monitoring dashboard

---

## Appendix: Test Data

### Sample Thesis Data for Testing

**Thesis 1:**
- Title (ID): "Implementasi Machine Learning untuk Prediksi Cuaca"
- Title (EN): "Machine Learning Implementation for Weather Prediction"
- Author: "Budi Santoso"
- Year: 2024
- Program: "Master of Computer Science"
- Abstract (ID): "Penelitian ini membahas implementasi algoritma machine learning untuk memprediksi kondisi cuaca dengan akurasi tinggi menggunakan data historis dari BMKG."
- Abstract (EN): "This research discusses the implementation of machine learning algorithms to predict weather conditions with high accuracy using historical data from BMKG."
- Keywords: "machine learning, weather prediction, BMKG, neural network, deep learning"
- Research Method: "Experimental"
- Access Level: "PUBLIC"

**Thesis 2:**
- Title (ID): "Sistem Informasi Manajemen Perpustakaan Berbasis Web"
- Title (EN): "Web-Based Library Management Information System"
- Author: "Siti Nurhaliza"
- Year: 2023
- Program: "Bachelor of Information Systems"
- Abstract: [100+ chars]
- Keywords: "library, management system, web application, PHP, MySQL"
- Research Method: "Design Science"
- Access Level: "PUBLIC"

**Thesis 3 (Embargoed):**
- Similar data but with:
- Access Level: "EMBARGOED"
- Embargo Date: 30 days from now

**Thesis 4 (Restricted):**
- Access Level: "RESTRICTED"

---

## Support

**Questions about testing?**
Email: gusnaldikrist@gmail.com

**Report bugs:**
Create issue on GitHub repository

---

**Last Updated:** November 2025
**Version:** 1.0
**Total Test Cases:** 80+
