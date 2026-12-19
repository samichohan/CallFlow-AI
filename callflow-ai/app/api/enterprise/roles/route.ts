// app/api/enterprise/roles/route.ts
// Custom Organization Roles & RBAC Permissions Management

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin(req);
  if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const tenant = await resolveTenantContext(admin.id);
  if (!tenant.organizationId) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });

  const [roles, permissions] = await Promise.all([
    prisma.role.findMany({
      where: { organizationId: tenant.organizationId },
      include: { permissions: { include: { permission: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.permission.findMany({ orderBy: { key: "asc" } }),
  ]);

  return NextResponse.json({ roles, permissions });
}

export async function POST(req: NextRequest) {
  const admin = await getCurrentAdmin(req);
  if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const tenant = await resolveTenantContext(admin.id);
  if (!tenant.organizationId) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });

  const body = await req.json();
  const name = String(body?.name || "").trim();
  const permissionIds: string[] = Array.isArray(body?.permissionIds) ? body.permissionIds : [];
  if (!name) return NextResponse.json({ error: "VALIDATION_ERROR", message: "Role name required" }, { status: 400 });

  const role = await prisma.role.create({
    data: {
      organizationId: tenant.organizationId,
      name,
      description: body.description || null,
      isSystem: false,
      permissions: {
        create: permissionIds.map((pid) => ({ permissionId: pid })),
      },
    },
    include: { permissions: { include: { permission: true } } },
  });

  return NextResponse.json({ role }, { status: 201 });
}
