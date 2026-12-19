// app/api/hcm/payroll/payslips/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess } from "@/lib/hcm";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { organizationId } = await requireHcmAccess("hcm:payroll:read");
    const { searchParams } = new URL(req.url);
    const employeeId = searchParams.get("employeeId") || "";

    const where: any = { organizationId };
    if (employeeId) where.employeeId = employeeId;

    const payslips = await prisma.payslip.findMany({
      where,
      orderBy: { generatedAt: "desc" },
      take: 100,
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
        payrollRecord: {
          select: {
            id: true,
            basicSalaryCents: true,
            allowancesCents: true,
            taxDeductionCents: true,
            otherDeductionsCents: true,
            status: true,
            paymentDate: true,
          },
        },
      },
    });

    return NextResponse.json({ payslips });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch payslips" }, { status: 500 });
  }
}
