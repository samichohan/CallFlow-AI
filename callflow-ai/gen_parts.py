import os

parts = []

# Part 1: Department, Branch, Designation (no dependencies on Employee)
parts.append(('prisma/migrations/20261211020000_add_hcm_core/migration.sql', '''-- Add HCM (Human Capital Management) models
-- All tables include organizationId for tenant isolation
-- All monetary fields use Int (cents) to avoid floating-point errors
-- Optional SetNull relations use nullable scalar fields

-- ============================================
-- STEP 1: Department (no dependencies)
-- ============================================
CREATE TABLE IF NOT EXISTS "Department" (
  "id"            TEXT    NOT NULL DEFAULT gen_random_uuid(),
  "organizationId" TEXT   NOT NULL,
  "name"          TEXT    NOT NULL,
  "description"   TEXT,
  "headId"        TEXT,
  "parentId"      TEXT,
  "isActive"      BOOLEAN NOT NULL DEFAULT true,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "Department_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Department_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE,
  CONSTRAINT "Department_headId_fkey" FOREIGN KEY ("headId") REFERENCES "Employee"("id") ON DELETE SET NULL,
  CONSTRAINT "Department_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Department"("id") ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS "Department_organizationId_idx" ON "Department"("organizationId");
CREATE INDEX IF NOT EXISTS "Department_organizationId_name_idx" ON "Department"("organizationId", "name");
CREATE INDEX IF NOT EXISTS "Department_headId_idx" ON "Department"("headId");
CREATE INDEX IF NOT EXISTS "Department_parentId_idx" ON "Department"("parentId");

-- ============================================
-- STEP 2: Branch (no dependencies)
-- ============================================
CREATE TABLE IF NOT EXISTS "Branch" (
  "id"            TEXT    NOT NULL DEFAULT gen_random_uuid(),
  "organizationId" TEXT   NOT NULL,
  "name"          TEXT    NOT NULL,
  "address"       TEXT,
  "city"          TEXT,
  "state"         TEXT,
  "country"       TEXT,
  "postalCode"    TEXT,
  "phone"         TEXT,
  "timezone"      TEXT    NOT NULL DEFAULT 'UTC',
  "isActive"      BOOLEAN NOT NULL DEFAULT true,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "Branch_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Branch_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "Branch_organizationId_idx" ON "Branch"("organizationId");
CREATE INDEX IF NOT EXISTS "Branch_organizationId_name_idx" ON "Branch"("organizationId", "name");''')

print("Part 1 done")''')

print("Part 1 done")
PYEOF
python gen_parts.py