# Database Schema — SUAKA

## Database

PostgreSQL 15+, diakses via **Prisma ORM 5.22**.
Schema didefinisikan di [`prisma/schema.prisma`](../prisma/schema.prisma).

---

## Tables

### `faculties`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | String (cuid) | No | cuid() | PK |
| name | String | No | — | Nama Indonesia |
| nameEn | String | Yes | — | Nama Inggris |
| code | String | No | — | Unique code |
| description | String | Yes | — | |
| isActive | Boolean | No | true | |
| createdAt | DateTime | No | now() | |
| updatedAt | DateTime | No | @updatedAt | |

---

### `departments`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | String (cuid) | No | cuid() | PK |
| facultyId | String | No | — | FK → faculties.id |
| name | String | No | — | Nama Indonesia |
| nameEn | String | Yes | — | Nama Inggris |
| code | String | No | — | Unique per faculty |
| isActive | Boolean | No | true | |
| createdAt | DateTime | No | now() | |
| updatedAt | DateTime | No | @updatedAt | |

Index: `[facultyId]`, unique constraint `[facultyId, code]`

---

### `lecturers`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | String (cuid) | No | cuid() | PK |
| nidn | String | Yes | — | Unique; nomor dosen nasional |
| name | String | No | — | Format "Last, First" (citation) |
| displayName | String | No | — | Format "First Last" (display) |
| email | String | Yes | — | Unique |
| departmentId | String | Yes | — | FK → departments.id |
| isActive | Boolean | No | true | |
| createdAt | DateTime | No | now() | |
| updatedAt | DateTime | No | @updatedAt | |

Relasi: seorang dosen bisa menjadi advisor1/advisor2, examiner1/examiner2/examiner3 untuk thesis.

---

### `users`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | String (cuid) | No | cuid() | PK |
| username | String | No | — | Unique |
| password | String | No | — | bcrypt hash |
| role | UserRole | No | — | SUPER_ADMIN \| ADMIN |
| name | String | No | — | Display name |
| email | String | Yes | — | |
| isActive | Boolean | No | true | |
| lastLogin | DateTime | Yes | — | |
| createdAt | DateTime | No | now() | |
| updatedAt | DateTime | No | @updatedAt | |

Index: `[role]`

**UserRole enum**: `SUPER_ADMIN`, `ADMIN`

---

### `theses`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | String (cuid) | No | cuid() | PK |
| departmentId | String | No | — | FK → departments.id |
| submitterId | String | No | — | FK → users.id |
| status | ThesisStatus | No | DRAFT | DRAFT \| APPROVED |
| researchMethodCode | String | Yes | — | FK → research_methods.code |
| submittedAt | DateTime | No | now() | |
| reviewedAt | DateTime | Yes | — | |
| reviewedById | String | Yes | — | FK → users.id (reviewer) |
| reviewerNotes | String | Yes | — | |
| title | String | No | — | |
| titleEn | String | Yes | — | |
| authorName | String | No | — | |
| studentId | String | No | — | NIM mahasiswa |
| graduationYear | Int | Yes | — | |
| defenseDate | DateTime | Yes | — | |
| abstractId | String | Yes | — | Abstrak Bahasa Indonesia |
| abstractEn | String | Yes | — | Abstrak Bahasa Inggris |
| keywords | String | Yes | — | |
| keywordsEn | String | Yes | — | |
| advisor1Id | String | Yes | — | FK → lecturers.id |
| advisor2Id | String | Yes | — | FK → lecturers.id |
| examiner1Id | String | Yes | — | FK → lecturers.id |
| examiner2Id | String | Yes | — | FK → lecturers.id |
| examiner3Id | String | Yes | — | FK → lecturers.id |
| viewCount | Int | No | 0 | |
| downloadCount | Int | No | 0 | |
| publishedAt | DateTime | Yes | — | NULL = belum dipublikasikan |
| createdAt | DateTime | No | now() | |
| updatedAt | DateTime | No | @updatedAt | |

