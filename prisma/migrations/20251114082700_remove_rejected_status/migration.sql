-- Remove REJECTED value from ThesisStatus enum
-- Since no data has REJECTED status, we can safely recreate the enum

-- Step 1: Drop the default constraint temporarily
ALTER TABLE "theses" ALTER COLUMN "status" DROP DEFAULT;

-- Step 2: Create new enum with only DRAFT and APPROVED
CREATE TYPE "ThesisStatus_new" AS ENUM ('DRAFT', 'APPROVED');

-- Step 3: Alter the theses table to use the new enum
ALTER TABLE "theses"
  ALTER COLUMN "status" TYPE "ThesisStatus_new"
  USING ("status"::text::"ThesisStatus_new");

-- Step 4: Drop the old enum
DROP TYPE "ThesisStatus";

-- Step 5: Rename the new enum to the original name
ALTER TYPE "ThesisStatus_new" RENAME TO "ThesisStatus";

-- Step 6: Restore the default constraint
ALTER TABLE "theses" ALTER COLUMN "status" SET DEFAULT 'DRAFT'::"ThesisStatus";
