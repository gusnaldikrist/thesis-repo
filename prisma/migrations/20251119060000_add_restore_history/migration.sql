-- CreateEnum
CREATE TYPE "RestoreStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'ROLLED_BACK');

-- CreateTable
CREATE TABLE "restore_history" (
  "id" TEXT NOT NULL,
  "backupId" TEXT NOT NULL,
  "status" "RestoreStatus" NOT NULL DEFAULT 'PENDING',
  "restoreOptions" TEXT,
  "createRestorePoint" BOOLEAN NOT NULL DEFAULT true,
  "dbRestored" BOOLEAN NOT NULL DEFAULT false,
  "filesRestored" BOOLEAN NOT NULL DEFAULT false,
  "dbRestorePointPath" TEXT,
  "filesBackupPath" TEXT,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  "errorMessage" TEXT,
  "rolledBack" BOOLEAN NOT NULL DEFAULT false,
  "rolledBackAt" TIMESTAMP(3),
  "rolledBackById" TEXT,
  "triggeredById" TEXT,

  CONSTRAINT "restore_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "restore_history_status_idx" ON "restore_history"("status");

-- CreateIndex
CREATE INDEX "restore_history_backupId_idx" ON "restore_history"("backupId");

-- CreateIndex
CREATE INDEX "restore_history_startedAt_idx" ON "restore_history"("startedAt");

-- CreateIndex
CREATE INDEX "restore_history_triggeredById_idx" ON "restore_history"("triggeredById");

-- AddForeignKey
ALTER TABLE "restore_history"
  ADD CONSTRAINT "restore_history_backupId_fkey"
  FOREIGN KEY ("backupId") REFERENCES "backup_history"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restore_history"
  ADD CONSTRAINT "restore_history_triggeredById_fkey"
  FOREIGN KEY ("triggeredById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restore_history"
  ADD CONSTRAINT "restore_history_rolledBackById_fkey"
  FOREIGN KEY ("rolledBackById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

