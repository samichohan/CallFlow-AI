// app/api/activities/route.ts
// Activity history — list and create activities (tenant-scoped)

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

const createActivitySchema = z.object({
  type: z.enum(["call", "email", "meeting", "note", "task", "ticket", "order", "deal_stage_change"]),
  subject: z.string().min(1, "Subject is required"),
  description: z.string().optional().nullable(),
  entityType: z.string().min(1, "Entity type is required"),
  entityId: z.string().min(1, "Entity ID is required"),
  userId: z.string().optional().nullable(),
});

/**
 * GET /api/activities
 * List activities for the organization
 */
export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }

    const tenantContext = await resolveTenantContext(admin.id);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const entityType = searchParams.get("entityType") || "";
    const entityId = searchParams.get("entityId") || "";
    const type = searchParams.get("type") || "";

    const where: any = {
      organizationId: tenantContext.organizationId,
    };

    if (entityType && entityId) {
      where.entityType = entityType;
      where.entityId = entityId;
    }
    if (type) where.type = type;

    const activities = await prisma.activity.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({ activities });
  } catch (error: any) {
    console.error("Get activities error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch activities" }, { status: 500 });
  }
}

/**
 * POST /api/activities
 * Create a new activity
 */
export async function POST(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }

    const tenantContext = await resolveTenantContext(admin.id);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }

    const body = await req.json();
    const validation = createActivitySchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { type, subject, description, entityType, entityId, userId } = validation.data;

    const activity = await prisma.activity.create({
      data: {
        type,
        subject,
        description: description ?? null,
        entityType,
        entityId,
        ...(userId && { userId }),
        organizationId: tenantContext.organizationId,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ activity }, { status: 201 });
  } catch (error: any) {
    console.error("Create activity error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create activity" }, { status: 500 });
  }
}
