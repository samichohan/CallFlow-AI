// app/api/auth/switch-org/route.ts
// Lists user's accessible organizations and switches the active organization on the session

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin(req);
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }

    const tenant = await resolveTenantContext(admin.id);

    if (admin.role === "super_admin") {
      const orgs = await prisma.organization.findMany({
        select: { id: true, name: true, slug: true, status: true },
        orderBy: { createdAt: "asc" },
      });
      return NextResponse.json({
        activeOrganizationId: tenant.organizationId,
        organizations: orgs.map((o) => ({ ...o, role: "super_admin" })),
      });
    }

    const memberships = await prisma.organizationMember.findMany({
      where: { userId: tenant.userId || admin.id, status: "active" },
      include: {
        organization: { select: { id: true, name: true, slug: true, status: true } },
        role: { select: { name: true } },
      },
      orderBy: { joinedAt: "asc" },
    });

    return NextResponse.json({
      activeOrganizationId: tenant.organizationId,
      organizations: memberships.map((m) => ({
        id: m.organization.id,
        name: m.organization.name,
        slug: m.organization.slug,
        status: m.organization.status,
        role: m.role.name,
      })),
    });
  } catch (err: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Failed to list organizations" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin(req);
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }

    const body = await req.json();
    const organizationId = typeof body?.organizationId === "string" ? body.organizationId.trim() : "";
    if (!organizationId) {
      return NextResponse.json({ error: "ORG_REQUIRED", message: "organizationId is required" }, { status: 400 });
    }

    if (admin.role !== "super_admin") {
      const membership = await prisma.organizationMember.findFirst({
        where: { userId: admin.id, organizationId, status: "active" },
      });
      if (!membership) {
        return NextResponse.json({ error: "FORBIDDEN", message: "You do not belong to this organization" }, { status: 403 });
      }
    } else {
      const org = await prisma.organization.findUnique({ where: { id: organizationId } });
      if (!org) {
        return NextResponse.json({ error: "NOT_FOUND", message: "Organization not found" }, { status: 404 });
      }
    }

    const token = req.cookies.get("callflow_admin_session")?.value;
    if (token) {
      await prisma.userSession.updateMany({ where: { token }, data: { activeOrganizationId: organizationId } });
      await prisma.adminSession.updateMany({ where: { token }, data: { activeOrganizationId: organizationId } });
    }

    return NextResponse.json({ success: true, activeOrganizationId: organizationId });
  } catch (err: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Failed to switch organization" }, { status: 500 });
  }
}
