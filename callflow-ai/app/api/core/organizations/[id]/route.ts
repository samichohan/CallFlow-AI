// app/api/core/organizations/[id]/route.ts
// Individual organization operations

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getCurrentAdmin } from "@/lib/auth";
import { adminCanAccessOrganization } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { updateOrganizationSchema, validateBody } from "@/lib/validation";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError, NotFoundError } from "@/lib/errors";
import { canAccessOrganization } from "@/lib/tenant";

export const dynamic = "force-dynamic";

/**
 * GET /api/core/organizations/[id]
 * Get organization details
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

    // Check access
    // Convert admin to tenant context for access check
    const { adminCanAccessOrganization } = await import("@/lib/auth-helpers");
    const hasAccess = await adminCanAccessOrganization(admin, id);
    if (!hasAccess) {
      return NextResponse.json(
        { error: "FORBIDDEN", message: "Cannot access this organization" },
        { status: 403 }
      );
    }

    const organization = await prisma.organization.findUnique({
      where: { id },
      include: {
        subscriptions: {
          include: { plan: true },
        },
        members: {
          include: {
            user: { select: { id: true, email: true, name: true, avatarUrl: true, isActive: true, lastLoginAt: true } },
            role: { select: { id: true, name: true, description: true } },
          },
        },
        _count: {
          select: {
            customers: true,
            orders: true,
            tickets: true,
            calls: true,
            knowledgeBase: true,
          },
        },
      },
    });

    if (!organization) {
      return NextResponse.json(
        { error: "NOT_FOUND", message: "Organization not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ organization });
  } catch (error: any) {
    console.error("Get organization error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * PUT /api/core/organizations/[id]
 * Update organization settings
 */
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;

    // Check access
    const hasAccess = await adminCanAccessOrganization(admin, id);
    if (!hasAccess) {
      throw new ForbiddenError("Cannot modify this organization");
    }

    const body = await req.json();
    const validation = validateBody(updateOrganizationSchema, body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error?.issues },
        { status: 400 }
      );
    }

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error?.issues },
        { status: 400 }
      );
    }

    // If slug is being changed, check uniqueness
    if (validation.data?.slug) {
      const existing = await prisma.organization.findUnique({ where: { slug: validation.data?.slug } });
      if (existing && existing.id !== id) {
        return NextResponse.json(
          { error: "SLUG_ALREADY_EXISTS", message: `Organization with slug "${validation.data?.slug}" already exists` },
          { status: 409 }
        );
      }
    }

    const organization = await prisma.organization.update({
      where: { id },
      data: validation.data!,
    });

    return NextResponse.json({ organization });
  } catch (error: any) {
    console.error("Update organization error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * DELETE /api/core/organizations/[id]
 * Delete/suspend organization (super_admin only)
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    if (admin.role !== "super_admin") {
      throw new ForbiddenError("Super admin access required");
    }

    const { id } = await params;

    const organization = await prisma.organization.findUnique({ where: { id } });
    if (!organization) {
      throw new NotFoundError("Organization", id);
    }

    // Soft delete - mark as cancelled
    await prisma.organization.update({
      where: { id },
      data: { status: "cancelled" },
    });

    return NextResponse.json({ success: true, message: "Organization cancelled" });
  } catch (error: any) {
    console.error("Delete organization error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}