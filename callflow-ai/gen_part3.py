with open('prisma/migrations/20261211020000_add_hcm_core/migration.sql', 'a') as f:
    f.write('''
-- ============================================
-- STEP 6: JobApplication
-- ============================================
CREATE TABLE "JobApplication" (
  "id"               TEXT    NOT NULL DEFAULT gen_random_uuid(),
  "organizationId"   TEXT    NOT NULL,
  "jobPostingId"     TEXT    NOT NULL,
  "candidateName"    TEXT    NOT NULL,
  "candidateEmail"   TEXT    NOT NULL,
  "candidatePhone"   TEXT,
  "resumeUrl"        TEXT,
  "coverLetter"      TEXT,
  "experience"       DOUBLE PRECISION,
  "currentSalaryCents" INTEGER,
  "expectedSalaryCents" INTEGER,
  "status"           TEXT    NOT NULL DEFAULT 'applied',
  "source"           TEXT,
  "notes"            TEXT,
  "appliedAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "JobApplication_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "JobApplication_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE,
  CONSTRAINT "JobApplication_jobPostingId_fkey" FOREIGN KEY ("jobPostingId") REFERENCES "JobPosting"("id") ON DELETE CASCADE
);

CREATE INDEX "JobApplication_organizationId_idx" ON "JobApplication"("organizationId");
CREATE INDEX "JobApplication_organizationId_jobPostingId_idx" ON "JobApplication"("organizationId", "jobPostingId");
CREATE INDEX "JobApplication_organizationId_status_idx" ON "JobApplication"("organizationId", "status");
CREATE INDEX "JobApplication_jobPostingId_idx" ON "JobApplication"("jobPostingId");

-- ============================================
-- STEP 7: Interview
-- ============================================
CREATE TABLE "Interview" (
  "id"             TEXT    NOT NULL DEFAULT gen_random_uuid(),
  "organizationId" TEXT    NOT NULL,
  "applicationId"  TEXT    NOT NULL,
  "interviewerId"  TEXT    NOT NULL,
  "interviewType"  TEXT    NOT NULL,
  "status"         TEXT    NOT NULL DEFAULT 'scheduled',
  "scheduledAt"    TIMESTAMP(3) NOT NULL,
  "durationMin"    INTEGER,
  "feedback"       TEXT,
  "rating"         INTEGER,
  "recommendation" TEXT,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "Interview_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Interview_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE,
  CONSTRAINT "Interview_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "JobApplication"("id") ON DELETE CASCADE,
  CONSTRAINT "Interview_interviewerId_fkey" FOREIGN KEY ("interviewerId") REFERENCES "User"("id") ON DELETE SET NULL
);

CREATE INDEX "Interview_organizationId_idx" ON "Interview"("organizationId");
CREATE INDEX "Interview_applicationId_idx" ON "Interview"("applicationId");
CREATE INDEX "Interview_interviewerId_idx" ON "Interview"("interviewerId");

-- ============================================
-- STEP 8: AttendancePolicy
-- ============================================
CREATE TABLE "AttendancePolicy" (
  "id"             TEXT    NOT NULL DEFAULT gen_random_uuid(),
  "organizationId" TEXT    NOT NULL,
  "name"           TEXT    NOT NULL,
  "workHoursPerDay" REAL    NOT NULL DEFAULT 8,
  "workDaysPerWeek" INTEGER NOT NULL DEFAULT 5,
  "lateThresholdMin" INTEGER NOT NULL DEFAULT 15,
  "earlyDepartureThresholdMin" INTEGER NOT NULL DEFAULT 15,
  "overtimeMinHours" REAL    NOT NULL DEFAULT 0,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "AttendancePolicy_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AttendancePolicy_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE
);

CREATE INDEX "AttendancePolicy_organizationId_idx" ON "AttendancePolicy"("organizationId");

-- ============================================
-- STEP 9: Attendance
-- ============================================
CREATE TABLE "Attendance" (
  "id"                    TEXT    NOT NULL DEFAULT gen_random_uuid(),
  "organizationId"        TEXT    NOT NULL,
  "employeeId"            TEXT    NOT NULL,
  "date"                  TIMESTAMP(3) NOT NULL,
  "checkIn"               TIMESTAMP(3),
  "checkOut"              TIMESTAMP(3),
  "breakMin"              INTEGER NOT NULL DEFAULT 0,
  "workHoursCents"        INTEGER,
  "overtimeHoursCents"    INTEGER,
  "lateMin"               INTEGER,
  "earlyDepartureMin"     INTEGER,
  "status"                TEXT    NOT NULL DEFAULT 'present',
  "correctionRequested"   BOOLEAN NOT NULL DEFAULT false,
  "correctionReason"      TEXT,
  "correctionApprovedBy"  TEXT,
  "correctionApprovedAt"  TIMESTAMP(3),
  "createdAt"             TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"             TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "Attendance_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Attendance_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE,
  CONSTRAINT "Attendance_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE
);

CREATE INDEX "Attendance_organizationId_idx" ON "Attendance"("organizationId");
CREATE INDEX "Attendance_organizationId_employeeId_idx" ON "Attendance"("organizationId", "employeeId");
CREATE INDEX "Attendance_organizationId_date_idx" ON "Attendance"("organizationId", "date");
CREATE UNIQUE INDEX "Attendance_organizationId_employeeId_date_key" ON "Attendance"("organizationId", "employeeId", "date");)
print('Part 3 done')
"
print('Part 3 done')
