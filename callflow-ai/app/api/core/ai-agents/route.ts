// app/api/core/ai-agents/route.ts
// AI Agent management

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getCurrentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminCanAccessOrganization, adminToTenantContext } from "@/lib/auth-helpers";
import { enforceModuleAccess } from "@/lib/entitlements";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError, NotFoundError } from "@/lib/errors";

export const dynamic = "force-dynamic";

const createAgentSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  instructions: z.string().min(1, "Instructions are required"),
  modelId: z.string().min(1, "Model ID is required"),
  tools: z.array(z.string()).default([]),
  voiceConfig: z.any().optional(),
  isDefault: z.boolean().default(false),
});

/**
 * GET /api/core/ai-agents
 * List AI agents for organization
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

    const agents = await prisma.aIAgent.findMany({
      where: { organizationId: tenantContext.organizationId },
      include: { model: true },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ agents });
  } catch (error: any) {
    console.error("Get AI agents error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch AI agents" }, { status: 500 });
  }
}

/**
 * POST /api/core/ai-agents
 * Create a new AI agent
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
    const validation = createAgentSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { name, description, instructions, modelId, tools, voiceConfig, isDefault } = validation.data;
    const voiceConfigTyped = voiceConfig as any;

    // Verify model belongs to org
    const model = await prisma.aIModel.findUnique({
      where: { id: modelId, organizationId: tenantContext.organizationId },
    });
    if (!model) {
      throw new NotFoundError("AI Model", modelId);
    }

    // If setting as default, unset other defaults
    if (isDefault) {
      await prisma.aIAgent.updateMany({
        where: { organizationId: tenantContext.organizationId, isDefault: true },
        data: { isDefault: false },
      });
    }

    const agent = await prisma.aIAgent.create({
      data: {
        name,
        description,
        instructions,
        modelId,
        tools,
        voiceConfig: voiceConfigTyped as any,
        isDefault,
        organizationId: tenantContext.organizationId,
      },
      include: { model: true },
    });

    return NextResponse.json({ agent }, { status: 201 });
  } catch (error: any) {
    console.error("Create AI agent error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create AI agent" }, { status: 500 });
  }
}