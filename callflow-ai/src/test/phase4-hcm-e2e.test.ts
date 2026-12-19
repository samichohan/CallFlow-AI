// src/test/phase4-hcm-e2e.test.ts
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PrismaClient } from "@prisma/client";
import {
  normalizeAttendanceDate,
  calculateAttendanceHoursCents,
  calculateSalaryTotals,
} from "@/lib/hcm";
import { generatePayslipPdfBytes, parseResumeSignals } from "@/lib/hcm-docs";

const prisma = new PrismaClient();
const P4_ORG = "org_phase4_hcm_e2e";
const P4_OTHER_ORG = "org_phase4_hcm_other";

async function cleanupOrg(orgId: string) {
  await prisma.hRNotification.deleteMany({ where: { organizationId: orgId } });
  await prisma.employeeDocument.deleteMany({ where: { organizationId: orgId } });
  await prisma.performanceReview.deleteMany({ where: { organizationId: orgId } });
  await prisma.employeeGoal.deleteMany({ where: { organizationId: orgId } });
  await prisma.payslip.deleteMany({ where: { organizationId: orgId } });
  await prisma.payrollRecord.deleteMany({ where: { organizationId: orgId } });
  await prisma.payrollPeriod.deleteMany({ where: { organizationId: orgId } });
  await prisma.interview.deleteMany({ where: { organizationId: orgId } });
  await prisma.jobApplication.deleteMany({ where: { organizationId: orgId } });
  await prisma.jobPosting.deleteMany({ where: { organizationId: orgId } });
  await prisma.leaveRequest.deleteMany({ where: { organizationId: orgId } });
  await prisma.leaveBalance.deleteMany({ where: { organizationId: orgId } });
  await prisma.leaveType.deleteMany({ where: { organizationId: orgId } });
  await prisma.holiday.deleteMany({ where: { organizationId: orgId } });
  await prisma.attendance.deleteMany({ where: { organizationId: orgId } });
  await prisma.attendancePolicy.deleteMany({ where: { organizationId: orgId } });
  await prisma.employee.deleteMany({ where: { organizationId: orgId } });
  await prisma.salaryStructure.deleteMany({ where: { organizationId: orgId } });
  await prisma.designation.deleteMany({ where: { organizationId: orgId } });
  await prisma.department.deleteMany({ where: { organizationId: orgId } });
  await prisma.branch.deleteMany({ where: { organizationId: orgId } });
  await prisma.organization.deleteMany({ where: { id: orgId } });
}

