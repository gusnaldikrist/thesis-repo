-- Create research_methods master table
CREATE TABLE "research_methods" (
  "code" text PRIMARY KEY,
  "name" text NOT NULL,
  "nameEn" text,
  "isDefault" boolean NOT NULL DEFAULT false,
  "isActive" boolean NOT NULL DEFAULT true,
  "sortOrder" integer NOT NULL DEFAULT 0,
  "createdAt" timestamp with time zone NOT NULL DEFAULT now(),
  "updatedAt" timestamp with time zone NOT NULL DEFAULT now()
);

-- Seed default and legacy methods
INSERT INTO "research_methods" ("code","name","nameEn","isDefault","sortOrder") VALUES
  ('QUALITATIVE',       'Kualitatif',       'Qualitative',        true, 10),
  ('QUANTITATIVE',      'Kuantitatif',      'Quantitative',       true, 20),
  ('MIX_METHOD',        'Mix-Method',       'Mixed Method',       true, 30),
  ('SECONDARY_RESEARCH','Riset Sekunder',   'Secondary Research', false, 40),
  ('OTHER',             'Lainnya',          'Other',              false, 50)
ON CONFLICT ("code") DO NOTHING;

-- Add new nullable code column on theses
ALTER TABLE "theses" ADD COLUMN "researchMethodCode" text;

-- Copy enum-based data to new column when present
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'theses'
      AND column_name = 'researchMethod'
  ) THEN
    UPDATE "theses"
    SET "researchMethodCode" = "researchMethod"::text
    WHERE "researchMethod" IS NOT NULL;
  END IF;
END $$;

-- Drop old index if it exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'theses_researchMethod_idx'
  ) THEN
    DROP INDEX "theses_researchMethod_idx";
  END IF;
END $$;

-- Drop old column and enum type if they still exist
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'theses'
      AND column_name = 'researchMethod'
  ) THEN
    ALTER TABLE "theses" DROP COLUMN "researchMethod";
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_type
    WHERE typname = 'ResearchMethod'
  ) THEN
    DROP TYPE "ResearchMethod";
  END IF;
END $$;

-- Add FK and index for new column
ALTER TABLE "theses"
ADD CONSTRAINT "theses_researchMethodCode_fkey"
FOREIGN KEY ("researchMethodCode") REFERENCES "research_methods"("code");

CREATE INDEX "theses_researchMethodCode_idx" ON "theses"("researchMethodCode");

