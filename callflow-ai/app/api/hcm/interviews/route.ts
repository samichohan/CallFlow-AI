// app/api/hcm/interviews/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { serializeError, isAppError, getStatusCode, AppError, ErrorCode, ForbiddenError } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createInterviewSchema = z.object({
  applicationId: z.string().uuid("Invalid application ID"),
  interviewerId: z.string().uuid("Invalid interviewer ID"),
  interviewType: z.enum(["phone", "video", "in_person", "technical", "behavioral", "final"]),
  status: z.enum(["scheduled", "completed", "cancelled", "rescheduled", "no_show"]).optional().default("scheduled"),
  scheduledAt: z.string().datetime("Invalid scheduled date"),
  durationMin: z.number().int().min(0).optional().nullable(),
  feedback: z.string().optional().nullable(),
  rating: z.number().int().min(1).max(5).optional().nullable(),
  recommendation: z.enum(["hire", "no_hire", "maybe", "strong_hire", "strong_no_hire"]).optional().nullable(),
});

const updateInterviewSchema = createInterviewSchema.partial();

async function getTenantPrisma() {
  const admin = await getCurrentAdmin();
  if (!admin) throw new AppError("Not authenticated", { statusCode: 401, code: ErrorCode.UNAUTHENTICATED });
  const tenantContext = await resolveTenantContext(admin.id);
  return { tenantContext, tenantPrisma: createTenantPrisma(tenantContext) };
}

export async function GET(req: NextRequest) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const entitlement = await enforcePermission(tenantContext, "hcm:recruitment:read");
    if (!entitlement.allowed) throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || "";
    const interviewerId = searchParams.get("interviewerId") || "";
    const where: any = { organizationId: tenantContext.organizationId! };
    if (status && status !== "all") where.status = status;
    if (interviewerId) where.interviewerId = interviewerId;
    const [interviews, total] = await Promise.all([
      tenantPrisma.raw.interview.findMany({
        where,
        orderBy: { scheduledAt: "desc" },
        include: {
          application: { select: { id: true, candidateName: true, jobPosting: { select: { title: true } } } },
          interviewer: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
      tenantPrisma.raw.interview.count({ where }),
    ]);
    return NextResponse.json({ interviews, total });
  } catch (error: any) {
    console.error("Get interviews error:", error);
    if (isAppError(error)) return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const entitlement = await enforcePermission(tenantContext, "hcm:recruitment:create");
    if (!entitlement.allowed) throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    const body = await req.json();
    const validation = createInterviewSchema.safeParse(body);
    if (!validation.success) return NextResponse.json({ error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues }, { status: 400 });
    const data = validation.data!;
    const application = await tenantPrisma.raw.jobApplication.findFirst({
      where: { id: data.applicationId, organizationId: tenantContext.organizationId! },
      include: { jobPosting: true },
    });
    if (!application) return NextResponse.json({ error: "NOT_FOUND", message: "Application not found" }, { status: 404 });
    const interviewer = await tenantPrisma.raw.employee.findFirst({
      where: { id: data.interviewerId, organizationId: tenantContext.organizationId! },
    });
    if (!interviewer) return NextResponse.json({ error: "NOT_FOUND", message: "Interviewer not found" }, { status: 404 });
    const interview = await tenantPrisma.raw.interview.create({
      data: {
        ...data,
        organizationId: tenantContext.organizationId!,
        scheduledAt: new Date(data.scheduledAt),
      },
      include: {
        application: { select: { id: true, candidateName: true } },
        interviewer: { select: { id: true, firstName: true, lastName: true } },
      },
    });
    return NextResponse.json({ interview }, { status: 201 });
  } catch (error: any) {
    console.error("Create interview error:", error);
    if (isAppError(error)) return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;
    const entitlement = await enforcePermission(tenantContext, "hcm:recruitment:update");
    if (!entitlement.allowed) throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    const existing = await tenantPrisma.raw.interview.findFirst({ where: { id, organizationId: tenantContext.organizationId! } });
    if (!existing) throw new NotFoundError("Interview", id);
    const body = await req.json();
    const validation = updateInterviewSchema.safeParse(body);
    if (!validation.success) return NextResponse.json({ error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues }, { status: 400 });
    const updateData: any = { ...validation.data };
    if (updateData.scheduledAt) updateData.scheduledAt = new Date(updateData.scheduledAt);
    Object.keys(updateData).forEach((key) => { if (updateData[key] === undefined) delete updateData[key]; });
    const interview = await tenantPrisma.raw.interview.update({ where: { id }, data: updateData });
    return NextResponse.json({ interview });
  } catch (error: any) {
    console.error("Update interview error:", error);
    if (isAppError(error)) return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

class NotFoundError extends Error {
  constructor(resource: string, id?: string) {
    super(id ? `${resource} with id "${id}" not found` : `${resource} not found`);
  }
}