describe("Phase 4: Complete HCM End-to-End Integration Journey", () => {
  beforeAll(async () => {
    await cleanupOrg(P4_ORG);
    await cleanupOrg(P4_OTHER_ORG);
    await prisma.organization.create({
      data: { id: P4_ORG, name: "HCM E2E Org", slug: "org-phase4-hcm-e2e", status: "active" },
    });
    await prisma.organization.create({
      data: { id: P4_OTHER_ORG, name: "HCM Other Org", slug: "org-phase4-hcm-other", status: "active" },
    });
  });

  afterAll(async () => {
    await cleanupOrg(P4_ORG);
    await cleanupOrg(P4_OTHER_ORG);
    await prisma.$disconnect();
  });

  it("executes full HCM lifecycle: Org -> Employee -> Attendance -> Leave -> Payroll -> Payslip PDF -> ATS -> Performance -> Docs", async () => {
    // 1. Department, Designation, Branch, SalaryStructure
    const dept = await prisma.department.create({ data: { organizationId: P4_ORG, name: "Engineering" } });
    const desig = await prisma.designation.create({
      data: { organizationId: P4_ORG, name: "Senior Developer", level: 4, departmentId: dept.id },
    });
    const branch = await prisma.branch.create({
      data: { organizationId: P4_ORG, name: "HQ", city: "Austin", country: "USA", timezone: "America/Chicago" },
    });

    const salCalc = calculateSalaryTotals({
      basicSalaryCents: 400000,
      housingAllowanceCents: 100000,
      taxRate: 10,
      otherDeductionsCents: 10000,
    });
    const struct = await prisma.salaryStructure.create({
      data: {
        organizationId: P4_ORG,
        name: "Senior Eng Band",
        basicSalaryCents: salCalc.basicSalaryCents,
        housingAllowanceCents: 100000,
        totalGrossCents: salCalc.totalGrossCents,
        taxRate: 10,
        otherDeductionsCents: salCalc.otherDeductionsCents,
        netSalaryCents: salCalc.netSalaryCents,
        currency: "USD",
      },
    });

    // 2. Employee
    const emp = await prisma.employee.create({
      data: {
        organizationId: P4_ORG,
        employeeId: "EMP-E2E-1",
        firstName: "Bilal",
        lastName: "Raza",
        email: "bilal@hcme2e.com",
        departmentId: dept.id,
        designationId: desig.id,
        branchId: branch.id,
        salaryStructureId: struct.id,
        hireDate: new Date("2026-01-01T00:00:00.000Z"),
      },
    });

    // 3. Attendance Policy & Attendance
    await prisma.attendancePolicy.create({
      data: { organizationId: P4_ORG, name: "Standard 8h", workHoursPerDay: 8, lateThresholdMin: 15 },
    });
    const attDate = normalizeAttendanceDate("2026-12-10");
    const hours = calculateAttendanceHoursCents(
      new Date("2026-12-10T09:00:00.000Z"),
      new Date("2026-12-10T18:00:00.000Z"),
      60,
      8
    );
    const att = await prisma.attendance.create({
      data: {
        organizationId: P4_ORG,
        employeeId: emp.id,
        date: attDate,
        checkIn: new Date("2026-12-10T09:00:00.000Z"),
        checkOut: new Date("2026-12-10T18:00:00.000Z"),
        breakMin: 60,
        workHoursCents: hours.workHoursCents,
        overtimeHoursCents: hours.overtimeHoursCents,
        status: "present",
      },
    });
    expect(att.workHoursCents).toBe(800);

    // 4. Holiday, LeaveType, LeaveBalance & LeaveRequest Approval
    await prisma.holiday.create({
      data: { organizationId: P4_ORG, name: "Company Day", date: normalizeAttendanceDate("2026-12-25") },
    });
    const lt = await prisma.leaveType.create({
      data: { organizationId: P4_ORG, name: "Annual", annualAllowance: 20 },
    });
    const lb = await prisma.leaveBalance.create({
      data: { organizationId: P4_ORG, employeeId: emp.id, leaveTypeId: lt.id, year: 2026, totalAllowance: 20 },
    });
    const lr = await prisma.leaveRequest.create({
      data: {
        organizationId: P4_ORG,
        employeeId: emp.id,
        leaveTypeId: lt.id,
        leaveBalanceId: lb.id,
        startDate: new Date("2026-12-22T00:00:00.000Z"),
        endDate: new Date("2026-12-23T00:00:00.000Z"),
        days: 2,
        status: "approved",
      },
    });
    expect(lr.status).toBe("approved");

    // 5. Payroll Period, Record, Payslip & PDF
    const period = await prisma.payrollPeriod.create({
      data: {
        organizationId: P4_ORG,
        name: "Dec 2026",
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        endDate: new Date("2026-12-31T00:00:00.000Z"),
        payDate: new Date("2026-12-31T00:00:00.000Z"),
        status: "completed",
        totalGrossCents: salCalc.totalGrossCents,
        totalDeductionsCents: salCalc.totalDeductionsCents,
        totalNetCents: salCalc.netSalaryCents,
        employeeCount: 1,
        createdById: emp.id,
      },
    });
    const payRec = await prisma.payrollRecord.create({
      data: {
        organizationId: P4_ORG,
        payrollPeriodId: period.id,
        employeeId: emp.id,
        basicSalaryCents: salCalc.basicSalaryCents,
        allowancesCents: salCalc.allowancesCents,
        grossSalaryCents: salCalc.totalGrossCents,
        taxDeductionCents: salCalc.taxDeductionCents,
        otherDeductionsCents: salCalc.otherDeductionsCents,
        totalDeductionsCents: salCalc.totalDeductionsCents,
        netSalaryCents: salCalc.netSalaryCents,
        status: "approved",
      },
    });
    const payslip = await prisma.payslip.create({
      data: {
        organizationId: P4_ORG,
        payrollRecordId: payRec.id,
        employeeId: emp.id,
        payPeriod: period.name,
        grossSalaryCents: payRec.grossSalaryCents,
        totalDeductionsCents: payRec.totalDeductionsCents,
        netSalaryCents: payRec.netSalaryCents,
        generatedAt: new Date(),
      },
    });
    const pdfBytes = await generatePayslipPdfBytes({
      payPeriod: payslip.payPeriod,
      currency: payslip.currency,
      grossSalaryCents: payslip.grossSalaryCents,
      totalDeductionsCents: payslip.totalDeductionsCents,
      netSalaryCents: payslip.netSalaryCents,
      generatedAt: payslip.generatedAt,
      organizationName: "HCM E2E Org",
      employeeName: `${emp.firstName} ${emp.lastName}`,
      employeeCode: emp.employeeId,
    });
    expect(Buffer.from(pdfBytes.slice(0, 5)).toString("utf8")).toBe("%PDF-");

    // 6. Recruitment ATS & Assistive Resume Parsing
    const job = await prisma.jobPosting.create({
      data: {
        organizationId: P4_ORG,
        title: "Backend Engineer",
        description: "Build scalable APIs",
        employmentType: "full_time",
        status: "published",
        createdById: emp.id,
      },
    });
    const resumeSignals = parseResumeSignals("Alice Dev | alice@dev.com | 4 years of experience with TypeScript and PostgreSQL");
    expect(resumeSignals.estimatedYearsExperience).toBe(4);
    const app = await prisma.jobApplication.create({
      data: {
        organizationId: P4_ORG,
        jobPostingId: job.id,
        candidateName: "Alice Dev",
        candidateEmail: "alice@dev.com",
        experience: resumeSignals.estimatedYearsExperience,
      },
    });
    const interview = await prisma.interview.create({
      data: {
        organizationId: P4_ORG,
        applicationId: app.id,
        interviewerId: emp.id,
        interviewType: "technical",
        scheduledAt: new Date("2026-12-28T10:00:00.000Z"),
      },
    });
    expect(interview.status).toBe("scheduled");

    // 7. Performance Goals, Reviews, Employee Documents & Notifications
    const goal = await prisma.employeeGoal.create({
      data: {
        organizationId: P4_ORG,
        employeeId: emp.id,
        title: "Ship Phase 4",
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        createdById: emp.id,
      },
    });
    await prisma.performanceReview.create({
      data: {
        organizationId: P4_ORG,
        employeeId: emp.id,
        reviewerId: emp.id,
        reviewCycle: "Q4 2026",
        reviewType: "self",
        overallRating: 5,
        goalId: goal.id,
      },
    });
    await prisma.employeeDocument.create({
      data: {
        organizationId: P4_ORG,
        employeeId: emp.id,
        title: "Employment Contract",
        fileName: "contract.pdf",
        fileSize: 1024,
        mimeType: "application/pdf",
        s3Key: `orgs/${P4_ORG}/contract.pdf`,
        s3Bucket: "local",
        documentType: "contract",
      },
    });
    await prisma.hRNotification.create({
      data: {
        organizationId: P4_ORG,
        employeeId: emp.id,
        title: "Payslip Ready",
        message: "December 2026 payslip is available.",
        type: "info",
      },
    });

    // 8. Cross-tenant isolation verification
    const crossTenantEmps = await prisma.employee.findMany({ where: { organizationId: P4_OTHER_ORG } });
    expect(crossTenantEmps.length).toBe(0);
    const crossTenantPayslips = await prisma.payslip.findMany({ where: { organizationId: P4_OTHER_ORG } });
    expect(crossTenantPayslips.length).toBe(0);
  });
});
