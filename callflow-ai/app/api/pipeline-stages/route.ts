// app/api/pipeline-stages/route.ts
// Pipeline stage management — list and create stages

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, NotFoundError } from "@/lib/errors";

export const dynamic = "force-dynamic";

const createStageSchema = z.object({
  pipelineId: z.string().min(1, "Pipeline ID is required"),
  name: z.string().min(1, "Stage name is required"),
  order: z.number().int().optional(),
  probability: z.number().int().min(0).max(100).default(0),
  isClosed: z.boolean().default(false),
  isWon: z.boolean().default(false),
  color: z.string().optional().nullable(),
});

/**
 * GET /api/pipeline-stages
 * List stages for a pipeline (query: pipelineId)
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
    const pipelineId = searchParams.get("pipelineId");

    const where: any = {};
    if (pipelineId) {
      where.pipelineId = pipelineId;
      // Verify pipeline belongs to org
      const pipeline = await prisma.pipeline.findUnique({
        where: { id: pipelineId, organizationId: tenantContext.organizationId },
      });
      if (!pipeline) {
        throw new NotFoundError("Pipeline", pipelineId);
      }
    } else {
      // Get all stages for pipelines in this org
      const pipelines = await prisma.pipeline.findMany({
        where: { organizationId: tenantContext.organizationId },
        select: { id: true },
      });
      where.pipelineId = { in: pipelines.map((p) => p.id) };
    }

    const stages = await prisma.pipelineStage.findMany({
      where,
      orderBy: { order: "asc" },
    });

    return NextResponse.json({ stages });
  } catch (error: any) {
    console.error("Get stages error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch stages" }, { status: 500 });
  }
}

/**
 * POST /api/pipeline-stages
 * Create a new stage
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
    const validation = createStageSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { pipelineId, name, order, probability, isClosed, isWon, color } = validation.data;

    // Verify pipeline belongs to org
    const pipeline = await prisma.pipeline.findUnique({
      where: { id: pipelineId, organizationId: tenantContext.organizationId },
    });
    if (!pipeline) {
      throw new NotFoundError("Pipeline", pipelineId);
    }

    const maxOrder = await prisma.pipelineStage.aggregate({
      where: { pipelineId },
      _max: { order: true },
    });
    const stageOrder = order !== undefined ? order : (maxOrder._max.order || 0) + 1;

    const stage = await prisma.pipelineStage.create({
      data: {
        pipelineId,
        name,
        order: stageOrder,
        probability,
        isClosed,
        isWon,
        color: color ?? null,
      },
    });

    return NextResponse.json({ stage }, { status: 201 });
  } catch (error: any) {
    console.error("Create stage error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create stage" }, { status: 500 });
  }
}
