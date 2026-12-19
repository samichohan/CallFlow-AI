// app/api/hcm/payroll/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createSalaryStructureSchema = z.object({
  name: z.string().min(1),
  basicSalaryCents: z.number().int().min(0),
  housingAllowanceCents: z.number().int().min(0).optional().default(0),
  transportAllowanceCents: z.number().int().min(0).optional().default(0),
  medicalAllowanceCents: z.number().int().min(0).optional().default(0),
  otherAllowancesCents: z.number().int().min(0).optional().default(0),
  totalGrossCents: z.number().int().min(0),
  taxRate: z.number().optional().default(0),
  otherDeductionsCents: z.number().int().min(0).optional().default(0),
  netSalaryCents: z.number().int().min(0),
  currency: z.string().max(3).optional().default("USD"),
  isActive: z.boolean().optional().default(true),
});

const createPayrollPeriodSchema = z.object({
  name: z.string().min(1),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  payDate: z.string().datetime(),
  createdById: z.string().uuid(),
});

export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    const tenantContext = await resolveTenantContext(admin.id);
    const entitlement = await enforcePermission(tenantContext, "hcm:payroll:read");
    if (!entitlement.allowed) throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    const tenantPrisma = createTenantPrisma(tenantContext);
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") || "salaryStructures";
    if (type === "salaryStructures") {
      const items = await tenantPrisma.raw.salaryStructure.findMany({ where: { organizationId: tenantContext.organizationId! }, orderBy: { name: "asc" } });
      return NextResponse.json({ salaryStructures: items });
    }
    if (type === "payrollPeriods") {
      const items = await tenantPrisma.raw.payrollPeriod.findMany({ where: { organizationId: tenantContext.organizationId! }, orderBy: { startDate: "desc" }, include: { createdBy: { select: { id: true, firstName: true, lastName: true } } } });
      return NextResponse.json({ payrollPeriods: items });
    }
    if (type === "payrollRecords") {
      const items = await tenantPrisma.raw.payrollRecord.findMany({ where: { organizationId: tenantContext.organizationId! }, orderBy: { createdAt: "desc" }, include: { employee: { select: { id: true, firstName: true, lastName: true, employeeId: true } } } });
      return NextResponse.json({ payrollRecords: items });
    }
    return NextResponse.json({ error: "INVALID_TYPE" }, { status: 400 });
  } catch (error: any) {
    console.error("Get payroll error:", error);
    if (isAppError(error)) return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    const tenantContext = await resolveTenantContext(admin.id);
    const body = await req.json();
    const { type } = body;
    const tenantPrisma = createTenantPrisma(tenantContext);
    if (type === "salaryStructure") {
      const entitlement = await enforcePermission(tenantContext, "hcm:payroll:create");
      if (!entitlement.allowed) throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
      const validation = createSalaryStructureSchema.safeParse(body);
      if (!validation.success) return NextResponse.json({ error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues }, { status: 400 });
      const salaryStructure = await tenantPrisma.raw.salaryStructure.create({ data: { ...validation.data, organizationId: tenantContext.organizationId! } });
      return NextResponse.json({ salaryStructure }, { status: 201 });
    }
    if (type === "payrollPeriod") {
      const entitlement = await enforcePermission(tenantContext, "hcm:payroll:create");
      if (!entitlement.allowed) throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
      const validation = createPayrollPeriodSchema.safeParse(body);
      if (!validation.success) return NextResponse.json({ error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues }, { status: 400 });
      const data = validation.data!;
      const payrollPeriod = await tenantPrisma.raw.payrollPeriod.create({
        data: { ...data, organizationId: tenantContext.organizationId!, startDate: new Date(data.startDate), endDate: new Date(data.endDate), payDate: new Date(data.payDate) },
      });
      return NextResponse.json({ payrollPeriod }, { status: 201 });
    }
    return NextResponse.json({ error: "INVALID_TYPE" }, { status: 400 });
  } catch (error: any) {
    console.error("Create payroll error:", error);
    if (isAppError(error)) return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}