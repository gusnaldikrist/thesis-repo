# Database Schema

The system uses PostgreSQL with Prisma as the ORM. All timestamps are stored in UTC and managed via Prisma `DateTime` fields. Below is a textual entity-relationship overview.

## Entity Relationship Diagram (ERD)

```
Faculty 1 ────< Department 1 ────< Thesis >──── 1 User (submitter)
                        │              │
                        │              └──── 1 User (reviewer)
                        │
                        └────< Lecturer (advisor/examiner roles)

Thesis 1 ────< ThesisFile 1 ────< StatisticsLog
Thesis 1 ────< StatisticsLog
SystemSetting (standalone key-value store)
```

## Tables & Columns

### faculties
| Column | Type | Description |
| --- | --- | --- |
| `id` | SERIAL PK | Unique faculty identifier. |
| `name` | TEXT | Faculty name (Indonesian). |
| `nameEn` | TEXT | Faculty name (English). |
| `code` | TEXT | Optional code/abbreviation (unique). |
| `description` | TEXT | Markdown/HTML friendly description. |
| `isActive` | BOOLEAN | Toggle for soft-disabling a faculty. |
| `createdAt`, `updatedAt` | TIMESTAMP | Audit timestamps. |

### departments
| Column | Type | Description |
| --- | --- | --- |
| `id` | SERIAL PK | Department identifier. |
| `facultyId` | FK → faculties.id | Parent faculty. Indexed. |
| `name`, `nameEn`, `code` | TEXT | Department metadata (code unique per faculty). |
| `isActive` | BOOLEAN | Soft toggle for availability. |
| `createdAt`, `updatedAt` | TIMESTAMP | Audit columns. |

### lecturers
| Column | Type | Description |
| --- | --- | --- |
| `id` | SERIAL PK | Lecturer identifier. |
| `nidn` | TEXT | National lecturer number (optional). |
| `name` | TEXT | Name in RIS format (`Last, First`). |
| `email` | TEXT | Contact email. |
| `departmentId` | FK → departments.id | Optional home department. |
| `isActive` | BOOLEAN | Soft toggle. |
| `createdAt`, `updatedAt` | TIMESTAMP | Audit columns. |

### users
| Column | Type | Description |
| --- | --- | --- |
| `id` | SERIAL PK | User identifier. |
| `username` | TEXT UNIQUE | Login credential. |
| `password` | TEXT | Hashed password (bcrypt). |
| `role` | ENUM(`ADMIN`, `STUDENT`) | Authorisation role. |
| `name`, `email` | TEXT | Display metadata. |
| `isActive` | BOOLEAN | Enables/disables account. |
| `lastLogin` | TIMESTAMP | Updated on successful login. |
| `createdAt`, `updatedAt` | TIMESTAMP | Audit columns. |

### theses
| Column | Type | Description |
| --- | --- | --- |
| `id` | SERIAL PK | Thesis identifier. |
| `departmentId` | FK → departments.id | Department owning the thesis. |
| `submitterId` | FK → users.id | Student owner. |
| `status` | ENUM(`DRAFT`, `PENDING`, `APPROVED`, `REJECTED`) | Workflow state. |
| `submittedAt`, `reviewedAt`, `publishedAt` | TIMESTAMP | Lifecycle markers. |
| `reviewedBy` | FK → users.id | Admin reviewer. |
| `reviewerNotes` | TEXT | Notes to student. |
| `title`, `titleEn` | TEXT | Thesis titles (ID/EN). |
| `authorName`, `studentId` | TEXT | Student metadata. |
| `graduationYear` | INT | Year of completion. |
| `defenseDate` | DATE | Defense date (optional). |
| `abstractId`, `abstractEn` | TEXT | Abstracts (ID/EN). |
| `keywords`, `keywordsEn` | TEXT | Comma-separated keywords. |
| `advisor1Id`, `advisor2Id`, `examiner1Id`, `examiner2Id`, `examiner3Id` | FK → lecturers.id | Committee members. |
| `viewCount`, `downloadCount` | BIGINT | Aggregated statistics. |
| `createdAt`, `updatedAt` | TIMESTAMP | Audit columns. |

### thesis_files
| Column | Type | Description |
| --- | --- | --- |
| `id` | SERIAL PK | File identifier. |
| `thesisId` | FK → theses.id | Owning thesis. |
| `fileType` | ENUM | Cover, Chapter_1…Other. |
| `filename`, `originalFilename` | TEXT | Stored filename and original upload name. |
| `filePath` | TEXT | Relative disk path. |
| `fileSize` | BIGINT | Size in bytes. |
| `mimeType` | TEXT | Should be `application/pdf`. |
| `checksum` | TEXT | MD5 hash. |
| `accessLevel` | ENUM(`PUBLIC`, `EMBARGOED`, `RESTRICTED`) | Access control. |
| `embargoUntil` | DATE | Release date for embargoed files. |
| `embargoReason` | TEXT | Optional explanation. |
| `downloadCount` | BIGINT | Per-file download counter. |
| `sequenceOrder` | INT | Display ordering. |
| `createdAt`, `updatedAt` | TIMESTAMP | Audit columns. |

### statistics_logs
| Column | Type | Description |
| --- | --- | --- |
| `id` | SERIAL PK | Log entry identifier. |
| `thesisId` | FK → theses.id | Target thesis. |
| `fileId` | FK → thesis_files.id | Optional target file. |
| `eventType` | ENUM(`VIEW`, `DOWNLOAD`, `METADATA_EXPORT`) | Event category. |
| `ipHash` | TEXT | SHA-256 hash of visitor IP + salt. |
| `userAgent`, `referer` | TEXT | Request metadata. |
| `createdAt` | TIMESTAMP | Event timestamp. Indexed. |

### system_settings
| Column | Type | Description |
| --- | --- | --- |
| `id` | SERIAL PK | Setting identifier. |
| `settingKey` | TEXT UNIQUE | Key name. |
| `settingValue` | TEXT | Value. |
| `settingType` | TEXT | Type hint (string/number/json). |
| `description` | TEXT | Human-readable note. |
| `updatedAt` | TIMESTAMP | Last update. |

## Sample Queries

```sql
-- Count approved theses by faculty
SELECT f.name AS faculty, COUNT(t.id) AS total
FROM faculties f
JOIN departments d ON d."facultyId" = f.id
JOIN theses t ON t."departmentId" = d.id AND t.status = 'APPROVED'
GROUP BY f.name
ORDER BY total DESC;

-- Top 10 most downloaded theses
SELECT title, "downloadCount"
FROM theses
WHERE status = 'APPROVED'
ORDER BY "downloadCount" DESC
LIMIT 10;

-- Pending theses with committee summary
SELECT t.id,
       t.title,
       s.username AS student,
       a1.name AS advisor,
       t."submittedAt"
FROM theses t
JOIN users s ON s.id = t."submitterId"
LEFT JOIN lecturers a1 ON a1.id = t."advisor1Id"
WHERE t.status = 'PENDING'
ORDER BY t."submittedAt" ASC;
```

For full schema details refer to [`prisma/schema.prisma`](../prisma/schema.prisma) and the generated Prisma Client types.