Indexes: `[departmentId, submitterId, reviewedById, researchMethodCode, advisor1..3Id, examiner1..3Id, status, graduationYear, publishedAt]`

---

### `thesis_files`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | String (cuid) | No | cuid() | PK |
| thesisId | String | No | — | FK → theses.id |
| fileType | ThesisFileType | No | — | Lihat enum di bawah |
| label | String | No | "Document" | |
| filename | String | Yes | — | Nama file di disk |
| originalFilename | String | Yes | — | Nama asli saat upload |
| filePath | String | Yes | — | Path relatif ke public/uploads |
| fileSize | Int | Yes | — | Bytes |
| mimeType | String | Yes | — | |
| checksum | String | Yes | — | SHA hash untuk integritas |
| accessLevel | FileAccessLevel | No | PUBLIC | PUBLIC \| EMBARGOED \| RESTRICTED |
| embargoUntil | DateTime | Yes | — | Tanggal release embargo |
| embargoReason | String | Yes | — | |
| downloadCount | Int | No | 0 | |
| sequenceOrder | Int | No | 0 | Urutan tampil |
| externalUrl | String | Yes | — | Jika file hosted di luar |
| isExternal | Boolean | No | false | |
| createdAt | DateTime | No | now() | |
| updatedAt | DateTime | No | @updatedAt | |

**ThesisFileType enum**: `COVER`, `CHAPTER_1`, `CHAPTER_2`, `CHAPTER_3`, `CHAPTER_4`, `CHAPTER_5`, `BIBLIOGRAPHY`, `APPENDIX`, `OTHER`

**FileAccessLevel enum**: `PUBLIC`, `EMBARGOED`, `RESTRICTED`

---

### `statistics_logs`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | String (cuid) | No | cuid() | PK |
| thesisId | String | No | — | FK → theses.id |
| fileId | String | Yes | — | FK → thesis_files.id |
| eventType | StatisticEventType | No | — | VIEW \| DOWNLOAD \| METADATA_EXPORT |
| ipHash | String | Yes | — | Hashed IP (GDPR-compliant) |
| userAgent | String | Yes | — | |
| referer | String | Yes | — | |
| createdAt | DateTime | No | now() | |

Indexes: `[thesisId, fileId, createdAt, eventType]`

---

### `research_methods`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| code | String | No | — | PK (text code, bukan cuid) |
| name | String | No | — | Nama Indonesia |
| nameEn | String | Yes | — | Nama Inggris |
| isDefault | Boolean | No | false | |
| isActive | Boolean | No | true | |
| sortOrder | Int | No | 0 | |
| createdAt | DateTime | No | now() | |
| updatedAt | DateTime | No | @updatedAt | |

---

### `system_settings`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | String (cuid) | No | cuid() | PK |
| settingKey | String | No | — | Unique key |
| settingValue | String | No | — | |
| settingType | String | No | — | (string, boolean, dll) |
| description | String | Yes | — | |
| updatedAt | DateTime | No | now() | |

---

### `services`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | String (cuid) | No | cuid() | PK |
| title | String | No | — | |
| slug | String | No | — | Unique URL slug |
| content | String | No | — | Rich text HTML |
| externalLink | String | Yes | — | |
| displayOrder | Int | No | 0 | |
| isActive | Boolean | No | true | |
| createdAt | DateTime | No | now() | |
| updatedAt | DateTime | No | @updatedAt | |

---

### `faqs`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | String (cuid) | No | cuid() | PK |
| question | String | No | — | |
| answer | String | No | — | Rich text HTML |
| displayOrder | Int | No | 0 | |
| isActive | Boolean | No | true | |
| createdAt | DateTime | No | now() | |
| updatedAt | DateTime | No | @updatedAt | |

---

