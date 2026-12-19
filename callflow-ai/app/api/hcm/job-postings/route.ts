// app/api/hcm/job-postings/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createJobPostingSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().min(1, "Description is required"),
  requirements: z.string().optional().nullable(),
  responsibilities: z.string().optional().nullable(),
  departmentId: z.string().uuid().optional().nullable(),
  designationId: z.string().uuid().optional().nullable(),
  branchId: z.string().uuid().optional().nullable(),
  employmentType: z.string().min(1, "Employment type is required"),
  experienceLevel: z.string().optional().nullable(),
  minSalaryCents: z.number().int().min(0).optional().nullable(),
  maxSalaryCents: z.number().int().min(0).optional().nullable(),
  salaryCurrency: z.string().max(3).optional().default("USD"),
  location: z.string().optional().nullable(),
  isRemote: z.boolean().optional().default(false),
  status: z.enum(["draft", "published", "closed", "filled"]).optional().default("draft"),
  openings: z.number().int().min(1).optional().default(1),
  applicationDeadline: z.string().datetime().optional().nullable(),
  publishedAt: z.string().datetime().optional().nullable(),
});

const updateJobPostingSchema = createJobPostingSchema.partial();

export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }
    const tenantContext = await resolveTenantContext(admin.id);
    const entitlement = await enforcePermission(tenantContext, "hcm:recruitment:read");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    }
    const tenantPrisma = createTenantPrisma(tenantContext);
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "";
    const departmentId = searchParams.get("departmentId") || "";
    const where: any = { organizationId: tenantContext.organizationId! };
    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ];
    }
    if (status && status !== "all") where.status = status;
    if (departmentId) where.departmentId = departmentId;
    const [jobPostings, total] = await Promise.all([
      tenantPrisma.raw.jobPosting.findMany({
        where,
        orderBy: { createdAt: "desc" },
        include: {
          department: { select: { id: true, name: true } },
          designation: { select: { id: true, name: true } },
          branch: { select: { id: true, name: true } },
          createdBy: { select: { id: true, firstName: true, lastName: true } },
          _count: { select: { applications: true } },
        },
      }),
      tenantPrisma.raw.jobPosting.count({ where }),
    ]);
    return NextResponse.json({ jobPostings, total });
  } catch (error: any) {
    console.error("Get job postings error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }
    const tenantContext = await resolveTenantContext(admin.id);
    const entitlement = await enforcePermission(tenantContext, "hcm:recruitment:create");
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
    }
    const tenantPrisma = createTenantPrisma(tenantContext);
    const body = await req.json();
    const validation = createJobPostingSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues }, { status: 400 });
    }
    const data = validation.data!;
    const createData: any = {
      ...data,
      organizationId: tenantContext.organizationId!,
      createdById: admin.id,
    };
    if (data.applicationDeadline) createData.applicationDeadline = new Date(data.applicationDeadline);
    if (data.publishedAt) createData.publishedAt = new Date(data.publishedAt);
    const jobPosting = await tenantPrisma.raw.jobPosting.create({
      data: createData,
      include: {
        department: { select: { id: true, name: true } },
        designation: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
      },
    });
    return NextResponse.json({ jobPosting }, { status: 201 });
  } catch (error: any) {
    console.error("Create job posting error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}