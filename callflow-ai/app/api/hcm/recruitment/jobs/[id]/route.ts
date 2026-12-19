// app/api/hcm/recruitment/jobs/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, assertSameOrgEntity, logHcmAudit } from "@/lib/hcm";
import { serializeError, isAppError, getStatusCode, NotFoundError } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const updateJobSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().min(1).optional(),
  requirements: z.string().optional().nullable(),
  responsibilities: z.string().optional().nullable(),
  departmentId: z.string().min(1).optional().nullable(),
  designationId: z.string().min(1).optional().nullable(),
  branchId: z.string().min(1).optional().nullable(),
  employmentType: z.enum(["full_time", "part_time", "contract", "intern"]).optional(),
  experienceLevel: z.string().max(50).optional().nullable(),
  minSalaryCents: z.number().int().min(0).optional().nullable(),
  maxSalaryCents: z.number().int().min(0).optional().nullable(),
  location: z.string().max(150).optional().nullable(),
  isRemote: z.boolean().optional(),
  status: z.enum(["draft", "published", "closed", "filled"]).optional(),
  openings: z.number().int().min(1).optional(),
  applicationDeadline: z.string().datetime().optional().nullable(),
});

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { organizationId } = await requireHcmAccess("hcm:recruitment:read");
    const { id } = await params;

    const job = await prisma.jobPosting.findFirst({
      where: { id, organizationId },
      include: {
        department: { select: { id: true, name: true } },
        designation: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
        applications: { orderBy: { appliedAt: "desc" } },
      },
    });
    if (!job) throw new NotFoundError("JobPosting", id);

    return NextResponse.json({ job });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch job posting" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:recruitment:update");
    const { id } = await params;
    const existing = await prisma.jobPosting.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundError("JobPosting", id);

    const body = await req.json();
    const validation = updateJobSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const data = validation.data;
    await Promise.all([
      assertSameOrgEntity("department", data.departmentId, organizationId, "Department"),
      assertSameOrgEntity("designation", data.designationId, organizationId, "Designation"),
      assertSameOrgEntity("branch", data.branchId, organizationId, "Branch"),
    ]);

    const job = await prisma.jobPosting.update({
      where: { id },
      data: {
        ...data,
        ...(data.applicationDeadline !== undefined && {
          applicationDeadline: data.applicationDeadline ? new Date(data.applicationDeadline) : null,
        }),
        ...(data.status === "published" && !existing.publishedAt ? { publishedAt: new Date() } : {}),
      },
    });

    await logHcmAudit(organizationId, admin.id, "job_posting.updated", "JobPosting", job.id, data);
    return NextResponse.json({ job });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to update job posting" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:recruitment:delete");
    const { id } = await params;
    const existing = await prisma.jobPosting.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundError("JobPosting", id);

    await prisma.jobPosting.delete({ where: { id } });
    await logHcmAudit(organizationId, admin.id, "job_posting.deleted", "JobPosting", id, { title: existing.title });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to delete job posting" }, { status: 500 });
  }
}
