-- CreateEnum
CREATE TYPE "ResearchMethod" AS ENUM ('QUALITATIVE', 'QUANTITATIVE', 'MIX_METHOD', 'OTHER');

-- AlterTable
ALTER TABLE "theses" ADD COLUMN     "researchMethod" "ResearchMethod";

-- CreateIndex
CREATE INDEX "theses_researchMethod_idx" ON "theses"("researchMethod");
