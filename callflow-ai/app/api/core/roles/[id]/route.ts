// app/api/core/roles/[id]/route.ts
// Individual role operations — get, update, delete

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, requireSuperAdmin, getCurrentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminCanAccessOrganization } from "@/lib/auth-helpers";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError, NotFoundError } from "@/lib/errors";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const updateRoleSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  description: z.string().optional(),
  isSystem: z.boolean().optional(),
});

/**
 * GET /api/core/roles/[id]
 * Get role details with permissions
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
        _count: {
          select: { members: true },
        },
      },
    });

    if (!role) {
      throw new NotFoundError("Role", id);
    }

    // Org-scoped roles: check access; platform roles (orgId=null) readable by super_admin or any org member
    if (role.organizationId) {
      const hasAccess = await adminCanAccessOrganization(admin, role.organizationId);
      if (!hasAccess) {
        throw new ForbiddenError("Cannot access this role");
      }
    } else if (admin.role !== "super_admin") {
      // Platform role - only super_admin can view details
      throw new ForbiddenError("Cannot access platform role");
    }

    return NextResponse.json({ role });
  } catch (error: any) {
    console.error("Get role error:", error);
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
 * PUT /api/core/roles/[id]
 * Update role (name, description, isSystem)
 */
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    const body = await req.json();

    const validation = updateRoleSchema.safeParse(body);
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

    // System roles cannot be modified by non-super-admin
    if (role.isSystem && admin.role !== "super_admin") {
      throw new ForbiddenError("Cannot modify system roles");
    }

    // Access check
    if (role.organizationId) {
      const hasAccess = await adminCanAccessOrganization(admin, role.organizationId);
      if (!hasAccess) {
        throw new ForbiddenError("Cannot modify this role");
      }
    } else if (admin.role !== "super_admin") {
      throw new ForbiddenError("Cannot modify platform role");
    }

    const updatedRole = await prisma.role.update({
      where: { id },
      data: validation.data,
      include: {
        permissions: {
          include: { permission: true },
        },
      },
    });

    logger.info("role_updated", {
      roleId: id,
      changes: Object.keys(validation.data),
      updatedBy: admin.id,
    });

    return NextResponse.json({ role: updatedRole });
  } catch (error: any) {
    console.error("Update role error:", error);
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
 * DELETE /api/core/roles/[id]
 * Delete role (cannot delete system roles or roles with members)
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireSuperAdmin();
    const { id } = await params;

    const role = await prisma.role.findUnique({
      where: { id },
      include: { _count: { select: { members: true } } },
    });

    if (!role) {
      throw new NotFoundError("Role", id);
    }

    if (role.isSystem) {
      throw new ForbiddenError("Cannot delete system roles");
    }

    if (role._count.members > 0) {
      return NextResponse.json(
        { error: "CONFLICT", message: "Cannot delete role with assigned members" },
        { status: 409 }
      );
    }

    await prisma.role.delete({ where: { id } });

    logger.info("role_deleted", {
      roleId: id,
      name: role.name,
      deletedBy: admin.id,
    });

    return NextResponse.json({ success: true, message: "Role deleted" });
  } catch (error: any) {
    console.error("Delete role error:", error);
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
