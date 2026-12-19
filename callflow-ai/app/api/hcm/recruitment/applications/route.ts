// app/api/hcm/recruitment/applications/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, assertSameOrgEntity, logHcmAudit } from "@/lib/hcm";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createApplicationSchema = z.object({
  jobPostingId: z.string().min(1),
  candidateName: z.string().min(1).max(150),
  candidateEmail: z.string().email(),
  candidatePhone: z.string().max(30).optional().nullable(),
  resumeUrl: z.string().url().optional().nullable(),
  coverLetter: z.string().optional().nullable(),
  experience: z.number().min(0).optional().nullable(),
  currentSalaryCents: z.number().int().min(0).optional().nullable(),
  expectedSalaryCents: z.number().int().min(0).optional().nullable(),
  source: z.string().max(100).optional().nullable(),
  notes: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const { organizationId } = await requireHcmAccess("hcm:recruitment:read");
    const { searchParams } = new URL(req.url);
    const jobPostingId = searchParams.get("jobPostingId") || "";
    const status = searchParams.get("status") || "";

    const where: any = { organizationId };
    if (jobPostingId) where.jobPostingId = jobPostingId;
    if (status && status !== "all") where.status = status;

    const applications = await prisma.jobApplication.findMany({
      where,
      orderBy: { appliedAt: "desc" },
      include: {
        jobPosting: { select: { id: true, title: true, status: true } },
        interviews: {
          orderBy: { scheduledAt: "desc" },
          include: { interviewer: { select: { id: true, firstName: true, lastName: true } } },
        },
      },
    });

    return NextResponse.json({ applications });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch applications" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:recruitment:create");
    const body = await req.json();
    const validation = createApplicationSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const data = validation.data;
    await assertSameOrgEntity("jobPosting", data.jobPostingId, organizationId, "JobPosting");

    const application = await prisma.jobApplication.create({
      data: {
        organizationId,
        jobPostingId: data.jobPostingId,
        candidateName: data.candidateName.trim(),
        candidateEmail: data.candidateEmail.trim().toLowerCase(),
        candidatePhone: data.candidatePhone || null,
        resumeUrl: data.resumeUrl || null,
        coverLetter: data.coverLetter || null,
        experience: data.experience ?? null,
        currentSalaryCents: data.currentSalaryCents ?? null,
        expectedSalaryCents: data.expectedSalaryCents ?? null,
        source: data.source || "internal",
        notes: data.notes || null,
      },
      include: {
        jobPosting: { select: { id: true, title: true } },
      },
    });

    await logHcmAudit(organizationId, admin.id, "job_application.created", "JobApplication", application.id, {
      jobPostingId: data.jobPostingId,
      candidateEmail: application.candidateEmail,
    });
    return NextResponse.json({ application }, { status: 201 });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create application" }, { status: 500 });
  }
}
