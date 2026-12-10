// app/api/core/members/route.ts
// Team member listing and role management

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getCurrentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminCanAccessOrganization } from "@/lib/auth-helpers";
import { serializeError, isAppError, getStatusCode, ForbiddenError } from "@/lib/errors";

export const dynamic = "force-dynamic";

/**
 * GET /api/core/members
 * List organization members
 * Query params: organizationId (required for super_admin, optional for others)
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
    let organizationId = searchParams.get("organizationId");

    // Determine organization context
    if (admin.role === "super_admin") {
      if (!organizationId) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "organizationId query parameter required for super_admin" },
          { status: 400 }
        );
      }
    } else {
      // Get user's active membership
      const membership = await prisma.organizationMember.findFirst({
        where: { userId: admin.id, status: "active" },
      });
      if (!membership) {
        return NextResponse.json({ members: [] });
      }
      organizationId = membership.organizationId;
    }

    // Verify access
    const hasAccess = await adminCanAccessOrganization(admin, organizationId!);
    if (!hasAccess) {
      throw new ForbiddenError("Cannot access this organization's members");
    }

    const members = await prisma.organizationMember.findMany({
      where: { organizationId, status: { not: "removed" } },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            avatarUrl: true,
            phone: true,
            timezone: true,
            locale: true,
            isActive: true,
            emailVerified: true,
            lastLoginAt: true,
            createdAt: true,
          },
        },
        role: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
        invitedBy: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { joinedAt: "desc" },
    });

    return NextResponse.json({ members });
  } catch (error: any) {
    console.error("Get members error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}