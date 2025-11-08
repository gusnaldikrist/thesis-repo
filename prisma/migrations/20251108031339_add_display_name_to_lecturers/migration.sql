/*
  Warnings:

  - Added the required column `displayName` to the `lecturers` table without a default value. This is not possible if the table is not empty.

*/

-- Step 1: Add displayName column as nullable first
ALTER TABLE "lecturers" ADD COLUMN "displayName" TEXT;

-- Step 2: Populate displayName by reversing the name format from "Last, First" to "First Last"
UPDATE "lecturers"
SET "displayName" = CASE
  -- If name contains comma, reverse it from "Last, First" to "First Last"
  WHEN "name" LIKE '%,%' THEN
    TRIM(SUBSTRING("name" FROM POSITION(',' IN "name") + 1)) || ' ' || TRIM(SUBSTRING("name" FROM 1 FOR POSITION(',' IN "name") - 1))
  -- If no comma, keep as is
  ELSE
    "name"
END;

-- Step 3: Make displayName NOT NULL after data is populated
ALTER TABLE "lecturers" ALTER COLUMN "displayName" SET NOT NULL;
