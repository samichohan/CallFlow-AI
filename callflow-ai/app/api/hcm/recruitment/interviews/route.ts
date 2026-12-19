// app/api/hcm/recruitment/interviews/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, assertSameOrgEntity, logHcmAudit } from "@/lib/hcm";
import { serializeError, isAppError, getStatusCode, NotFoundError } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createInterviewSchema = z.object({
  applicationId: z.string().min(1),
  interviewerId: z.string().min(1),
  interviewType: z.enum(["phone", "video", "in_person", "technical", "behavioral", "final"]),
  scheduledAt: z.string().datetime(),
  durationMin: z.number().int().min(5).max(480).optional().default(45),
});

const updateInterviewSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["scheduled", "completed", "cancelled", "rescheduled", "no_show"]).optional(),
  feedback: z.string().optional().nullable(),
  rating: z.number().int().min(1).max(5).optional().nullable(),
  recommendation: z.enum(["hire", "no_hire", "maybe", "strong_hire", "strong_no_hire"]).optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const { organizationId } = await requireHcmAccess("hcm:recruitment:read");
    const { searchParams } = new URL(req.url);
    const applicationId = searchParams.get("applicationId") || "";

    const where: any = { organizationId };
    if (applicationId) where.applicationId = applicationId;

    const interviews = await prisma.interview.findMany({
      where,
      orderBy: { scheduledAt: "desc" },
      include: {
        application: {
          select: {
            id: true,
            candidateName: true,
            candidateEmail: true,
            jobPosting: { select: { id: true, title: true } },
          },
        },
        interviewer: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
      },
    });

    return NextResponse.json({ interviews });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch interviews" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:recruitment:create");
    const body = await req.json();
    const validation = createInterviewSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const data = validation.data;
    await Promise.all([
      assertSameOrgEntity("jobApplication", data.applicationId, organizationId, "JobApplication"),
      assertSameOrgEntity("employee", data.interviewerId, organizationId, "Interviewer"),
    ]);

    const interview = await prisma.interview.create({
      data: {
        organizationId,
        applicationId: data.applicationId,
        interviewerId: data.interviewerId,
        interviewType: data.interviewType,
        scheduledAt: new Date(data.scheduledAt),
        durationMin: data.durationMin,
      },
      include: {
        interviewer: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    await logHcmAudit(organizationId, admin.id, "interview.scheduled", "Interview", interview.id, {
      applicationId: data.applicationId,
      interviewerId: data.interviewerId,
    });
    return NextResponse.json({ interview }, { status: 201 });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to schedule interview" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:recruitment:update");
    const body = await req.json();
    const validation = updateInterviewSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { id, ...updates } = validation.data;
    const existing = await prisma.interview.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundError("Interview", id);

    const interview = await prisma.interview.update({
      where: { id },
      data: updates,
    });

    await logHcmAudit(organizationId, admin.id, "interview.updated", "Interview", id, updates);
    return NextResponse.json({ interview });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to update interview" }, { status: 500 });
  }
}
