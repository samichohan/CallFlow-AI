// app/api/leads/route.ts
// Lead management — list and create leads (tenant-scoped)

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { enforceModuleAccess } from "@/lib/entitlements";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

const createLeadSchema = z.object({
  fullName: z.string().min(1, "Lead name is required"),
  phone: z.string().min(1, "Phone is required"),
  email: z.string().email().optional().nullable(),
  company: z.string().optional().nullable(),
  source: z.string().optional().nullable(),
  status: z.enum(["new", "contacted", "qualified", "unqualified", "converted", "lost"]).default("new"),
  score: z.number().int().min(0).max(100).default(0),
  assignedToId: z.string().optional().nullable(),
});

/**
 * GET /api/leads
 * List leads for the organization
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
    const status = searchParams.get("status") || "";
    const assignedTo = searchParams.get("assignedTo") || "";

    const where: any = {
      organizationId: tenantContext.organizationId,
    };

    if (status && status !== "all") where.status = status;
    if (assignedTo) where.assignedToId = assignedTo;
    if (search) {
      where.OR = [
        { fullName: { contains: search } },
        { phone: { contains: search } },
        { email: { contains: search } },
        { company: { contains: search } },
      ];
    }

    const leads = await prisma.lead.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        activities: true,
        deal: true,
      },
    });

    return NextResponse.json({ leads });
  } catch (error: any) {
    console.error("Get leads error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch leads" }, { status: 500 });
  }
}

/**
 * POST /api/leads
 * Create a new lead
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
    const validation = createLeadSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { fullName, phone, email, company, source, status, score, assignedToId } = validation.data;

    const existing = await prisma.lead.findFirst({
      where: { organizationId: tenantContext.organizationId, phone },
    });
    if (existing) {
      return NextResponse.json(
        { error: "DUPLICATE_RECORD", message: "A lead with this phone number already exists" },
        { status: 409 }
      );
    }

    const lead = await prisma.lead.create({
      data: {
        fullName,
        phone,
        email: email ?? null,
        company: company ?? null,
        source: source ?? null,
        status,
        score,
        organizationId: tenantContext.organizationId,
        ...(assignedToId && { assignedToId }),
      },
      include: {
        assignee: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ lead }, { status: 201 });
  } catch (error: any) {
    console.error("Create lead error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create lead" }, { status: 500 });
  }
}
