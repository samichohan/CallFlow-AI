// app/api/hcm/performance/reviews/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, assertSameOrgEntity, logHcmAudit } from "@/lib/hcm";
import { serializeError, isAppError, getStatusCode, NotFoundError } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createReviewSchema = z.object({
  employeeId: z.string().min(1),
  reviewerId: z.string().min(1),
  reviewCycle: z.string().min(1).max(80),
  reviewType: z.enum(["self", "manager", "peer", "360"]),
  overallRating: z.number().min(1).max(5).optional().nullable(),
  comments: z.string().optional().nullable(),
  strengths: z.string().optional().nullable(),
  improvements: z.string().optional().nullable(),
  goalId: z.string().min(1).optional().nullable(),
});

const updateReviewSchema = z.object({
  id: z.string().min(1),
  overallRating: z.number().min(1).max(5).optional().nullable(),
  comments: z.string().optional().nullable(),
  strengths: z.string().optional().nullable(),
  improvements: z.string().optional().nullable(),
  status: z.enum(["draft", "submitted", "acknowledged", "finalized"]).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { organizationId } = await requireHcmAccess("hcm:performance:read");
    const { searchParams } = new URL(req.url);
    const employeeId = searchParams.get("employeeId") || "";

    const where: any = { organizationId };
    if (employeeId) where.employeeId = employeeId;

    const reviews = await prisma.performanceReview.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
        reviewer: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
        goal: { select: { id: true, title: true } },
      },
    });
    return NextResponse.json({ reviews });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch performance reviews" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:performance:create");
    const body = await req.json();
    const validation = createReviewSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const data = validation.data;
    await Promise.all([
      assertSameOrgEntity("employee", data.employeeId, organizationId, "Employee"),
      assertSameOrgEntity("employee", data.reviewerId, organizationId, "Reviewer"),
    ]);

    const review = await prisma.performanceReview.create({
      data: {
        organizationId,
        employeeId: data.employeeId,
        reviewerId: data.reviewerId,
        reviewCycle: data.reviewCycle.trim(),
        reviewType: data.reviewType,
        overallRating: data.overallRating ?? null,
        comments: data.comments || null,
        strengths: data.strengths || null,
        improvements: data.improvements || null,
        goalId: data.goalId || null,
      },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true } },
        reviewer: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    await logHcmAudit(organizationId, admin.id, "performance_review.created", "PerformanceReview", review.id, {
      employeeId: data.employeeId,
      reviewCycle: data.reviewCycle,
    });
    return NextResponse.json({ review }, { status: 201 });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create review" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:performance:update");
    const body = await req.json();
    const validation = updateReviewSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { id, ...updates } = validation.data;
    const existing = await prisma.performanceReview.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundError("PerformanceReview", id);

    const review = await prisma.performanceReview.update({
      where: { id },
      data: {
        ...updates,
        ...(updates.status === "submitted" && !existing.submittedAt ? { submittedAt: new Date() } : {}),
        ...(updates.status === "acknowledged" && !existing.acknowledgedAt ? { acknowledgedAt: new Date() } : {}),
      },
    });

    await logHcmAudit(organizationId, admin.id, "performance_review.updated", "PerformanceReview", id, updates);
    return NextResponse.json({ review });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to update review" }, { status: 500 });
  }
}
