// app/api/hcm/job-postings/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { serializeError, isAppError, getStatusCode, AppError, ErrorCode, ForbiddenError, NotFoundError } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const updateJobPostingSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().min(1).optional(),
  requirements: z.string().optional().nullable(),
  responsibilities: z.string().optional().nullable(),
  departmentId: z.string().uuid().optional().nullable(),
  designationId: z.string().uuid().optional().nullable(),
  branchId: z.string().uuid().optional().nullable(),
  employmentType: z.string().min(1).optional(),
  experienceLevel: z.string().optional().nullable(),
  minSalaryCents: z.number().int().min(0).optional().nullable(),
  maxSalaryCents: z.number().int().min(0).optional().nullable(),
  salaryCurrency: z.string().max(3).optional(),
  location: z.string().optional().nullable(),
  isRemote: z.boolean().optional(),
  status: z.enum(["draft", "published", "closed", "filled"]).optional(),
  openings: z.number().int().min(1).optional(),
  applicationDeadline: z.string().datetime().optional().nullable(),
  publishedAt: z.string().datetime().optional().nullable(),
});

async function getTenantPrisma() {
  const admin = await getCurrentAdmin();
  if (!admin) throw new AppError("Not authenticated", { statusCode: 401, code: ErrorCode.UNAUTHENTICATED });
  const tenantContext = await resolveTenantContext(admin.id);
  return { tenantContext, tenantPrisma: createTenantPrisma(tenantContext), admin };
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;
    const entitlement = await enforcePermission(tenantContext, "hcm:recruitment:read");
    if (!entitlement.allowed) throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    const jobPosting = await tenantPrisma.raw.jobPosting.findFirst({
      where: { id, organizationId: tenantContext.organizationId! },
      include: {
        department: { select: { id: true, name: true } },
        designation: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
        applications: {
          select: { id: true, candidateName: true, candidateEmail: true, status: true, appliedAt: true },
          orderBy: { appliedAt: "desc" },
        },
        _count: { select: { applications: true } },
      },
    });
    if (!jobPosting) throw new NotFoundError("Job Posting", id);
    return NextResponse.json({ jobPosting });
  } catch (error: any) {
    console.error("Get job posting error:", error);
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
    const existing = await tenantPrisma.raw.jobPosting.findFirst({ where: { id, organizationId: tenantContext.organizationId! } });
    if (!existing) throw new NotFoundError("Job Posting", id);
    const body = await req.json();
    const validation = updateJobPostingSchema.safeParse(body);
    if (!validation.success) return NextResponse.json({ error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues }, { status: 400 });
    const data = validation.data!;
    const updateData: any = { ...data };
    if (data.applicationDeadline) updateData.applicationDeadline = new Date(data.applicationDeadline);
    if (data.publishedAt) updateData.publishedAt = new Date(data.publishedAt);
    Object.keys(updateData).forEach((key) => { if (updateData[key] === undefined) delete updateData[key]; });
    const jobPosting = await tenantPrisma.raw.jobPosting.update({ where: { id }, data: updateData });
    return NextResponse.json({ jobPosting });
  } catch (error: any) {
    console.error("Update job posting error:", error);
    if (isAppError(error)) return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma();
    const { id } = await params;
    const entitlement = await enforcePermission(tenantContext, "hcm:recruitment:delete");
    if (!entitlement.allowed) throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    const existing = await tenantPrisma.raw.jobPosting.findFirst({ where: { id, organizationId: tenantContext.organizationId! } });
    if (!existing) throw new NotFoundError("Job Posting", id);
    const applicationCount = await tenantPrisma.raw.jobApplication.count({ where: { jobPostingId: id } });
    if (applicationCount > 0) {
      return NextResponse.json({ error: "VALIDATION_ERROR", message: `Cannot delete job posting with ${applicationCount} applications.` }, { status: 400 });
    }
    await tenantPrisma.raw.jobPosting.delete({ where: { id } });
    return NextResponse.json({ message: "Job posting deleted successfully" });
  } catch (error: any) {
    console.error("Delete job posting error:", error);
    if (isAppError(error)) return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}