// app/api/core/workflows/[id]/route.ts
// Individual workflow operations

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getCurrentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError, NotFoundError } from "@/lib/errors";

export const dynamic = "force-dynamic";

const updateWorkflowSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  triggerType: z.enum(["event", "schedule", "manual"]).optional(),
  triggerConfig: z.record(z.string(), z.any()).optional(),
  agentId: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
});

/**
 * GET /api/core/workflows/[id]
 * Get workflow details
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }

    const tenantContext = await (await import("@/lib/tenant")).resolveTenantContext(admin.id);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }

    const { id } = await params;

    const workflow = await prisma.workflow.findUnique({
      where: { id, organizationId: tenantContext.organizationId },
      include: {
        agent: { select: { id: true, name: true } },
        steps: { orderBy: { order: "asc" } },
        _count: { select: { runs: true } },
      },
    });

    if (!workflow) {
      throw new NotFoundError("Workflow", id);
    }

    return NextResponse.json({ workflow });
  } catch (error: any) {
    console.error("Get workflow error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch workflow" }, { status: 500 });
  }
}

/**
 * PUT /api/core/workflows/[id]
 * Update workflow
 */
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const tenantContext = await (await import("@/lib/tenant")).resolveTenantContext(admin.id);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const validation = updateWorkflowSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const workflow = await prisma.workflow.findUnique({
      where: { id, organizationId: tenantContext.organizationId },
    });
    if (!workflow) {
      throw new NotFoundError("Workflow", id);
    }

    const updateData: any = { ...validation.data };
    if (validation.data.agentId === null) {
      updateData.agentId = null;
    } else if (validation.data.agentId === undefined) {
      delete updateData.agentId;
    }

    const updated = await prisma.workflow.update({
      where: { id },
      data: updateData,
      include: {
        agent: { select: { id: true, name: true } },
        steps: { orderBy: { order: "asc" } },
      },
    });

    return NextResponse.json({ workflow: updated });
  } catch (error: any) {
    console.error("Update workflow error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to update workflow" }, { status: 500 });
  }
}

/**
 * DELETE /api/core/workflows/[id]
 * Delete workflow
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const tenantContext = await (await import("@/lib/tenant")).resolveTenantContext(admin.id);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }

    const { id } = await params;

    const workflow = await prisma.workflow.findUnique({
      where: { id, organizationId: tenantContext.organizationId },
    });
    if (!workflow) {
      throw new NotFoundError("Workflow", id);
    }

    await prisma.workflow.delete({ where: { id } });

    return NextResponse.json({ success: true, message: "Workflow deleted" });
  } catch (error: any) {
    console.error("Delete workflow error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to delete workflow" }, { status: 500 });
  }
}
