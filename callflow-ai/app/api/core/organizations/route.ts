// app/api/core/organizations/route.ts
// Organization CRUD and settings

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getCurrentAdmin } from "@/lib/auth";
import { adminCanAccessOrganization } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { createOrganizationSchema, updateOrganizationSchema, validateBody } from "@/lib/validation";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError } from "@/lib/errors";

export const dynamic = "force-dynamic";

/**
 * GET /api/core/organizations
 * List organizations (super_admin sees all, others see their own)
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

    let organizations;

    if (admin.role === "super_admin") {
      // Super admin sees all organizations
      organizations = await prisma.organization.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          _count: {
            select: {
              members: true,
              customers: true,
              subscriptions: true,
            },
          },
          subscriptions: {
            include: { plan: true },
          },
        },
      });
    } else {
      // Regular admin sees only their organization
      const membership = await prisma.organizationMember.findFirst({
        where: { userId: admin.id, status: "active" },
        include: { organization: true },
      });

      if (!membership) {
        return NextResponse.json({ organizations: [] });
      }

      const org = await prisma.organization.findUnique({
        where: { id: membership.organizationId },
        include: {
          _count: {
            select: {
              members: true,
              customers: true,
              subscriptions: true,
            },
          },
          subscriptions: {
            include: { plan: true },
          },
        },
      });

      organizations = org ? [org] : [];
    }

    return NextResponse.json({ organizations });
  } catch (error: any) {
    console.error("Get organizations error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * POST /api/core/organizations
 * Create a new organization (super_admin only)
 */
export async function POST(req: NextRequest) {
  try {
    await requireAdmin(); // Super admin check done below
    
    const admin = await getCurrentAdmin();
    if (!admin || admin.role !== "super_admin") {
      throw new ForbiddenError("Super admin access required");
    }

    const body = await req.json();
    const validation = validateBody(createOrganizationSchema, body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error?.issues },
        { status: 400 }
      );
    }

    const { name, slug, timezone, locale } = validation.data!;

    // Check if slug exists
    const existing = await prisma.organization.findUnique({ where: { slug } });
    if (existing) {
      return NextResponse.json(
        { error: "SLUG_ALREADY_EXISTS", message: `Organization with slug "${slug}" already exists` },
        { status: 409 }
      );
    }

    const organization = await prisma.organization.create({
      data: {
        name,
        slug,
        timezone: timezone || "UTC",
        locale: locale || "en-US",
        status: "active",
      },
    });

    return NextResponse.json({ organization }, { status: 201 });
  } catch (error: any) {
    console.error("Create organization error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}