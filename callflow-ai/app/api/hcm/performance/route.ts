// app/api/hcm/performance/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createEmployeeGoalSchema = z.object({
  employeeId: z.string().uuid(),
  title: z.string().min(1),
  description: z.string().optional().nullable(),
  category: z.string().optional().nullable(),
  startDate: z.string().datetime(),
  endDate: z.string().datetime().optional().nullable(),
  targetValue: z.string().optional().nullable(),
  actualValue: z.string().optional().nullable(),
  weight: z.number().optional().default(1.0),
  status: z.string().optional().default("active"),
  progress: z.number().int().optional().default(0),
  createdById: z.string().uuid(),
});

const createPerformanceReviewSchema = z.object({
  employeeId: z.string().uuid(),
  reviewerId: z.string().uuid(),
  reviewCycle: z.string().min(1),
  reviewType: z.string().min(1),
  overallRating: z.number().optional().nullable(),
  comments: z.string().optional().nullable(),
  strengths: z.string().optional().nullable(),
  improvements: z.string().optional().nullable(),
  goals: z.string().optional().nullable(),
  goalId: z.string().uuid().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    const tenantContext = await resolveTenantContext(admin.id);
    const entitlement = await enforcePermission(tenantContext, "hcm:performance:read");
    if (!entitlement.allowed) throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    const tenantPrisma = createTenantPrisma(tenantContext);
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") || "goals";
    if (type === "goals") {
      const items = await tenantPrisma.raw.employeeGoal.findMany({ where: { organizationId: tenantContext.organizationId! }, orderBy: { createdAt: "desc" }, include: { employee: { select: { id: true, firstName: true, lastName: true } } } });
      return NextResponse.json({ goals: items });
    }
    if (type === "reviews") {
      const items = await tenantPrisma.raw.performanceReview.findMany({ where: { organizationId: tenantContext.organizationId! }, orderBy: { createdAt: "desc" }, include: { employee: { select: { id: true, firstName: true, lastName: true } }, reviewer: { select: { id: true, firstName: true, lastName: true } } } });
      return NextResponse.json({ reviews: items });
    }
    return NextResponse.json({ error: "INVALID_TYPE" }, { status: 400 });
  } catch (error: any) {
    console.error("Get performance error:", error);
    if (isAppError(error)) return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    const tenantContext = await resolveTenantContext(admin.id);
    const body = await req.body ? await req.json() : {};
    const { type } = body;
    const tenantPrisma = createTenantPrisma(tenantContext);
    if (type === "goal") {
      const entitlement = await enforcePermission(tenantContext, "hcm:performance:create");
      if (!entitlement.allowed) throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
      const validation = createEmployeeGoalSchema.safeParse(body);
      if (!validation.success) return NextResponse.json({ error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues }, { status: 400 });
      const data = validation.data!;
      const goal = await tenantPrisma.raw.employeeGoal.create({ data: { ...data, organizationId: tenantContext.organizationId!, startDate: new Date(data.startDate), endDate: data.endDate ? new Date(data.endDate) : null } });
      return NextResponse.json({ goal }, { status: 201 });
    }
    if (type === "review") {
      const entitlement = await enforcePermission(tenantContext, "hcm:performance:create");
      if (!entitlement.allowed) throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
      const validation = createPerformanceReviewSchema.safeParse(body);
      if (!validation.success) return NextResponse.json({ error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues }, { status: 400 });
      const review = await tenantPrisma.raw.performanceReview.create({ data: { ...validation.data, organizationId: tenantContext.organizationId! } });
      return NextResponse.json({ review }, { status: 201 });
    }
    return NextResponse.json({ error: "INVALID_TYPE" }, { status: 400 });
  } catch (error: any) {
    console.error("Create performance error:", error);
    if (isAppError(error)) return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}