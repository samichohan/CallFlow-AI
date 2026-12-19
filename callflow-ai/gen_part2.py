with open('prisma/migrations/20261211020000_add_hcm_core/migration.sql', 'a') as f:
    f.write('''
-- ============================================
-- STEP 4: Employee
-- ============================================
CREATE TABLE "Employee" (
  "id"                    TEXT    NOT NULL DEFAULT gen_random_uuid(),
  "organizationId"        TEXT   NOT NULL,
  "userId"                TEXT,
  "employeeId"            TEXT   NOT NULL,
  "firstName"             TEXT   NOT NULL,
  "lastName"              TEXT   NOT NULL,
  "middleName"            TEXT,
  "preferredName"         TEXT,
  "email"                 TEXT,
  "personalEmail"         TEXT,
  "phone"                 TEXT,
  "personalPhone"         TEXT,
  "dateOfBirth"           TIMESTAMP(3),
  "gender"                TEXT,
  "maritalStatus"         TEXT,
  "nationality"           TEXT,
  "address"               JSON,
  "emergencyContactName"   TEXT,
  "emergencyContactPhone"  TEXT,
  "emergencyContactRelation" TEXT,
  "departmentId"          TEXT,
  "designationId"         TEXT,
  "branchId"              TEXT,
  "managerId"             TEXT,
  "employmentType"        TEXT   NOT NULL DEFAULT 'full_time',
  "employmentStatus"      TEXT   NOT NULL DEFAULT 'active',
  "hireDate"              TIMESTAMP(3) NOT NULL,
  "terminationDate"       TIMESTAMP(3),
  "terminationReason"     TEXT,
  "salaryCurrency"        TEXT   NOT NULL DEFAULT 'USD',
  "salaryAmountCents"     INTEGER,
  "payGrade"              TEXT,
  "workLocation"          TEXT,
  "workEmail"             TEXT,
  "workPhone"             TEXT,
  "skills"                TEXT[]  DEFAULT ARRAY[]::TEXT[],
  "certifications"        JSON,
  "education"             JSON,
  "profileImageUrl"       TEXT,
  "isActive"              BOOLEAN NOT NULL DEFAULT true,
  "createdAt"             TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"             TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "Employee_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Employee_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE,
  CONSTRAINT "Employee_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL,
  CONSTRAINT "Employee_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL,
  CONSTRAINT "Employee_designationId_fkey" FOREIGN KEY ("designationId") REFERENCES "Designation"("id") ON DELETE SET NULL,
  CONSTRAINT "Employee_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL,
  CONSTRAINT "Employee_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "Employee"("id") ON DELETE SET NULL
);

CREATE INDEX "Employee_organizationId_idx" ON "Employee"("organizationId");
CREATE INDEX "Employee_organizationId_employeeId_idx" ON "Employee"("organizationId", "employeeId");
CREATE INDEX "Employee_organizationId_departmentId_idx" ON "Employee"("organizationId", "departmentId");
CREATE INDEX "Employee_organizationId_designationId_idx" ON "Employee"("organizationId", "designationId");
CREATE INDEX "Employee_organizationId_branchId_idx" ON "Employee"("organizationId", "branchId");
CREATE INDEX "Employee_organizationId_managerId_idx" ON "Employee"("organizationId", "managerId");
CREATE INDEX "Employee_organizationId_employmentStatus_idx" ON "Employee"("organizationId", "employmentStatus");
CREATE INDEX "Employee_userId_idx" ON "Employee"("userId");
CREATE UNIQUE INDEX "Employee_organizationId_employeeId_key" ON "Employee"("organizationId", "employeeId");

-- ============================================
-- STEP 5: JobPosting
-- ============================================
CREATE TABLE "JobPosting" (
  "id"               TEXT    NOT NULL DEFAULT gen_random_uuid(),
  "organizationId"   TEXT    NOT NULL,
  "title"            TEXT    NOT NULL,
  "description"      TEXT    NOT NULL,
  "requirements"     TEXT,
  "responsibilities" TEXT,
  "departmentId"     TEXT,
  "designationId"    TEXT,
  "branchId"         TEXT,
  "employmentType"   TEXT    NOT NULL,
  "experienceLevel"  TEXT,
  "minSalaryCents"   INTEGER,
  "maxSalaryCents"   INTEGER,
  "salaryCurrency"   TEXT    NOT NULL DEFAULT 'USD',
  "location"         TEXT,
  "isRemote"         BOOLEAN NOT NULL DEFAULT false,
  "status"           TEXT    NOT NULL DEFAULT 'draft',
  "openings"         INTEGER NOT NULL DEFAULT 1,
  "applicationDeadline" TIMESTAMP(3),
  "publishedAt"      TIMESTAMP(3),
  "createdById"      TEXT    NOT NULL,
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "JobPosting_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "JobPosting_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE,
  CONSTRAINT "JobPosting_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL,
  CONSTRAINT "JobPosting_designationId_fkey" FOREIGN KEY ("designationId") REFERENCES "Designation"("id") ON DELETE SET NULL,
  CONSTRAINT "JobPosting_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL,
  CONSTRAINT "JobPosting_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL
);

CREATE INDEX "JobPosting_organizationId_idx" ON "JobPosting"("organizationId");
CREATE INDEX "JobPosting_organizationId_status_idx" ON "JobPosting"("organizationId", "status");
CREATE INDEX "JobPosting_organizationId_departmentId_idx" ON "JobPosting"("organizationId", "departmentId");
CREATE INDEX "JobPosting_createdById_idx" ON "JobPosting"("createdById");
''')
print('Part 2 done')
