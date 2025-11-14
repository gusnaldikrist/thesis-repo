# Agent Instructions

## System Overview

This is a **digital thesis publication system** designed for academic institutions. The system is **admin-only** for thesis uploads, as all academic review and approval happens **offline** by the relevant academic staff before data entry.

### Key Characteristics

- **No student submission workflow** - Students do not upload theses themselves
- **No online review process** - Academic review happens offline/behind the scenes
- **Admin role only** - Admin uploads already-reviewed theses to the system
- **Publication-focused** - System is for digital publication and access, not workflow management

### Admin Workflow

1. Civitas akademika reviews thesis offline (traditional academic process)
2. After approval, admin uploads thesis data and files to the system
3. Admin can create thesis in DRAFT status
4. Admin uploads thesis files (PDF chapters, etc.)
5. Admin publishes thesis → Status changes to APPROVED
6. Thesis becomes publicly accessible

### Status Workflow

```
DRAFT → APPROVED
```

- **DRAFT**: Thesis data entered but not yet published (files being uploaded)
- **APPROVED**: Thesis published and visible to public

**Important**: There is no REJECTED status or review workflow in this system. If a thesis should not be published, admin simply does not upload it or can delete it.

## Local Development Setup

### Database: PostgreSQL via Docker

The development database runs in a Docker container:

```bash
# Check running containers
docker ps

# Expected output:
CONTAINER ID   IMAGE         COMMAND                  CREATED       STATUS          PORTS                    NAMES
fd30fdd5b04d   postgres:15   "docker-entrypoint.s…"   2 weeks ago   Up 41 minutes   0.0.0.0:5432->5432/tcp   thesis-postgres
```

**Database Configuration:**
- Image: `postgres:15`
- Container Name: `thesis-postgres`
- Port: `5432` (mapped to host)
- Connection: `postgresql://postgres:postgres123@localhost:5432/thesis_repo_dev`

### Environment Setup

```bash
# Install dependencies
npm install

# Run Prisma migrations
npx prisma migrate deploy

# Generate Prisma client
npx prisma generate

# Seed database (optional, for testing)
npm run seed:dummy

# Start development server
npm run dev
```

### Database Management

```bash
# Access PostgreSQL container
docker exec -it thesis-postgres psql -U postgres -d thesis_repo_dev

# View migrations
npx prisma migrate status

# Reset database (CAUTION)
npx prisma migrate reset
```

## Important Context for AI Agents

When working on this codebase, remember:

1. **No student role** - System was previously designed with student submission in mind, but this has been removed. Some legacy code references may still exist.

2. **Admin-centric design** - All features should assume admin users with full control. No approval workflows needed.

3. **Status simplicity** - Only DRAFT and APPROVED. Do not add REJECTED or PENDING statuses.

4. **Review happens offline** - Do not implement online review features, comment systems, or approval workflows.

5. **Publication focus** - Features should focus on:
   - Efficient thesis data entry by admin
   - File upload and management
   - Public discovery and access
   - Statistics and reporting
   - Search and filtering

## Tech Stack

- **Backend**: Node.js, Express
- **Database**: PostgreSQL 15
- **ORM**: Prisma
- **Views**: EJS templates
- **Frontend**: TailwindCSS, Alpine.js
- **Container**: Docker (for PostgreSQL)

## Common Tasks

### Adding a new feature
1. Consider if it fits admin-only workflow
2. Update Prisma schema if database changes needed
3. Create migration
4. Update controllers and routes
5. Update views/templates
6. Test with admin user

### Database schema changes
1. Edit `prisma/schema.prisma`
2. Create migration: `npx prisma migrate dev --name descriptive_name`
3. Regenerate client: `npx prisma generate`
4. Update TypeScript types if needed

### Testing
1. Ensure Docker PostgreSQL is running
2. Use seed data: `npm run seed:dummy`
3. Test as admin user (superadmin/password or admin/password)
4. Check admin panel: `http://localhost:3000/admin/theses`
5. Check public view: `http://localhost:3000/`

## Deployment Notes

- Database migrations run automatically on deployment
- Environment variables must be configured
- PostgreSQL production database should be provisioned separately
- Docker is only for local development
