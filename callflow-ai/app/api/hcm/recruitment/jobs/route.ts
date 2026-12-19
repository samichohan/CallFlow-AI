// app/api/hcm/recruitment/jobs/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  requireHcmAccess,
  assertSameOrgEntity,
  resolveCurrentEmployee,
  getOrganizationCurrency,
  logHcmAudit,
} from "@/lib/hcm";
import { serializeError, isAppError, getStatusCode, AppError, ErrorCode } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createJobSchema = z.object({
  title: z.string().min(1, "Job title is required").max(200),
  description: z.string().min(1, "Description is required"),
  requirements: z.string().optional().nullable(),
  responsibilities: z.string().optional().nullable(),
  departmentId: z.string().min(1).optional().nullable(),
  designationId: z.string().min(1).optional().nullable(),
  branchId: z.string().min(1).optional().nullable(),
  employmentType: z.enum(["full_time", "part_time", "contract", "intern"]).default("full_time"),
  experienceLevel: z.string().max(50).optional().nullable(),
  minSalaryCents: z.number().int().min(0).optional().nullable(),
  maxSalaryCents: z.number().int().min(0).optional().nullable(),
  salaryCurrency: z.string().max(3).optional(),
  location: z.string().max(150).optional().nullable(),
  isRemote: z.boolean().optional().default(false),
  status: z.enum(["draft", "published", "closed", "filled"]).optional().default("draft"),
  openings: z.number().int().min(1).optional().default(1),
  applicationDeadline: z.string().datetime().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const { organizationId } = await requireHcmAccess("hcm:recruitment:read");
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || "";
    const q = searchParams.get("q") || "";

    const where: any = { organizationId };
    if (status && status !== "all") where.status = status;
    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { location: { contains: q, mode: "insensitive" } },
      ];
    }

    const jobs = await prisma.jobPosting.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        department: { select: { id: true, name: true } },
        designation: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
        _count: { select: { applications: true } },
      },
    });

    return NextResponse.json({ jobs });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch job postings" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:recruitment:create");
    const body = await req.json();
    const validation = createJobSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const data = validation.data;
    if (data.minSalaryCents != null && data.maxSalaryCents != null && data.minSalaryCents > data.maxSalaryCents) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Minimum salary cannot exceed maximum salary" },
        { status: 400 }
      );
    }

    await Promise.all([
      assertSameOrgEntity("department", data.departmentId, organizationId, "Department"),
      assertSameOrgEntity("designation", data.designationId, organizationId, "Designation"),
      assertSameOrgEntity("branch", data.branchId, organizationId, "Branch"),
    ]);

    let creator = await resolveCurrentEmployee(organizationId, admin);
    if (!creator) {
      creator = await prisma.employee.findFirst({ where: { organizationId }, orderBy: { createdAt: "asc" } });
    }
    if (!creator) {
      throw new AppError("At least one employee record is required in the organization to create a job posting", {
        statusCode: 400,
        code: ErrorCode.VALIDATION_ERROR,
      });
    }

    const currency = data.salaryCurrency || (await getOrganizationCurrency(organizationId));

    const job = await prisma.jobPosting.create({
      data: {
        organizationId,
        title: data.title.trim(),
        description: data.description,
        requirements: data.requirements || null,
        responsibilities: data.responsibilities || null,
        departmentId: data.departmentId || null,
        designationId: data.designationId || null,
        branchId: data.branchId || null,
        employmentType: data.employmentType,
        experienceLevel: data.experienceLevel || null,
        minSalaryCents: data.minSalaryCents ?? null,
        maxSalaryCents: data.maxSalaryCents ?? null,
        salaryCurrency: currency,
        location: data.location || null,
        isRemote: data.isRemote,
        status: data.status,
        openings: data.openings,
        applicationDeadline: data.applicationDeadline ? new Date(data.applicationDeadline) : null,
        publishedAt: data.status === "published" ? new Date() : null,
        createdById: creator.id,
      },
      include: {
        department: { select: { id: true, name: true } },
        designation: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
        _count: { select: { applications: true } },
      },
    });

    await logHcmAudit(organizationId, admin.id, "job_posting.created", "JobPosting", job.id, { title: job.title });
    return NextResponse.json({ job }, { status: 201 });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: error.message || "Failed to create job posting" }, { status: 500 });
  }
}
