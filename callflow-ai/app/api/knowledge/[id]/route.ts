// app/api/knowledge/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { enforceModuleAccess } from "@/lib/entitlements";

export const dynamic = "force-dynamic";

async function authorizeKnowledge(req: NextRequest) {
  const admin = await getCurrentAdmin(req);
  if (!admin) {
    return { error: NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 }) };
  }
  const tenantContext = await resolveTenantContext(admin.id);
  if (!tenantContext.organizationId) {
    return { error: NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 }) };
  }
  const entitlement = await enforceModuleAccess(tenantContext, "knowledge");
  if (!entitlement.allowed) {
    return { error: NextResponse.json({ error: "FORBIDDEN", message: entitlement.reason || "Knowledge module not enabled" }, { status: 403 }) };
  }
  return { organizationId: tenantContext.organizationId };
}

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await authorizeKnowledge(req);
    if (auth.error) return auth.error;

    const item = await prisma.knowledgeBase.findFirst({
      where: { id: params.id, organizationId: auth.organizationId },
    });

    if (!item) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    return NextResponse.json(item);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch item" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await authorizeKnowledge(req);
    if (auth.error) return auth.error;

    const existing = await prisma.knowledgeBase.findFirst({
      where: { id: params.id, organizationId: auth.organizationId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    const body = await req.json();
    const { title, content, category, tags, isActive } = body;

    const updated = await prisma.knowledgeBase.update({
      where: { id: params.id },
      data: {
        ...(title && { title }),
        ...(content && { content }),
        ...(category && { category }),
        ...(tags !== undefined && { tags }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
      },
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update item" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await authorizeKnowledge(req);
    if (auth.error) return auth.error;

    const existing = await prisma.knowledgeBase.findFirst({
      where: { id: params.id, organizationId: auth.organizationId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    await prisma.knowledgeBase.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to delete item" }, { status: 500 });
  }
}
