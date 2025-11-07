# Database Seed Files

This directory contains seed files to populate the database with sample data for development and testing.

## Available Seed Files

### 1. `seed.js` (Original/Minimal)
- **Purpose:** Minimal seed data for quick testing
- **Contents:**
  - 3 faculties (FT, FEB, FISIP)
  - 15 departments
  - 20 lecturers
  - 3 thesis samples
  - 7 users (2 admins, 5 students)

### 2. `seed-enhanced.js` (Comprehensive/Realistic)
- **Purpose:** Comprehensive realistic data representing a typical Indonesian university
- **Contents:**
  - **8 faculties** including:
    - Fakultas Teknik (Engineering)
    - Fakultas Ekonomi dan Bisnis (Economics & Business)
    - Fakultas Ilmu Sosial dan Politik (Social & Political Sciences)
    - Fakultas Kedokteran (Medicine)
    - Fakultas Hukum (Law)
    - Fakultas Keguruan dan Ilmu Pendidikan (Education)
    - Fakultas Pertanian (Agriculture)
    - Fakultas Ilmu Budaya (Cultural Sciences)
  - **32 departments** across all faculties
  - **60 lecturers** with realistic Indonesian names
  - **60 theses** with:
    - Varied graduation years (2020-2024)
    - Different research methods (Qualitative, Quantitative, Mixed)
    - Realistic Indonesian academic titles and abstracts
    - Varied view and download counts
    - Mix of statuses: 55 approved, 3 pending, 2 draft
  - **22 users** (1 super admin, 1 admin, 20 student accounts)

## Usage

### Using Original Seed (Minimal)
```bash
npm run seed
```

### Using Enhanced Seed (Comprehensive)
```bash
# Modify package.json to use seed-enhanced.js
node prisma/seed-enhanced.js

# Or directly with Prisma
npx prisma db seed -- --file=seed-enhanced.js
```

### Quick Switch Method
Create a temporary script or modify `package.json`:

```json
{
  "prisma": {
    "seed": "node prisma/seed-enhanced.js"
  }
}
```

Then run:
```bash
npm run seed
```

## Login Credentials

After running either seed file:

- **Super Admin:**
  - Username: `superadmin`
  - Password: `admin123`

- **Admin:**
  - Username: `admin`
  - Password: `admin123`

- **Student/User Accounts:**
  - Usernames: `user1`, `user2`, ..., `user20` (enhanced seed only has up to user20)
  - Password: `student123`

## Data Structure Details

### Enhanced Seed Statistics
- **Total Theses:** 60
  - Approved: 55 (with full files and statistics)
  - Pending: 3 (awaiting review)
  - Draft: 2 (in progress)
- **Graduation Years:** 2020-2024 (distributed evenly)
- **Research Methods:** Mix of Qualitative, Quantitative, and Mixed Methods
- **View Counts:** Random between 50-350 views per thesis
- **Download Counts:** 30-70% of view counts

### File Structure
Each approved thesis includes:
- Cover page (COVER)
- Chapter 1-5 (CHAPTER_1 through CHAPTER_5)
- Bibliography (BIBLIOGRAPHY)

All files are marked as PUBLIC access level.

## Customization

To create your own seed data:

1. Copy `seed-enhanced.js` to a new file (e.g., `seed-custom.js`)
2. Modify the following sections:
   - `facultiesData` - Add/modify faculties
   - `departmentTemplates` - Add/modify departments
   - `lecturerNames` - Add/modify lecturer names
   - `thesisTitles` - Add/modify thesis templates
   - `studentNames` - Add/modify student names
3. Adjust the number of theses in the main loop (currently 60)
4. Run your custom seed file

## Resetting the Database

To completely reset and reseed:

```bash
# Reset database (WARNING: Deletes all data!)
npx prisma migrate reset

# The seed will run automatically after reset
# Or manually run:
npm run seed
```

## Notes

- All passwords are hashed using bcrypt (salt rounds: 10)
- NIDN (National Lecturer ID Numbers) are randomly generated
- Student IDs follow format: `{year}{5-digit-number}`
- Email addresses follow format: `{slugified-name}@university.edu`
- All dates are in UTC timezone
- Thesis defense dates are 14 days before publication
- Submission dates are 30 days before publication
- Review dates are 7 days before publication

## Development Tips

- Use the **minimal seed** (`seed.js`) for:
  - Quick tests
  - CI/CD pipelines
  - Simple feature development

- Use the **enhanced seed** (`seed-enhanced.js`) for:
  - Demo presentations
  - UI/UX testing with realistic data volume
  - Search and filter testing
  - Performance testing
  - Pagination testing

## Troubleshooting

### Seed fails with "unique constraint" error
- Ensure database is completely clean before seeding
- Run `npx prisma migrate reset` to start fresh

### Seed runs but no data appears
- Check database connection in `.env` file
- Verify Prisma Client is generated: `npx prisma generate`

### Different data each time
- The enhanced seed uses random functions for:
  - Dates within ranges
  - View/download counts
  - Department/lecturer assignments
- This creates realistic variation in the data
