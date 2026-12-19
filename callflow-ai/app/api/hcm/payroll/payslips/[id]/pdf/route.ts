// app/api/hcm/payroll/payslips/[id]/pdf/route.ts
// Generate downloadable PDF payslip using pdf-lib (tenant-scoped)

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess } from "@/lib/hcm";
import { generatePayslipPdfBytes } from "@/lib/hcm-docs";
import { serializeError, isAppError, getStatusCode, NotFoundError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { organizationId } = await requireHcmAccess("hcm:payroll:read");
    const { id } = await params;

    const payslip = await prisma.payslip.findFirst({
      where: { id, organizationId },
      include: {
        organization: { select: { name: true } },
        employee: { select: { firstName: true, lastName: true, employeeId: true } },
        payrollRecord: {
          select: {
            basicSalaryCents: true,
            allowancesCents: true,
            taxDeductionCents: true,
            otherDeductionsCents: true,
          },
        },
      },
    });
    if (!payslip) throw new NotFoundError("Payslip", id);

    const bytes = await generatePayslipPdfBytes({
      payPeriod: payslip.payPeriod,
      currency: payslip.currency,
      grossSalaryCents: payslip.grossSalaryCents,
      totalDeductionsCents: payslip.totalDeductionsCents,
      netSalaryCents: payslip.netSalaryCents,
      generatedAt: payslip.generatedAt,
      organizationName: payslip.organization.name,
      employeeName: `${payslip.employee.firstName} ${payslip.employee.lastName}`,
      employeeCode: payslip.employee.employeeId,
      basicSalaryCents: payslip.payrollRecord?.basicSalaryCents,
      allowancesCents: payslip.payrollRecord?.allowancesCents,
      taxDeductionCents: payslip.payrollRecord?.taxDeductionCents,
      otherDeductionsCents: payslip.payrollRecord?.otherDeductionsCents,
    });

    const safeFileName = `payslip-${payslip.employee.employeeId}-${payslip.payPeriod}`.replace(/[^a-zA-Z0-9_-]/g, "_");
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFileName}.pdf"`,
      },
    });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to generate payslip PDF" }, { status: 500 });
  }
}
