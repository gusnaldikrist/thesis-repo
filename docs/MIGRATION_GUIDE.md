# Database Migration Guide: Simplify Thesis Workflow

## Overview
This migration removes the `PENDING` status from the thesis workflow and simplifies the review process. The new workflow is:

**Before:** `DRAFT` → `PENDING` → `APPROVED` / `REJECTED`
**After:** `DRAFT` → `APPROVED` / `REJECTED`

## Changes Made

### 1. Schema Changes
- **Removed**: `PENDING` status from `ThesisStatus` enum
- **Kept**: `DRAFT`, `APPROVED`, `REJECTED` statuses

### 2. Code Changes
- Removed review controller and all review routes
- Removed "Review Queue" from admin sidebar
- Updated admin context middleware to no longer count pending reviews
- Updated admin dashboard to only show approved theses in recent submissions
- Updated thesis status constants in controllers

### 3. Workflow Changes
- Admin creates thesis → Status: `DRAFT`
- Admin uploads files
- Admin clicks "Publish" → Status: `APPROVED` (immediately published)
- No intermediate review step required

## Running the Migration

### Step 1: Backup Your Database
```bash
# Create a backup before running migration
pg_dump -U your_username -d thesis_repo_dev > backup_before_migration.sql
```

### Step 2: Check Current PENDING Theses
Before migrating, check if you have any theses with PENDING status:

```sql
SELECT id, title, status FROM theses WHERE status = 'PENDING';
```

If you have PENDING theses, decide what to do with them:
- Option A: Approve them all → Set status to 'APPROVED'
- Option B: Keep as draft → Set status to 'DRAFT'
- Option C: Reject them → Set status to 'REJECTED'

### Step 3: Update Existing PENDING Theses (if any)
```sql
-- Option A: Approve all pending theses
UPDATE theses SET status = 'APPROVED', published_at = NOW() WHERE status = 'PENDING';

-- OR Option B: Return to draft
UPDATE theses SET status = 'DRAFT' WHERE status = 'PENDING';

-- OR Option C: Reject
UPDATE theses SET status = 'REJECTED' WHERE status = 'PENDING';
```

### Step 4: Run Prisma Migration
```bash
# Generate and apply the migration
npx prisma migrate dev --name remove-pending-status-simplify-workflow

# If the above fails, run:
npx prisma db push
```

### Step 5: Generate Prisma Client
```bash
npx prisma generate
```

### Step 6: Restart Application
```bash
# Stop the current server (Ctrl+C)
# Then start it again
npm run dev
```

## Verification

After migration, verify:

1. **Admin sidebar** - "Review Queue" link should be removed
2. **All Theses page** - Should only show DRAFT, APPROVED, REJECTED statuses
3. **Create thesis** - New theses should have DRAFT status
4. **Publish thesis** - Should change directly to APPROVED

## Rollback (if needed)

If you need to rollback:

```bash
# Restore from backup
psql -U your_username -d thesis_repo_dev < backup_before_migration.sql

# Checkout previous commit
git checkout HEAD~1
npm install
npx prisma generate
```

## Benefits of This Change

✅ **Simplified workflow** - No intermediate review step
✅ **Faster publishing** - Direct DRAFT → APPROVED transition
✅ **Less confusion** - Clear status progression
✅ **Removed unused features** - Review queue was never populated
✅ **Better for small teams** - Admin has full control over publishing

## Support

If you encounter issues during migration:
1. Check the backup was created successfully
2. Verify no PENDING theses exist before schema migration
3. Review error messages carefully
4. Rollback if necessary using the backup

---

**Migration Created**: November 10, 2024
**Status**: Ready to apply
**Breaking Change**: Yes (removes PENDING status)
