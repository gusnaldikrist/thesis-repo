-- CreateEnum
CREATE TYPE "BackupType" AS ENUM ('FULL', 'DATABASE_ONLY', 'FILES_ONLY');

-- CreateEnum
CREATE TYPE "BackupStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'DELETED');

-- CreateEnum
CREATE TYPE "BackupTriggerType" AS ENUM ('MANUAL', 'SCHEDULED', 'API');

-- CreateTable
CREATE TABLE "backup_history" (
    "id" TEXT NOT NULL,
    "backupType" "BackupType" NOT NULL,
    "status" "BackupStatus" NOT NULL DEFAULT 'PENDING',
    "fileName" TEXT NOT NULL,
    "filePath" TEXT,
    "fileSize" BIGINT,
    "checksum" TEXT,
    "isEncrypted" BOOLEAN NOT NULL DEFAULT false,
    "databaseDumpPath" TEXT,
    "fileArchivePath" TEXT,
    "metadataPath" TEXT,
    "triggeredById" TEXT,
    "triggerType" "BackupTriggerType" NOT NULL DEFAULT 'MANUAL',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "errorMessage" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "backup_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "backup_history_status_idx" ON "backup_history"("status");

-- CreateIndex
CREATE INDEX "backup_history_backupType_idx" ON "backup_history"("backupType");

-- CreateIndex
CREATE INDEX "backup_history_createdAt_idx" ON "backup_history"("createdAt");

-- CreateIndex
CREATE INDEX "backup_history_triggeredById_idx" ON "backup_history"("triggeredById");

-- AddForeignKey
ALTER TABLE "backup_history" ADD CONSTRAINT "backup_history_triggeredById_fkey" FOREIGN KEY ("triggeredById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
