// app/api/hcm/payroll/structures/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, calculateSalaryTotals, getOrganizationCurrency, logHcmAudit } from "@/lib/hcm";
import { serializeError, isAppError, getStatusCode, NotFoundError } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createStructureSchema = z.object({
  name: z.string().min(1).max(120),
  basicSalaryCents: z.number().int().min(0),
  housingAllowanceCents: z.number().int().min(0).optional().default(0),
  transportAllowanceCents: z.number().int().min(0).optional().default(0),
  medicalAllowanceCents: z.number().int().min(0).optional().default(0),
  otherAllowancesCents: z.number().int().min(0).optional().default(0),
  taxRate: z.number().min(0).max(100).optional().default(0),
  otherDeductionsCents: z.number().int().min(0).optional().default(0),
  currency: z.string().max(3).optional(),
});

export async function GET() {
  try {
    const { organizationId } = await requireHcmAccess("hcm:payroll:read");
    const structures = await prisma.salaryStructure.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { employees: true } } },
    });
    return NextResponse.json({ structures });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch salary structures" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:payroll:create");
    const body = await req.json();
    const validation = createStructureSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const data = validation.data;
    const calc = calculateSalaryTotals(data);
    const currency = data.currency || (await getOrganizationCurrency(organizationId));

    const structure = await prisma.salaryStructure.create({
      data: {
        organizationId,
        name: data.name.trim(),
        basicSalaryCents: calc.basicSalaryCents,
        housingAllowanceCents: data.housingAllowanceCents,
        transportAllowanceCents: data.transportAllowanceCents,
        medicalAllowanceCents: data.medicalAllowanceCents,
        otherAllowancesCents: data.otherAllowancesCents,
        totalGrossCents: calc.totalGrossCents,
        taxRate: data.taxRate,
        otherDeductionsCents: calc.otherDeductionsCents,
        netSalaryCents: calc.netSalaryCents,
        currency,
      },
    });

    await logHcmAudit(organizationId, admin.id, "salary_structure.created", "SalaryStructure", structure.id, {
      name: structure.name,
      netSalaryCents: structure.netSalaryCents,
    });
    return NextResponse.json({ structure }, { status: 201 });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create salary structure" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:payroll:update");
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "VALIDATION_ERROR", message: "Structure id required" }, { status: 400 });

    const existing = await prisma.salaryStructure.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundError("SalaryStructure", id);

    await prisma.salaryStructure.delete({ where: { id } });
    await logHcmAudit(organizationId, admin.id, "salary_structure.deleted", "SalaryStructure", id, { name: existing.name });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to delete salary structure" }, { status: 500 });
  }
}
