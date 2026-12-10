// app/api/core/members/[id]/route.ts
// Individual member management (role changes, deactivation, removal)

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getCurrentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminCanAccessOrganization } from "@/lib/auth-helpers";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, ForbiddenError, NotFoundError } from "@/lib/errors";

export const dynamic = "force-dynamic";

const updateMemberSchema = z.object({
  roleId: z.string().optional(),
  status: z.enum(["active", "suspended"]).optional(),
});

/**
 * PUT /api/core/members/[id]
 * Update member role or status
 */
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;

    const body = await req.json();
    const validation = updateMemberSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    // Get member with organization context
    const member = await prisma.organizationMember.findUnique({
      where: { id },
      include: { organization: true, role: true },
    });

    if (!member) {
      throw new NotFoundError("Member", id);
    }

    // Check access
    const hasAccess = await adminCanAccessOrganization(admin, member.organizationId);
    if (!hasAccess) {
      throw new ForbiddenError("Cannot modify members in this organization");
    }

    // Prevent self-modification of role
    if (admin.id === member.userId && validation.data.roleId && validation.data.roleId !== member.roleId) {
      return NextResponse.json(
        { error: "FORBIDDEN", message: "Cannot change your own role" },
        { status: 400 }
      );
    }

    // If changing role, verify role exists and is in same organization (or global)
    if (validation.data.roleId) {
      const newRole = await prisma.role.findUnique({ where: { id: validation.data.roleId } });
      if (!newRole) {
        return NextResponse.json(
          { error: "NOT_FOUND", message: "Role not found" },
          { status: 404 }
        );
      }
      if (newRole.organizationId && newRole.organizationId !== member.organizationId) {
        return NextResponse.json(
          { error: "FORBIDDEN", message: "Role does not belong to this organization" },
          { status: 403 }
        );
      }
    }

    const updatedMember = await prisma.organizationMember.update({
      where: { id },
      data: validation.data,
      include: {
        user: { select: { id: true, email: true, name: true, avatarUrl: true, isActive: true } },
        role: { select: { id: true, name: true, description: true } },
      },
    });

    return NextResponse.json({ member: updatedMember });
  } catch (error: any) {
    console.error("Update member error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * DELETE /api/core/members/[id]
 * Remove member from organization
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;

    const member = await prisma.organizationMember.findUnique({
      where: { id },
      include: { organization: true },
    });

    if (!member) {
      throw new NotFoundError("Member", id);
    }

    // Check access
    const hasAccess = await adminCanAccessOrganization(admin, member.organizationId);
    if (!hasAccess) {
      throw new ForbiddenError("Cannot remove members from this organization");
    }

    // Prevent self-removal
    if (admin.id === member.userId) {
      return NextResponse.json(
        { error: "FORBIDDEN", message: "Cannot remove yourself from the organization" },
        { status: 400 }
      );
    }

    // Soft remove - mark as removed
    await prisma.organizationMember.update({
      where: { id },
      data: { status: "removed" },
    });

    return NextResponse.json({ success: true, message: "Member removed from organization" });
  } catch (error: any) {
    console.error("Remove member error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}