// app/api/core/roles/route.ts
// Role management — list roles and create new roles

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getCurrentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminCanAccessOrganization } from "@/lib/auth-helpers";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError } from "@/lib/errors";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const createRoleSchema = z.object({
  name: z.string().min(1, "Role name is required").max(50),
  description: z.string().optional(),
  organizationId: z.string().optional(), // Null = platform/global role
  permissions: z.array(z.string()).optional().default([]),
});

/**
 * GET /api/core/roles
 * List roles (super_admin sees all, others see their org's roles + global roles)
 */
export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { error: "UNAUTHENTICATED", message: "Not authenticated" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const organizationId = searchParams.get("organizationId");

    let targetOrgId = organizationId;
    if (admin.role !== "super_admin") {
      const membership = await prisma.organizationMember.findFirst({
        where: { userId: admin.id, status: "active" },
      });
      if (!membership) {
        return NextResponse.json({ roles: [] });
      }
      targetOrgId = membership.organizationId;
    }

    const hasAccess =
      admin.role === "super_admin" ||
      (await adminCanAccessOrganization(admin, targetOrgId!));
    if (!hasAccess) {
      return NextResponse.json(
        { error: "FORBIDDEN", message: "Cannot access roles for this organization" },
        { status: 403 }
      );
    }

    const roles = await prisma.role.findMany({
      where: {
        ...(targetOrgId
          ? { OR: [{ organizationId: targetOrgId }, { organizationId: null }] }
          : {}),
      },
      include: {
        permissions: {
          include: { permission: true },
        },
        _count: {
          select: { members: true },
        },
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json({ roles });
  } catch (error: any) {
    console.error("Get roles error:", error);
    if (isAppError(error)) {
      return NextResponse.json(
        serializeError(error, process.env.NODE_ENV === "production"),
        { status: getStatusCode(error) }
      );
    }
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/core/roles
 * Create a new role (super_admin or org admin with settings:roles:manage)
 */
export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();

    const validation = createRoleSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { name, description, organizationId, permissions } = validation.data;

    // Only super_admin can create platform (orgId=null) roles
    if (!organizationId && admin.role !== "super_admin") {
      throw new ForbiddenError("Only super admin can create platform roles");
    }

    // Org admins can only create roles in their own org
    if (organizationId) {
      const hasAccess = await adminCanAccessOrganization(admin, organizationId);
      if (!hasAccess) {
        throw new ForbiddenError("Cannot create roles in this organization");
      }
    }

    // Check for duplicate role name in same org
    const existing = await prisma.role.findFirst({
      where: { name, organizationId: organizationId ?? null },
    });
    if (existing) {
      return NextResponse.json(
        { error: "DUPLICATE_RECORD", message: `Role "${name}" already exists` },
        { status: 409 }
      );
    }

    const role = await prisma.role.create({
      data: {
        name,
        description,
        organizationId: organizationId ?? null,
        isSystem: false,
        permissions: {
          create: permissions.map((permissionId) => ({
            permissionId,
          })),
        },
      },
      include: {
        permissions: {
          include: { permission: true },
        },
      },
    });

    logger.info("role_created", {
      roleId: role.id,
      name,
      organizationId: organizationId ?? null,
      createdBy: admin.id,
    });

    return NextResponse.json({ role }, { status: 201 });
  } catch (error: any) {
    console.error("Create role error:", error);
    if (isAppError(error)) {
      return NextResponse.json(
        serializeError(error, process.env.NODE_ENV === "production"),
        { status: getStatusCode(error) }
      );
    }
    if (error.code === "P2002") {
      return NextResponse.json(
        { error: "DUPLICATE_RECORD", message: "Role already exists" },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Internal server error" },
      { status: 500 }
    );
  }
}