### `backup_history`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | String (cuid) | No | cuid() | PK |
| backupType | BackupType | No | — | FULL \| DATABASE_ONLY \| FILES_ONLY |
| status | BackupStatus | No | PENDING | PENDING \| IN_PROGRESS \| COMPLETED \| FAILED \| DELETED |
| fileName | String | No | — | |
| filePath | String | Yes | — | |
| fileSize | BigInt | Yes | — | |
| checksum | String | Yes | — | |
| isEncrypted | Boolean | No | false | |
| databaseDumpPath | String | Yes | — | |
| fileArchivePath | String | Yes | — | |
| metadataPath | String | Yes | — | |
| triggeredById | String | Yes | — | FK → users.id |
| triggerType | BackupTriggerType | No | MANUAL | MANUAL \| SCHEDULED \| API |
| startedAt | DateTime | No | now() | |
| completedAt | DateTime | Yes | — | |
| errorMessage | String | Yes | — | |
| notes | String | Yes | — | |
| createdAt | DateTime | No | now() | |

---

### `restore_history`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| id | String (cuid) | No | cuid() | PK |
| backupId | String | No | — | FK → backup_history.id |
| status | RestoreStatus | No | PENDING | PENDING \| IN_PROGRESS \| COMPLETED \| FAILED \| ROLLED_BACK |
| restoreOptions | String | Yes | — | JSON string options |
| createRestorePoint | Boolean | No | true | |
| dbRestored | Boolean | No | false | |
| filesRestored | Boolean | No | false | |
| dbRestorePointPath | String | Yes | — | |
| filesBackupPath | String | Yes | — | |
| startedAt | DateTime | No | now() | |
| completedAt | DateTime | Yes | — | |
| errorMessage | String | Yes | — | |
| rolledBack | Boolean | No | false | |
| rolledBackAt | DateTime | Yes | — | |
| rolledBackById | String | Yes | — | FK → users.id |
| triggeredById | String | Yes | — | FK → users.id |

---

## Relationships

```mermaid
erDiagram
    Faculty ||--o{ Department : "has many"
    Department ||--o{ Thesis : "has many"
    Department ||--o{ Lecturer : "has many"
    User ||--o{ Thesis : "submits (Submitter)"
    User ||--o{ Thesis : "reviews (Reviewer)"
    Lecturer ||--o{ Thesis : "advisor1"
    Lecturer ||--o{ Thesis : "advisor2"
    Lecturer ||--o{ Thesis : "examiner1/2/3"
    Thesis ||--o{ ThesisFile : "has many"
    Thesis ||--o{ StatisticsLog : "has many"
    ThesisFile ||--o{ StatisticsLog : "has many"
    ResearchMethod ||--o{ Thesis : "used by"
    User ||--o{ BackupHistory : "triggers"
    BackupHistory ||--o{ RestoreHistory : "has many"
    User ||--o{ RestoreHistory : "triggers / rollbacks"

    Faculty {
        string id PK
        string name
        string code UK
    }
    Department {
        string id PK
        string facultyId FK
        string name
        string code
    }
    Thesis {
        string id PK
        string departmentId FK
        string submitterId FK
        string status
        DateTime publishedAt
    }
    ThesisFile {
        string id PK
        string thesisId FK
        string fileType
        string accessLevel
        DateTime embargoUntil
    }
    StatisticsLog {
        string id PK
        string thesisId FK
        string fileId FK
        string eventType
    }
    User {
        string id PK
        string username UK
        string role
    }
    Lecturer {
        string id PK
        string nidn UK
        string departmentId FK
    }
    ResearchMethod {
        string code PK
        string name
    }
```

---

## Migrations

Status: **Ada migration files** di `prisma/migrations/`.
Prisma migration digunakan untuk schema evolution — jalankan `npx prisma migrate deploy` untuk production.

> Seed data tersedia di `prisma/seed.js` (lengkap) dan `prisma/seed-default.js` (minimal).
