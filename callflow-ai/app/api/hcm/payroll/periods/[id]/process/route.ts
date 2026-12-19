// app/api/hcm/payroll/periods/[id]/process/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, calculateSalaryTotals, getOrganizationCurrency, logHcmAudit } from "@/lib/hcm";
import { serializeError, isAppError, getStatusCode, NotFoundError, AppError, ErrorCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:payroll:update");
    const { id } = await params;

    const period = await prisma.payrollPeriod.findFirst({ where: { id, organizationId } });
    if (!period) throw new NotFoundError("PayrollPeriod", id);

    if (period.status === "completed" || period.status === "locked" || period.status === "processing") {
      throw new AppError(`Payroll period is already '${period.status}' and cannot be re-processed`, {
        statusCode: 409,
        code: ErrorCode.DUPLICATE_RECORD,
      });
    }

    const defaultCurrency = await getOrganizationCurrency(organizationId);
    const employees = await prisma.employee.findMany({
      where: { organizationId, isActive: true, employmentStatus: { in: ["active", "on_leave"] } },
      include: { salaryStructure: true },
    });

    if (employees.length === 0) {
      throw new AppError("No active employees found to process payroll", {
        statusCode: 400,
        code: ErrorCode.VALIDATION_ERROR,
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.payrollPeriod.update({
        where: { id: period.id },
        data: { status: "processing" },
      });

      let totalGrossCents = 0;
      let totalDeductionsCents = 0;
      let totalNetCents = 0;
      let employeeCount = 0;

      for (const emp of employees) {
        const existingRecord = await tx.payrollRecord.findUnique({
          where: {
            organizationId_payrollPeriodId_employeeId: {
              organizationId,
              payrollPeriodId: period.id,
              employeeId: emp.id,
            },
          },
        });
        if (existingRecord) continue;

        const struct = emp.salaryStructure;
        const calc = struct
          ? calculateSalaryTotals({
              basicSalaryCents: struct.basicSalaryCents,
              housingAllowanceCents: struct.housingAllowanceCents,
              transportAllowanceCents: struct.transportAllowanceCents,
              medicalAllowanceCents: struct.medicalAllowanceCents,
              otherAllowancesCents: struct.otherAllowancesCents,
              taxRate: struct.taxRate,
              otherDeductionsCents: struct.otherDeductionsCents,
            })
          : calculateSalaryTotals({
              basicSalaryCents: emp.salaryAmountCents || 0,
            });

        const currency = struct?.currency || emp.salaryCurrency || defaultCurrency;

        const record = await tx.payrollRecord.create({
          data: {
            organizationId,
            payrollPeriodId: period.id,
            employeeId: emp.id,
            basicSalaryCents: calc.basicSalaryCents,
            allowancesCents: calc.allowancesCents,
            grossSalaryCents: calc.totalGrossCents,
            taxDeductionCents: calc.taxDeductionCents,
            otherDeductionsCents: calc.otherDeductionsCents,
            totalDeductionsCents: calc.totalDeductionsCents,
            netSalaryCents: calc.netSalaryCents,
            currency,
            status: "approved",
          },
        });

        await tx.payslip.create({
          data: {
            organizationId,
            payrollRecordId: record.id,
            employeeId: emp.id,
            payPeriod: period.name,
            grossSalaryCents: calc.totalGrossCents,
            totalDeductionsCents: calc.totalDeductionsCents,
            netSalaryCents: calc.netSalaryCents,
            currency,
            generatedAt: new Date(),
          },
        });

        totalGrossCents += calc.totalGrossCents;
        totalDeductionsCents += calc.totalDeductionsCents;
        totalNetCents += calc.netSalaryCents;
        employeeCount += 1;
      }

      return tx.payrollPeriod.update({
        where: { id: period.id },
        data: {
          status: "completed",
          totalGrossCents,
          totalDeductionsCents,
          totalNetCents,
          employeeCount,
        },
      });
    });

    await logHcmAudit(organizationId, admin.id, "payroll_period.processed", "PayrollPeriod", period.id, {
      employeeCount: result.employeeCount,
      totalGrossCents: result.totalGrossCents,
      totalNetCents: result.totalNetCents,
    });

    return NextResponse.json({ period: result });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: error.message || "Failed to process payroll" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:payroll:update");
    const { id } = await params;
    const period = await prisma.payrollPeriod.findFirst({ where: { id, organizationId } });
    if (!period) throw new NotFoundError("PayrollPeriod", id);

    const body = await req.json();
    const action = body?.action as string;

    if (action === "lock") {
      const updated = await prisma.payrollPeriod.update({
        where: { id },
        data: { status: "locked" },
      });
      await logHcmAudit(organizationId, admin.id, "payroll_period.locked", "PayrollPeriod", id);
      return NextResponse.json({ period: updated });
    }

    if (action === "mark_paid") {
      await prisma.payrollRecord.updateMany({
        where: { organizationId, payrollPeriodId: id, status: "approved" },
        data: { status: "paid", paymentDate: new Date(), paymentMethod: body?.paymentMethod || "bank_transfer" },
      });
      await logHcmAudit(organizationId, admin.id, "payroll_period.marked_paid", "PayrollPeriod", id);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "VALIDATION_ERROR", message: "Unsupported action" }, { status: 400 });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to update payroll period" }, { status: 500 });
  }
}
