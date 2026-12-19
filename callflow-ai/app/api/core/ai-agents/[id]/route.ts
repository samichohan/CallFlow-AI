// app/api/core/ai-agents/[id]/route.ts
// Individual AI Agent operations

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getCurrentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError, NotFoundError } from "@/lib/errors";

export const dynamic = "force-dynamic";

const updateAgentSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  instructions: z.string().min(1).optional(),
  modelId: z.string().min(1).optional(),
  tools: z.array(z.string()).optional(),
  voiceConfig: z.record(z.string(), z.any()).optional(),
  isActive: z.boolean().optional(),
  isDefault: z.boolean().optional(),
});

/**
 * GET /api/core/ai-agents/[id]
 * Get AI agent details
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

    const agent = await prisma.aIAgent.findUnique({
      where: { id, organizationId: tenantContext.organizationId },
      include: { model: true },
    });

    if (!agent) {
      throw new NotFoundError("AI Agent", id);
    }

    return NextResponse.json({ agent });
  } catch (error: any) {
    console.error("Get AI agent error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch AI agent" }, { status: 500 });
  }
}

/**
 * PUT /api/core/ai-agents/[id]
 * Update AI agent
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
    const validation = updateAgentSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const agent = await prisma.aIAgent.findUnique({
      where: { id, organizationId: tenantContext.organizationId },
    });
    if (!agent) {
      throw new NotFoundError("AI Agent", id);
    }

    // If setting as default, unset other defaults
    if (validation.data.isDefault) {
      await prisma.aIAgent.updateMany({
        where: { organizationId: tenantContext.organizationId, isDefault: true },
        data: { isDefault: false },
      });
    }

    const updated = await prisma.aIAgent.update({
      where: { id },
      data: validation.data,
      include: { model: true },
    });

    return NextResponse.json({ agent: updated });
  } catch (error: any) {
    console.error("Update AI agent error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to update AI agent" }, { status: 500 });
  }
}

/**
 * DELETE /api/core/ai-agents/[id]
 * Delete AI agent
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

    const agent = await prisma.aIAgent.findUnique({
      where: { id, organizationId: tenantContext.organizationId },
    });
    if (!agent) {
      throw new NotFoundError("AI Agent", id);
    }

    await prisma.aIAgent.delete({ where: { id } });

    return NextResponse.json({ success: true, message: "AI agent deleted" });
  } catch (error: any) {
    console.error("Delete AI agent error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to delete AI agent" }, { status: 500 });
  }
}
