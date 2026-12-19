// app/api/core/workflows/route.ts
// Workflow management

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getCurrentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminCanAccessOrganization, adminToTenantContext } from "@/lib/auth-helpers";
import { enforceModuleAccess } from "@/lib/entitlements";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError, NotFoundError } from "@/lib/errors";

export const dynamic = "force-dynamic";

const createWorkflowSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  triggerType: z.enum(["event", "schedule", "manual"]),
  triggerConfig: z.any(),
  agentId: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
});

/**
 * GET /api/core/workflows
 * List workflows for organization
 */
export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }

    const tenantContext = await adminToTenantContext(admin as any);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }
    const entitlement = await enforceModuleAccess(tenantContext, "automation");
    if (!entitlement.allowed) {
      return NextResponse.json({ error: "FORBIDDEN", message: entitlement.reason || "Automation module not enabled" }, { status: 403 });
    }

    const workflows = await prisma.workflow.findMany({
      where: { organizationId: tenantContext.organizationId },
      include: {
        agent: { select: { id: true, name: true } },
        steps: { orderBy: { order: "asc" } },
        _count: { select: { runs: true } },
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({ workflows });
  } catch (error: any) {
    console.error("Get workflows error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch workflows" }, { status: 500 });
  }
}

/**
 * POST /api/core/workflows
 * Create a new workflow
 */
export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const tenantContext = await adminToTenantContext(admin as any);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }
    const entitlement = await enforceModuleAccess(tenantContext, "automation");
    if (!entitlement.allowed) {
      return NextResponse.json({ error: "FORBIDDEN", message: entitlement.reason || "Automation module not enabled" }, { status: 403 });
    }

    const body = await req.json();
    const validation = createWorkflowSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { name, description, triggerType, triggerConfig, agentId, isActive } = validation.data;
  const triggerConfigTyped = triggerConfig as any;

    // Verify agent belongs to org if provided
    if (agentId) {
      const agent = await prisma.aIAgent.findUnique({
        where: { id: agentId, organizationId: tenantContext.organizationId },
      });
      if (!agent) {
        throw new NotFoundError("AI Agent", agentId);
      }
    }

    const workflow = await prisma.workflow.create({
      data: {
        name,
        description,
        triggerType,
        triggerConfig: triggerConfig as any,
        agentId,
        isActive,
        organizationId: tenantContext.organizationId,
      },
      include: {
        agent: { select: { id: true, name: true } },
        steps: true,
      },
    });

    return NextResponse.json({ workflow }, { status: 201 });
  } catch (error: any) {
    console.error("Create workflow error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create workflow" }, { status: 500 });
  }
}