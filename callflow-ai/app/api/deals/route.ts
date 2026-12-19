// app/api/deals/route.ts
// Deal management — list and create deals (tenant-scoped)

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { enforceModuleAccess } from "@/lib/entitlements";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, NotFoundError } from "@/lib/errors";

export const dynamic = "force-dynamic";

const createDealSchema = z.object({
  name: z.string().min(1, "Deal name is required"),
  pipelineId: z.string().min(1, "Pipeline ID is required"),
  stageId: z.string().min(1, "Stage ID is required"),
  customerId: z.string().optional().nullable(),
  leadId: z.string().optional().nullable(),
  value: z.number().min(0).default(0),
  probability: z.number().int().min(0).max(100).default(0),
  expectedCloseDate: z.string().datetime().optional().nullable(),
  assignedToId: z.string().optional().nullable(),
});

/**
 * GET /api/deals
 * List deals for the organization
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

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const stageId = searchParams.get("stageId") || "";
    const pipelineId = searchParams.get("pipelineId") || "";

    const where: any = {
      organizationId: tenantContext.organizationId,
    };

    if (stageId) where.stageId = stageId;
    if (pipelineId) where.pipelineId = pipelineId;
    if (search) {
      where.OR = [
        { name: { contains: search } },
      ];
    }

    const deals = await prisma.deal.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      include: {
        pipeline: { select: { id: true, name: true } },
        stage: { select: { id: true, name: true, isWon: true, isClosed: true } },
        customer: { select: { id: true, fullName: true, phone: true } },
        lead: { select: { id: true, fullName: true } },
        assignee: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ deals });
  } catch (error: any) {
    console.error("Get deals error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch deals" }, { status: 500 });
  }
}

/**
 * POST /api/deals
 * Create a new deal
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
    const validation = createDealSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const {
      name, pipelineId, stageId, customerId, leadId, value, probability,
      expectedCloseDate, assignedToId,
    } = validation.data;

    // Verify pipeline and stage belong to org
    const pipeline = await prisma.pipeline.findUnique({
      where: { id: pipelineId, organizationId: tenantContext.organizationId },
    });
    if (!pipeline) {
      return NextResponse.json({ error: "NOT_FOUND", message: "Pipeline not found" }, { status: 404 });
    }

    const stage = await prisma.pipelineStage.findUnique({
      where: { id: stageId, pipelineId },
    });
    if (!stage) {
      return NextResponse.json({ error: "NOT_FOUND", message: "Stage not found" }, { status: 404 });
    }

    const deal = await prisma.deal.create({
      data: {
        name,
        pipelineId,
        stageId,
        ...(customerId && { customerId }),
        ...(leadId && { leadId }),
        value,
        probability,
        ...(expectedCloseDate && { expectedCloseDate: new Date(expectedCloseDate) }),
        organizationId: tenantContext.organizationId,
        ...(assignedToId && { assignedToId }),
      },
      include: {
        pipeline: { select: { id: true, name: true } },
        stage: { select: { id: true, name: true, isWon: true, isClosed: true } },
        customer: { select: { id: true, fullName: true } },
      },
    });

    return NextResponse.json({ deal }, { status: 201 });
  } catch (error: any) {
    console.error("Create deal error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create deal" }, { status: 500 });
  }
}
