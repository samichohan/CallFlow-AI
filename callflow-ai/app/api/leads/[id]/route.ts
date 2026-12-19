// app/api/leads/[id]/route.ts
// Individual lead operations — get, update, delete, convert

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, NotFoundError } from "@/lib/errors";

export const dynamic = "force-dynamic";

const updateLeadSchema = z.object({
  fullName: z.string().min(1).optional(),
  phone: z.string().min(1).optional(),
  email: z.string().email().optional().nullable(),
  company: z.string().optional().nullable(),
  source: z.string().optional().nullable(),
  status: z.enum(["new", "contacted", "qualified", "unqualified", "converted", "lost"]).optional(),
  score: z.number().int().min(0).max(100).optional(),
  assignedToId: z.string().optional().nullable(),
});

/**
 * GET /api/leads/[id]
 * Get lead details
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

    const tenantContext = await resolveTenantContext(admin.id);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }

    const { id } = await params;

    const lead = await prisma.lead.findUnique({
      where: { id, organizationId: tenantContext.organizationId },
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        activities: {
          orderBy: { createdAt: "desc" },
          include: { user: { select: { name: true, email: true } } },
        },
        deal: true,
      },
    });

    if (!lead) {
      throw new NotFoundError("Lead", id);
    }

    return NextResponse.json({ lead });
  } catch (error: any) {
    console.error("Get lead error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch lead" }, { status: 500 });
  }
}

/**
 * PUT /api/leads/[id]
 * Update lead
 */
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }

    const tenantContext = await resolveTenantContext(admin.id);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const validation = updateLeadSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const lead = await prisma.lead.findUnique({
      where: { id, organizationId: tenantContext.organizationId },
    });
    if (!lead) {
      throw new NotFoundError("Lead", id);
    }

    const data: any = { ...validation.data };
    if (validation.data.status === "converted") {
      data.convertedAt = new Date();
    }

    const updated = await prisma.lead.update({
      where: { id },
      data,
      include: {
        assignee: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ lead: updated });
  } catch (error: any) {
    console.error("Update lead error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to update lead" }, { status: 500 });
  }
}

/**
 * DELETE /api/leads/[id]
 * Delete lead
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }

    const tenantContext = await resolveTenantContext(admin.id);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }

    const { id } = await params;

    const lead = await prisma.lead.findUnique({
      where: { id, organizationId: tenantContext.organizationId },
    });
    if (!lead) {
      throw new NotFoundError("Lead", id);
    }

    await prisma.lead.delete({ where: { id } });

    return NextResponse.json({ success: true, message: "Lead deleted" });
  } catch (error: any) {
    console.error("Delete lead error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to delete lead" }, { status: 500 });
  }
}
