# Claude AI Assistant Instructions

## Project Context

You are working on a **digital thesis repository system** for an academic institution (Universitas Garut). This system is specifically designed for **admin-only thesis publication**, not student submission.

### Critical Understanding

**This is NOT a thesis submission system.** Key points:

- ✅ Admins upload already-reviewed theses
- ✅ Review happens offline by civitas akademika
- ✅ System is for publication and public access
- ❌ No student self-submission
- ❌ No online review/approval workflow
- ❌ No REJECTED status needed

### System Philosophy

The academic review process happens **outside this system** through traditional channels. By the time a thesis reaches this system, it has already been:
- Defended by the student
- Reviewed by advisors and examiners
- Approved by the academic committee

The admin's job is simply to **publish** approved theses to make them publicly accessible.

## Status Workflow

```
Admin creates thesis → DRAFT
    ↓
Admin uploads files
    ↓
Admin clicks "Publish" → APPROVED
    ↓
Thesis visible to public
```

**Only two statuses exist:**
- `DRAFT`: Being prepared (files not yet complete)
- `APPROVED`: Published and publicly accessible

## Local Development Environment

### Docker PostgreSQL Setup

The development database runs in Docker:

```bash
# Container info
Container: thesis-postgres
Image: postgres:15
Port: 5432
Database: thesis_repo_dev
User: postgres
Password: postgres123
```

**Connection String:**
```
DATABASE_URL="postgresql://postgres:postgres123@localhost:5432/thesis_repo_dev?schema=public"
```

### Starting Development

```bash
# 1. Ensure Docker PostgreSQL is running
docker ps | grep thesis-postgres

# 2. If not running, start it
docker start thesis-postgres

# 3. Install dependencies (first time)
npm install

# 4. Run migrations
npx prisma migrate deploy

# 5. Generate Prisma client
npx prisma generate

# 6. Seed database (optional, creates 110 test theses)
npm run seed:dummy

# 7. Start dev server
npm run dev
```

### Access Points

- **Admin Panel**: http://localhost:3000/admin/theses
- **Public View**: http://localhost:3000/
- **Login**:
  - Super Admin: `superadmin` / `password`
  - Admin: `admin` / `password`

## Code Guidelines

### When Adding Features

Ask yourself:
1. Does this fit an admin-only upload workflow?
2. Am I adding unnecessary approval/review complexity?
3. Is this feature publication-focused?

### Avoid Creating

- ❌ Student submission forms
- ❌ Review/approval workflows
- ❌ Status beyond DRAFT/APPROVED
- ❌ Multi-step approval processes
- ❌ Rejection/feedback systems

### Focus On

- ✅ Efficient admin data entry
- ✅ Bulk operations for admins
- ✅ File management
- ✅ Public search and discovery
- ✅ Statistics and analytics
- ✅ Export functionality

## Database Schema Key Points

### ThesisStatus Enum
```prisma
enum ThesisStatus {
  DRAFT      // Being prepared
  APPROVED   // Published
}
```

### User Roles
```prisma
enum UserRole {
  SUPER_ADMIN  // Full system access
  ADMIN        // Thesis management
}
```

**Note**: There is NO STUDENT role. This was removed as students do not use the system.

## Common Patterns

### Creating a Thesis (Admin)
```javascript
const thesis = await prisma.thesis.create({
  data: {
    title: '...',
    authorName: '...',  // Student name (not user)
    studentId: '...',
    departmentId: '...',
    submitterId: adminUserId,  // Admin who uploaded
    status: 'DRAFT',
    // ... other fields
  }
});
```

### Publishing a Thesis
```javascript
await prisma.thesis.update({
  where: { id: thesisId },
  data: {
    status: 'APPROVED',
    publishedAt: new Date(),
    reviewedById: adminUserId,
    reviewedAt: new Date()
  }
});
```

### Public Query (Only APPROVED)
```javascript
const theses = await prisma.thesis.findMany({
  where: {
    status: 'APPROVED'  // Always filter for public
  }
});
```

## Testing Workflow

### Manual Testing Steps

1. **Create Thesis**
   - Go to `/admin/theses/create`
   - Fill form with thesis details
   - Submit → Creates DRAFT thesis

2. **Upload Files**
   - Click "Manage Files" on thesis
   - Upload PDF chapters
   - Set access levels (PUBLIC/EMBARGOED)

3. **Publish**
   - Click "Publish" button
   - Status changes DRAFT → APPROVED
   - Thesis appears on public view

4. **Verify Public Access**
   - Visit homepage
   - Search for thesis
   - Verify it appears in results

### Database Testing

```bash
# Check status distribution
npx prisma studio

# Or via SQL
docker exec -it thesis-postgres psql -U postgres -d thesis_repo_dev -c "SELECT status, COUNT(*) FROM theses GROUP BY status;"
```

## Migration Guidelines

When you need to change the database schema:

1. **Edit** `prisma/schema.prisma`
2. **Create migration**:
   ```bash
   npx prisma migrate dev --name descriptive_migration_name
   ```
3. **Review** generated SQL in `prisma/migrations/`
4. **Test** migration on clean database
5. **Regenerate** client: `npx prisma generate`
6. **Commit** both schema and migration files

## Recent Changes

### Removed REJECTED Status (2025-11-14)

- **Why**: Admin-only system doesn't need rejection workflow
- **Changes**:
  - Removed from `ThesisStatus` enum
  - Updated controller arrays
  - Cleaned view templates
  - Removed status change modal
- **Migration**: `20251114082700_remove_rejected_status`

### View Template Simplification

- Status badges are now read-only
- No manual status changes via UI
- Only "Publish" button changes status
- Simplified from PENDING/APPROVED/REJECTED to DRAFT/APPROVED

## Useful Commands

```bash
# Database
npm run seed:dummy          # Seed 110 test theses
npx prisma studio          # Database GUI
npx prisma migrate status  # Check migrations

# Development
npm run dev               # Start dev server
npm run format            # Format code with Prettier

# Testing
npm run test:database     # Database performance
npm run analyze:performance  # Performance analysis
```

## Architecture Notes

### File Structure
```
src/
├── controllers/      # Request handlers
│   ├── adminThesisController.js  # Admin thesis CRUD
│   ├── publicController.js       # Public pages
│   └── searchController.js       # Search functionality
├── routes/          # Route definitions
├── services/        # Business logic
├── middleware/      # Auth, validation, etc.
└── utils/          # Helpers

views/
├── admin/          # Admin panel templates
└── public/         # Public site templates

prisma/
├── schema.prisma   # Database schema
└── migrations/     # Database migrations
```

### Key Files to Know

- `src/controllers/adminThesisController.js` - Thesis management
- `views/admin/theses/index.ejs` - Admin thesis list
- `prisma/schema.prisma` - Database schema
- `src/routes/admin.js` - Admin routes
- `.env` - Environment configuration

## Remember

When making changes, always consider:
1. Is this change aligned with admin-only workflow?
2. Will this confuse admins by adding unnecessary complexity?
3. Does this maintain the simple DRAFT → APPROVED flow?
4. Is the feature focused on publication, not submission/review?

**The simpler, the better.** This system should make admin's job of publishing theses as straightforward as possible.
