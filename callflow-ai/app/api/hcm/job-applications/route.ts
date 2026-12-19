// app/api/hcm/job-applications/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createJobApplicationSchema = z.object({
  jobPostingId: z.string().uuid("Invalid job posting ID"),
  candidateName: z.string().min(1, "Candidate name is required"),
  candidateEmail: z.string().email("Invalid email address"),
  candidatePhone: z.string().optional().nullable(),
  resumeUrl: z.string().url().optional().nullable(),
  coverLetter: z.string().optional().nullable(),
  experience: z.number().min(0).optional().nullable(),
  currentSalaryCents: z.number().int().min(0).optional().nullable(),
  expectedSalaryCents: z.number().int().min(0).optional().nullable(),
  source: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

const updateJobApplicationSchema = createJobApplicationSchema.partial().extend({
  status: z.enum(["applied", "screening", "interviewed", "offered", "hired", "rejected", "withdrawn"]).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    const tenantContext = await resolveTenantContext(admin.id);
    const entitlement = await enforcePermission(tenantContext, "hcm:recruitment:read");
    if (!entitlement.allowed) throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    const tenantPrisma = createTenantPrisma(tenantContext);
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "";
    const jobPostingId = searchParams.get("jobPostingId") || "";
    const where: any = { organizationId: tenantContext.organizationId! };
    if (search) {
      where.OR = [
        { candidateName: { contains: search, mode: "insensitive" } },
        { candidateEmail: { contains: search, mode: "insensitive" } },
      ];
    }
    if (status && status !== "all") where.status = status;
    if (jobPostingId) where.jobPostingId = jobPostingId;
    const [jobApplications, total] = await Promise.all([
      tenantPrisma.raw.jobApplication.findMany({
        where,
        orderBy: { appliedAt: "desc" },
        include: {
          jobPosting: { select: { id: true, title: true } },
          interviews: { select: { id: true, interviewType: true, status: true, scheduledAt: true } },
        },
      }),
      tenantPrisma.raw.jobApplication.count({ where }),
    ]);
    return NextResponse.json({ jobApplications, total });
  } catch (error: any) {
    console.error("Get job applications error:", error);
    if (isAppError(error)) return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    const tenantContext = await resolveTenantContext(admin.id);
    const entitlement = await enforcePermission(tenantContext, "hcm:recruitment:create");
    if (!entitlement.allowed) throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    const tenantPrisma = createTenantPrisma(tenantContext);
    const body = await req.json();
    const validation = createJobApplicationSchema.safeParse(body);
    if (!validation.success) return NextResponse.json({ error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues }, { status: 400 });
    const data = validation.data!;
    const jobPosting = await tenantPrisma.raw.jobPosting.findFirst({
      where: { id: data.jobPostingId, organizationId: tenantContext.organizationId! },
    });
    if (!jobPosting) return NextResponse.json({ error: "NOT_FOUND", message: "Job posting not found" }, { status: 404 });
    if (jobPosting.status !== "published") return NextResponse.json({ error: "VALIDATION_ERROR", message: "Job posting is not open for applications" }, { status: 400 });
    if (jobPosting.applicationDeadline && new Date(jobPosting.applicationDeadline) < new Date()) return NextResponse.json({ error: "VALIDATION_ERROR", message: "Application deadline has passed" }, { status: 400 });
    const existing = await tenantPrisma.raw.jobApplication.findFirst({
      where: { jobPostingId: data.jobPostingId, candidateEmail: data.candidateEmail },
    });
    if (existing) return NextResponse.json({ error: "DUPLICATE_RECORD", message: "Application with this email already exists for this job posting" }, { status: 409 });
    const jobApplication = await tenantPrisma.raw.jobApplication.create({
      data: {
        ...data,
        organizationId: tenantContext.organizationId!,
      },
      include: {
        jobPosting: { select: { id: true, title: true } },
      },
    });
    return NextResponse.json({ jobApplication }, { status: 201 });
  } catch (error: any) {
    console.error("Create job application error:", error);
    if (isAppError(error)) return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { tenantContext, tenantPrisma } = await getTenantPrisma2();
    const { id } = await params;
    const entitlement = await enforcePermission(tenantContext, "hcm:recruitment:update");
    if (!entitlement.allowed) throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    const existing = await tenantPrisma.raw.jobApplication.findFirst({ where: { id, organizationId: tenantContext.organizationId! } });
    if (!existing) throw new NotFoundError2("Job Application", id);
    const body = await req.json();
    const validation = updateJobApplicationSchema.safeParse(body);
    if (!validation.success) return NextResponse.json({ error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues }, { status: 400 });
    const jobApplication = await tenantPrisma.raw.jobApplication.update({ where: { id }, data: validation.data });
    return NextResponse.json({ jobApplication });
  } catch (error: any) {
    console.error("Update job application error:", error);
    if (isAppError(error)) return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

async function getTenantPrisma2() {
  const admin = await getCurrentAdmin();
  if (!admin) throw new AppError2("Not authenticated", { statusCode: 401, code: "UNAUTHENTICATED" });
  const tenantContext = await resolveTenantContext(admin.id);
  return { tenantContext, tenantPrisma: createTenantPrisma(tenantContext) };
}

class AppError2 extends Error {
  statusCode: number;
  code: string;
  constructor(message: string, options: { statusCode?: number; code?: string } = {}) {
    super(message);
    this.statusCode = options.statusCode ?? 500;
    this.code = options.code ?? "INTERNAL_ERROR";
  }
}
class NotFoundError2 extends Error {
  constructor(resource: string, id?: string) {
    super(id ? `${resource} with id "${id}" not found` : `${resource} not found`);
  }
}