// src/test/hcm.test.ts
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PrismaClient } from "@prisma/client";
import {
  calculateSalaryTotals,
  calculateAttendanceHoursCents,
  normalizeAttendanceDate,
} from "@/lib/hcm";
import {
  executeLookupEmployee,
  executeGetLeaveBalance,
  executeCreateLeaveRequest,
  executeGetHcmSummary,
} from "@/lib/tools";

const prisma = new PrismaClient();
const HCM_TEST_ORG = "org_hcm_tools_test";
const HCM_OTHER_ORG = "org_hcm_tools_other";

describe("HCM Payroll & Attendance Calculations", () => {
  it("calculates integer minor-unit salary totals and tax rounding accurately", () => {
    const res = calculateSalaryTotals({
      basicSalaryCents: 300000,
      housingAllowanceCents: 50000,
      transportAllowanceCents: 15000,
      taxRate: 10,
      otherDeductionsCents: 5000,
    });

    expect(res.allowancesCents).toBe(65000);
    expect(res.totalGrossCents).toBe(365000);
    expect(res.taxDeductionCents).toBe(36500);
    expect(res.totalDeductionsCents).toBe(41500);
    expect(res.netSalaryCents).toBe(323500);
  });

  it("never produces negative net salary even when deductions exceed gross", () => {
    const res = calculateSalaryTotals({
      basicSalaryCents: 10000,
      otherDeductionsCents: 25000,
    });
    expect(res.netSalaryCents).toBe(0);
  });

  it("calculates standard shift work hours and overtime in cents", () => {
    const checkIn = new Date("2026-12-12T09:00:00.000Z");
    const checkOut = new Date("2026-12-12T18:30:00.000Z"); // 9.5 hrs - 30 min break = 9.00 hrs
    const res = calculateAttendanceHoursCents(checkIn, checkOut, 30, 8);
    expect(res.workHoursCents).toBe(900);
    expect(res.overtimeHoursCents).toBe(100);
  });

  it("handles overnight shifts where checkOut time wraps past midnight", () => {
    const checkIn = new Date("2026-12-12T22:00:00.000Z");
    const checkOut = new Date("2026-12-12T06:00:00.000Z"); // 8 hours overnight
    const res = calculateAttendanceHoursCents(checkIn, checkOut, 0, 8);
    expect(res.workHoursCents).toBe(800);
    expect(res.overtimeHoursCents).toBe(0);
  });

  it("normalizes attendance dates to UTC midnight to prevent duplicates", () => {
    const d1 = normalizeAttendanceDate("2026-12-12T14:35:10.000Z");
    const d2 = normalizeAttendanceDate("2026-12-12T01:00:00.000Z");
    expect(d1.toISOString()).toBe("2026-12-12T00:00:00.000Z");
    expect(d1.getTime()).toBe(d2.getTime());
  });
});

describe("HCM Voice Tools Integration (24-27)", () => {
  let employeeId: string;
  let leaveTypeId: string;

  beforeAll(async () => {
    await prisma.organization.upsert({
      where: { id: HCM_TEST_ORG },
      update: {},
      create: { id: HCM_TEST_ORG, name: "HCM Test Org", slug: "org-hcm-tools-test", status: "active" },
    });
    await prisma.organization.upsert({
      where: { id: HCM_OTHER_ORG },
      update: {},
      create: { id: HCM_OTHER_ORG, name: "HCM Other Org", slug: "org-hcm-tools-other", status: "active" },
    });

    await prisma.leaveRequest.deleteMany({ where: { organizationId: HCM_TEST_ORG } });
    await prisma.leaveBalance.deleteMany({ where: { organizationId: HCM_TEST_ORG } });
    await prisma.leaveType.deleteMany({ where: { organizationId: HCM_TEST_ORG } });
    await prisma.employee.deleteMany({ where: { organizationId: HCM_TEST_ORG } });

    const emp = await prisma.employee.create({
      data: {
        organizationId: HCM_TEST_ORG,
        employeeId: "EMP-9001",
        firstName: "Amina",
        lastName: "Khan",
        email: "amina@hcmtest.com",
        hireDate: new Date("2026-01-15T00:00:00.000Z"),
        employmentStatus: "active",
      },
    });
    employeeId = emp.id;

    const lt = await prisma.leaveType.create({
      data: {
        organizationId: HCM_TEST_ORG,
        name: "Annual Leave",
        annualAllowance: 20,
      },
    });
    leaveTypeId = lt.id;

    await prisma.leaveBalance.create({
      data: {
        organizationId: HCM_TEST_ORG,
        employeeId,
        leaveTypeId,
        year: 2026,
        totalAllowance: 20,
        usedAllowance: 2,
      },
    });
  });

  afterAll(async () => {
    await prisma.leaveRequest.deleteMany({ where: { organizationId: HCM_TEST_ORG } });
    await prisma.leaveBalance.deleteMany({ where: { organizationId: HCM_TEST_ORG } });
    await prisma.leaveType.deleteMany({ where: { organizationId: HCM_TEST_ORG } });
    await prisma.employee.deleteMany({ where: { organizationId: HCM_TEST_ORG } });
    await prisma.organization.deleteMany({ where: { id: { in: [HCM_TEST_ORG, HCM_OTHER_ORG] } } });
    await prisma.$disconnect();
  });

  it("24. lookup_employee finds employee within org and blocks cross-tenant access", async () => {
    const found = await executeLookupEmployee({ query: "EMP-9001", organization_id: HCM_TEST_ORG });
    expect(found.success).toBe(true);
    expect(found.found).toBe(true);
    expect(found.employee.name).toBe("Amina Khan");

    const crossTenant = await executeLookupEmployee({ query: "EMP-9001", organization_id: HCM_OTHER_ORG });
    expect(crossTenant.found).toBe(false);
  });

  it("25. get_leave_balance returns available days for the employee", async () => {
    const res = await executeGetLeaveBalance({ employee_id: employeeId, organization_id: HCM_TEST_ORG });
    expect(res.success).toBe(true);
    expect(res.balances.length).toBe(1);
    expect(res.balances[0].available_days).toBe(18);
  });

  it("26. create_leave_request submits a pending leave request", async () => {
    const res = await executeCreateLeaveRequest({
      employee_id: employeeId,
      leave_type_id: leaveTypeId,
      start_date: "2026-12-20T00:00:00.000Z",
      end_date: "2026-12-21T00:00:00.000Z",
      days: 2,
      reason: "Family trip",
      organization_id: HCM_TEST_ORG,
    });
    expect(res.success).toBe(true);
    expect(res.status).toBe("pending");
  });

  it("27. get_hcm_summary returns org-scoped employee and leave counts", async () => {
    const res = await executeGetHcmSummary({ organization_id: HCM_TEST_ORG });
    expect(res.success).toBe(true);
    expect(res.summary.employees).toBe(1);
    expect(res.summary.pending_leaves).toBe(1);
  });
});
