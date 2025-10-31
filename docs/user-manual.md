# User Manual

This guide explains how students and administrators use the Thesis Repository System. Screenshots referenced below correspond to the seeded interface; replace them with institution-specific captures when preparing production documentation.

## Student Workflows

### Signing In
1. Navigate to the repository URL (e.g. `https://repository.example.edu`).
2. Click **Login** and enter the credentials provided by the library/administrator.
3. After a successful login you are redirected to the **Student Dashboard**.

> **Tip:** Forgotten passwords must be reset by an administrator (see [Admin Password Reset](#resetting-student-passwords)).

### Submitting a Thesis
The submission wizard consists of five steps with autosave every two minutes and manual **Save Draft** buttons.

1. **Step 1 – Basic Information**
   - Complete title(s), student ID (NIM), select the correct department, graduation year, and optionally defense date.
   - Click **Next**. Validation highlights missing/invalid fields.
2. **Step 2 – Abstract & Keywords**
   - Provide abstracts in Indonesian and English (500–2000 characters each).
   - Enter keywords separated by commas; they appear as tags.
3. **Step 3 – Advisors & Examiners**
   - Choose your main advisor (required) and optional co-advisors/examiners from the dropdowns.
   - Duplicate selections are blocked.
4. **Step 4 – File Uploads**
   - Use the drag-and-drop zones (Dropzone.js) to upload the required PDF files (cover, chapters, bibliography). Appendices and additional materials are optional.
   - Each upload shows progress, checksum verification, and the ability to remove/replace the file.
5. **Step 5 – Review & Submit**
   - Review the compiled data. Each section has an **Edit** link to jump back.
   - Click **Save Draft** to exit without submitting, or **Submit for Review** to send it to the admin queue. Submission locks editing until the admin requests changes or rejects the thesis.

### Checking Submission Status
- The Student Dashboard displays the latest thesis with a colour-coded status badge:
  - **Draft** – editable, continue via **Continue Editing**.
  - **Pending** – awaiting review. No actions required.
  - **Approved** – published; includes a public link.
  - **Rejected** – see reviewer notes; contact the library for next steps.
- A timeline beneath the card summarises submission, review, and publication milestones.

### Frequently Asked Questions
| Question | Answer |
| --- | --- |
| Can I edit my thesis after submitting? | Only if an admin requests changes. Otherwise it is locked once pending. |
| I uploaded the wrong PDF—what now? | Return to **Step 4**, remove the file, and upload the correct one before final submission. |
| How do I change my password? | Contact an administrator; self-service reset is not yet available. |
| Where can I download my submitted files? | Use the Student Dashboard card or the public thesis page after approval. |

## Administrator Workflows

### Creating Student Accounts
1. Go to **Admin → User Management → Students**.
2. Click **Create Student**.
3. Enter a username, optionally choose manual password input or let the system generate one.
4. Submit the form. A modal displays the credentials—copy and share them securely (they are shown once).

### Managing Faculties, Departments, and Lecturers
- **Faculties:** Navigate to **Admin → Master Data → Faculties** to create, edit, or delete entries. Deletion is blocked when departments exist.
- **Departments:** Under **Admin → Master Data → Departments**, manage department records grouped by faculty. Departments containing theses cannot be deleted.
- **Lecturers:** **Admin → Master Data → Lecturers** supports CRUD operations with RIS-format validation for names.

### Reviewing Thesis Submissions
1. Open **Admin → Thesis Management → Review Queue** to see pending theses sorted oldest-first.
2. Click **Review** on a thesis to view metadata, abstracts, and files side-by-side.
3. Use the bottom action bar to **Approve & Publish**, **Request Changes**, or **Reject**. Notes are mandatory for the latter two actions.
4. Approval publishes the thesis immediately, logging the reviewer and timestamp.

### Setting File Embargoes
- On the review detail page, each file features access-level controls (Public, Embargoed until date, Restricted).
- Adjust settings and click **Save**. Use **Apply embargo to all files** for bulk changes.
- Monitor active embargoes via **Admin → Thesis Management → Embargo Monitor** and trigger manual release as needed.

### Viewing Statistics
- Navigate to **Admin → Statistics** for dashboards covering overall usage, faculty/year breakdowns, and recent activity logs.
- Export CSV/JSON reports using the **Export** buttons with optional date range filters.

### Resetting Student Passwords
1. Visit **Admin → User Management → Students**.
2. Locate the student and click **Reset Password**.
3. Confirm the action; a new password is generated and displayed in a modal. Communicate it to the student securely.

### Exporting Reports
- From the statistics dashboard, use the **Export** dropdown.
- Choose CSV for spreadsheet tools or JSON for integrations.
- Date range and event-type filters tailor the report contents.

## Support & Escalation
- **Application errors**: Review server logs (`logs/error.log`) and the browser console. Most errors also surface as flash messages.
- **Database issues**: Confirm migrations are up-to-date (`npx prisma migrate deploy`) and database credentials are correct.
- **Performance concerns**: Inspect Redis/Prisma metrics, clear caches with `npm run cache:clear` (if configured), and review `docs/maintenance.md` for tuning tips.
