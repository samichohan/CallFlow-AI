// app/api/core/invitations/route.ts
// Team invitation system

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getCurrentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminCanAccessOrganization } from "@/lib/auth-helpers";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError , ErrorCode} from "@/lib/errors";
import { generateToken } from "@/lib/crypto";
import { sendInvitationEmail } from "@/lib/email";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const createInvitationSchema = z.object({
  organizationId: z.string().min(1, "Organization ID is required"),
  email: z.string().email("Invalid email address"),
  roleId: z.string().min(1, "Role ID is required"),
  expiresInDays: z.number().int().min(1).max(30).optional().default(7),
});

/**
 * POST /api/core/invitations
 * Send team invitation
 */
export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    
    const validation = createInvitationSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { organizationId, email, roleId, expiresInDays } = validation.data;

    // Check access
    const hasAccess = await adminCanAccessOrganization(admin, organizationId);
    if (!hasAccess) {
      throw new ForbiddenError("Cannot invite to this organization");
    }

    // Verify role exists and belongs to organization
    const role = await prisma.role.findUnique({ where: { id: roleId } });
    if (!role) {
      throw new AppError("Role not found", { statusCode: 404, code: ErrorCode.NOT_FOUND });
    }
    if (role.organizationId && role.organizationId !== organizationId) {
      throw new ForbiddenError("Role does not belong to this organization");
    }

    // Check if user already exists in organization
    const existingUser = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existingUser) {
      const existingMember = await prisma.organizationMember.findFirst({
        where: { userId: existingUser.id, organizationId, status: { not: "removed" } },
      });
      if (existingMember) {
        return NextResponse.json(
          { error: "DUPLICATE_RECORD", message: "User is already a member of this organization" },
          { status: 409 }
        );
      }
    }

    // Check for existing pending invitation
    const existingInvitation = await prisma.invitation.findFirst({
      where: { organizationId, email: email.toLowerCase(), status: "pending" },
    });
    if (existingInvitation) {
      return NextResponse.json(
        { error: "DUPLICATE_RECORD", message: "Pending invitation already exists for this email" },
        { status: 409 }
      );
    }

    // Create invitation
    const token = generateToken(32);
    const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);

    const invitation = await prisma.invitation.create({
      data: {
        organizationId,
        email: email.toLowerCase(),
        roleId,
        token,
        status: "pending",
        invitedById: admin.id,
        expiresAt,
      },
      include: {
        role: { select: { name: true, description: true } },
        organization: { select: { name: true, slug: true } },
        invitedBy: { select: { name: true, email: true } },
      },
    });

    // Send invitation email (non-fatal if email fails)
    try {
      await sendInvitationEmail({
        to: invitation.email,
        inviterName: invitation.invitedBy?.name || "A team member",
        inviterEmail: invitation.invitedBy?.email || "",
        organizationName: invitation.organization?.name || "Unknown",
        organizationSlug: invitation.organization?.slug || "",
        invitationUrl: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/invite/${invitation.token}`,
        roleName: invitation.role?.name || "Member",
        expiresAt: invitation.expiresAt,
      });
    } catch (emailError) {
      console.error("Invitation email send failed:", emailError);
      // Don't fail the invitation creation if email fails
    }

    logger.info("invitation_created", {
      invitationId: invitation.id,
      organizationId,
      email: email.toLowerCase(),
      roleId,
      invitedBy: admin.id,
    });

    return NextResponse.json({ invitation }, { status: 201 });
  } catch (error: any) {
    console.error("Create invitation error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * GET /api/core/invitations
 * List invitations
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
    const status = searchParams.get("status");

    // Determine organization context
    if (admin.role === "super_admin") {
      if (!organizationId) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "organizationId query parameter required for super_admin" },
          { status: 400 }
        );
      }
    } else {
      const membership = await prisma.organizationMember.findFirst({
        where: { userId: admin.id, status: "active" },
      });
      if (!membership) {
        return NextResponse.json({ invitations: [] });
      }
      organizationId = membership.organizationId;
    }

    const hasAccess = await adminCanAccessOrganization(admin, organizationId!);
    if (!hasAccess) {
      throw new ForbiddenError("Cannot access invitations for this organization");
    }

    const invitations = await prisma.invitation.findMany({
      where: {
        organizationId,
        ...(status && { status }),
      },
      include: {
        role: { select: { name: true, description: true } },
        invitedBy: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ invitations });
  } catch (error: any) {
    console.error("Get invitations error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}