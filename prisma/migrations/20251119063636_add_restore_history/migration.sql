-- DropForeignKey
ALTER TABLE "restore_history" DROP CONSTRAINT "restore_history_backupId_fkey";

-- AddForeignKey
ALTER TABLE "restore_history" ADD CONSTRAINT "restore_history_backupId_fkey" FOREIGN KEY ("backupId") REFERENCES "backup_history"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
