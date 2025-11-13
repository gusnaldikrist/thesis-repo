-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'STUDENT');

-- CreateEnum
CREATE TYPE "ThesisStatus" AS ENUM ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ThesisFileType" AS ENUM ('COVER', 'CHAPTER_1', 'CHAPTER_2', 'CHAPTER_3', 'CHAPTER_4', 'CHAPTER_5', 'BIBLIOGRAPHY', 'APPENDIX', 'OTHER');

-- CreateEnum
CREATE TYPE "FileAccessLevel" AS ENUM ('PUBLIC', 'EMBARGOED', 'RESTRICTED');

-- CreateEnum
CREATE TYPE "StatisticEventType" AS ENUM ('VIEW', 'DOWNLOAD', 'METADATA_EXPORT');

-- CreateTable
CREATE TABLE "faculties" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "faculties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "departments" (
    "id" TEXT NOT NULL,
    "facultyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT,
    "code" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lecturers" (
    "id" TEXT NOT NULL,
    "nidn" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "departmentId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lecturers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastLogin" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "theses" (
    "id" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "submitterId" TEXT NOT NULL,
    "status" "ThesisStatus" NOT NULL DEFAULT 'DRAFT',
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    "reviewerNotes" TEXT,
    "title" TEXT NOT NULL,
    "titleEn" TEXT,
    "authorName" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "graduationYear" INTEGER,
    "defenseDate" TIMESTAMP(3),
    "abstractId" TEXT,
    "abstractEn" TEXT,
    "keywords" TEXT,
    "keywordsEn" TEXT,
    "advisor1Id" TEXT,
    "advisor2Id" TEXT,
    "examiner1Id" TEXT,
    "examiner2Id" TEXT,
    "examiner3Id" TEXT,
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "downloadCount" INTEGER NOT NULL DEFAULT 0,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "theses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "thesis_files" (
    "id" TEXT NOT NULL,
    "thesisId" TEXT NOT NULL,
    "fileType" "ThesisFileType" NOT NULL,
    "filename" TEXT NOT NULL,
    "originalFilename" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "mimeType" TEXT NOT NULL,
    "checksum" TEXT,
    "accessLevel" "FileAccessLevel" NOT NULL DEFAULT 'PUBLIC',
    "embargoUntil" TIMESTAMP(3),
    "embargoReason" TEXT,
    "downloadCount" INTEGER NOT NULL DEFAULT 0,
    "sequenceOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "thesis_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "statistics_logs" (
    "id" TEXT NOT NULL,
    "thesisId" TEXT NOT NULL,
    "fileId" TEXT,
    "eventType" "StatisticEventType" NOT NULL,
    "ipHash" TEXT,
    "userAgent" TEXT,
    "referer" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "statistics_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_settings" (
    "id" TEXT NOT NULL,
    "settingKey" TEXT NOT NULL,
    "settingValue" TEXT NOT NULL,
    "settingType" TEXT NOT NULL,
    "description" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "faculties_code_key" ON "faculties"("code");

-- CreateIndex
CREATE INDEX "departments_facultyId_idx" ON "departments"("facultyId");

-- CreateIndex
CREATE UNIQUE INDEX "departments_facultyId_code_key" ON "departments"("facultyId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "lecturers_nidn_key" ON "lecturers"("nidn");

-- CreateIndex
CREATE UNIQUE INDEX "lecturers_email_key" ON "lecturers"("email");

-- CreateIndex
CREATE INDEX "lecturers_departmentId_idx" ON "lecturers"("departmentId");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE INDEX "users_role_idx" ON "users"("role");

-- CreateIndex
CREATE INDEX "theses_departmentId_idx" ON "theses"("departmentId");

-- CreateIndex
CREATE INDEX "theses_submitterId_idx" ON "theses"("submitterId");

-- CreateIndex
CREATE INDEX "theses_reviewedById_idx" ON "theses"("reviewedById");

-- CreateIndex
CREATE INDEX "theses_advisor1Id_idx" ON "theses"("advisor1Id");

-- CreateIndex
CREATE INDEX "theses_advisor2Id_idx" ON "theses"("advisor2Id");

-- CreateIndex
CREATE INDEX "theses_examiner1Id_idx" ON "theses"("examiner1Id");

-- CreateIndex
CREATE INDEX "theses_examiner2Id_idx" ON "theses"("examiner2Id");

-- CreateIndex
CREATE INDEX "theses_examiner3Id_idx" ON "theses"("examiner3Id");

-- CreateIndex
CREATE INDEX "theses_status_idx" ON "theses"("status");

-- CreateIndex
CREATE INDEX "theses_graduationYear_idx" ON "theses"("graduationYear");

-- CreateIndex
CREATE INDEX "theses_publishedAt_idx" ON "theses"("publishedAt");

-- CreateIndex
CREATE INDEX "thesis_files_thesisId_idx" ON "thesis_files"("thesisId");

-- CreateIndex
CREATE INDEX "thesis_files_fileType_idx" ON "thesis_files"("fileType");

-- CreateIndex
CREATE INDEX "thesis_files_accessLevel_idx" ON "thesis_files"("accessLevel");

-- CreateIndex
CREATE INDEX "statistics_logs_thesisId_idx" ON "statistics_logs"("thesisId");

-- CreateIndex
CREATE INDEX "statistics_logs_fileId_idx" ON "statistics_logs"("fileId");

-- CreateIndex
CREATE INDEX "statistics_logs_createdAt_idx" ON "statistics_logs"("createdAt");

-- CreateIndex
CREATE INDEX "statistics_logs_eventType_idx" ON "statistics_logs"("eventType");

-- CreateIndex
CREATE UNIQUE INDEX "system_settings_settingKey_key" ON "system_settings"("settingKey");

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_facultyId_fkey" FOREIGN KEY ("facultyId") REFERENCES "faculties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lecturers" ADD CONSTRAINT "lecturers_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_submitterId_fkey" FOREIGN KEY ("submitterId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_advisor1Id_fkey" FOREIGN KEY ("advisor1Id") REFERENCES "lecturers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_advisor2Id_fkey" FOREIGN KEY ("advisor2Id") REFERENCES "lecturers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_examiner1Id_fkey" FOREIGN KEY ("examiner1Id") REFERENCES "lecturers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_examiner2Id_fkey" FOREIGN KEY ("examiner2Id") REFERENCES "lecturers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_examiner3Id_fkey" FOREIGN KEY ("examiner3Id") REFERENCES "lecturers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thesis_files" ADD CONSTRAINT "thesis_files_thesisId_fkey" FOREIGN KEY ("thesisId") REFERENCES "theses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statistics_logs" ADD CONSTRAINT "statistics_logs_thesisId_fkey" FOREIGN KEY ("thesisId") REFERENCES "theses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statistics_logs" ADD CONSTRAINT "statistics_logs_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "thesis_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;
