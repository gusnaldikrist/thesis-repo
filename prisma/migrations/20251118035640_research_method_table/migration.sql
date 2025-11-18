-- DropForeignKey
ALTER TABLE "theses" DROP CONSTRAINT "theses_researchMethodCode_fkey";

-- DropIndex
DROP INDEX "idx_theses_dept_status";

-- DropIndex
DROP INDEX "idx_theses_published_at_desc";

-- DropIndex
DROP INDEX "idx_theses_submitted_at_desc";

-- DropIndex
DROP INDEX "idx_theses_updated_at_desc";

-- DropIndex
DROP INDEX "idx_theses_view_count_desc";

-- DropIndex
DROP INDEX "idx_theses_year_status";

-- DropIndex
DROP INDEX "idx_thesis_files_sequence";

-- AlterTable
ALTER TABLE "research_methods" ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "updatedAt" DROP DEFAULT,
ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMP(3);

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_researchMethodCode_fkey" FOREIGN KEY ("researchMethodCode") REFERENCES "research_methods"("code") ON DELETE SET NULL ON UPDATE CASCADE;
