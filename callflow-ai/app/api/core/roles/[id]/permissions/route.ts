// app/api/core/roles/[id]/permissions/route.ts
// Manage role permissions — assign/remove permissions from a role

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getCurrentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminCanAccessOrganization } from "@/lib/auth-helpers";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError, NotFoundError } from "@/lib/errors";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const updatePermissionsSchema = z.object({
  permissionIds: z.array(z.string()).min(1, "At least one permission is required"),
});

/**
 * PUT /api/core/roles/[id]/permissions
 * Replace all permissions for a role
 */
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    const body = await req.json();

    const validation = updatePermissionsSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const role = await prisma.role.findUnique({ where: { id } });

    if (!role) {
      throw new NotFoundError("Role", id);
    }

    if (role.isSystem && admin.role !== "super_admin") {
      throw new ForbiddenError("Cannot modify system role permissions");
    }

    if (role.organizationId) {
      const hasAccess = await adminCanAccessOrganization(admin, role.organizationId);
      if (!hasAccess) {
        throw new ForbiddenError("Cannot modify this role");
      }
    } else if (admin.role !== "super_admin") {
      throw new ForbiddenError("Cannot modify platform role");
    }

    // Verify all permission IDs exist
    const permissions = await prisma.permission.findMany({
      where: { id: { in: validation.data.permissionIds } },
    });
    if (permissions.length !== validation.data.permissionIds.length) {
      return NextResponse.json(
        { error: "NOT_FOUND", message: "One or more permissions not found" },
        { status: 404 }
      );
    }

    await prisma.$transaction(async (tx) => {
      // Remove existing permissions
      await tx.rolePermission.deleteMany({ where: { roleId: id } });

      // Add new permissions
      await tx.rolePermission.createMany({
        data: validation.data.permissionIds.map((permissionId) => ({
          roleId: id,
          permissionId,
        })),
      });
    });

    logger.info("role_permissions_updated", {
      roleId: id,
      permissionCount: validation.data.permissionIds.length,
      updatedBy: admin.id,
    });

    return NextResponse.json({ success: true, message: "Role permissions updated" });
  } catch (error: any) {
    console.error("Update role permissions error:", error);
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
 * GET /api/core/roles/[id]/permissions
 * List all available permissions and which are assigned to this role
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { error: "UNAUTHENTICATED", message: "Not authenticated" },
        { status: 401 }
      );
    }

    const { id } = await params;

    const role = await prisma.role.findUnique({
      where: { id },
      include: {
        permissions: {
          include: { permission: true },
        },
      },
    });

    if (!role) {
      throw new NotFoundError("Role", id);
    }

    // Access check
    if (role.organizationId) {
      const hasAccess = await adminCanAccessOrganization(admin, role.organizationId);
      if (!hasAccess) {
        throw new ForbiddenError("Cannot access this role");
      }
    } else if (admin.role !== "super_admin") {
      throw new ForbiddenError("Cannot access platform role");
    }

    const assignedPermissionIds = new Set(
      role.permissions.map((rp) => rp.permissionId)
    );

    const allPermissions = await prisma.permission.findMany({
      orderBy: [{ resource: "asc" }, { action: "asc" }],
    });

    const permissions = allPermissions.map((p) => ({
      id: p.id,
      key: p.key,
      name: p.name,
      description: p.description,
      resource: p.resource,
      action: p.action,
      scope: p.scope,
      assigned: assignedPermissionIds.has(p.id),
    }));

    return NextResponse.json({ roleId: id, permissions });
  } catch (error: any) {
    console.error("Get role permissions error:", error);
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
