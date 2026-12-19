// app/api/pipelines/route.ts
// Pipeline management — list and create pipelines (tenant-scoped)

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { enforceModuleAccess } from "@/lib/entitlements";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

const createPipelineSchema = z.object({
  name: z.string().min(1, "Pipeline name is required"),
  isDefault: z.boolean().default(false),
});

/**
 * GET /api/pipelines
 * List pipelines for the organization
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
    const entitlement = await enforceModuleAccess(tenantContext, "crm");
    if (!entitlement.allowed) {
      return NextResponse.json({ error: "FORBIDDEN", message: entitlement.reason || "CRM module not enabled" }, { status: 403 });
    }

    const pipelines = await prisma.pipeline.findMany({
      where: { organizationId: tenantContext.organizationId },
      include: {
        stages: {
          orderBy: { order: "asc" },
          include: {
            deals: {
              orderBy: { updatedAt: "desc" },
              include: {
                customer: { select: { id: true, fullName: true, phone: true } },
                stage: { select: { id: true, name: true, isWon: true, isClosed: true } },
              },
            },
          },
        },
        _count: { select: { deals: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ pipelines });
  } catch (error: any) {
    console.error("Get pipelines error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch pipelines" }, { status: 500 });
  }
}

/**
 * POST /api/pipelines
 * Create a new pipeline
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
    const entitlement = await enforceModuleAccess(tenantContext, "crm");
    if (!entitlement.allowed) {
      return NextResponse.json({ error: "FORBIDDEN", message: entitlement.reason || "CRM module not enabled" }, { status: 403 });
    }

    const body = await req.json();
    const validation = createPipelineSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { name, isDefault } = validation.data;

    // If setting as default, unset other defaults
    if (isDefault) {
      await prisma.pipeline.updateMany({
        where: { organizationId: tenantContext.organizationId, isDefault: true },
        data: { isDefault: false },
      });
    }

    const pipeline = await prisma.pipeline.create({
      data: {
        name,
        organizationId: tenantContext.organizationId,
        isDefault,
      },
      include: {
        stages: { orderBy: { order: "asc" } },
      },
    });

    return NextResponse.json({ pipeline }, { status: 201 });
  } catch (error: any) {
    console.error("Create pipeline error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create pipeline" }, { status: 500 });
  }
}
