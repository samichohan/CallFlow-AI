// app/api/core/invitations/[token]/route.ts
// Invitation acceptance and management

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError, NotFoundError , ErrorCode} from "@/lib/errors";
import { hashPassword } from "@/lib/crypto";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const acceptInvitationSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

/**
 * GET /api/core/invitations/[token]
 * Get invitation details (public - no auth required)
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;

    const invitation = await prisma.invitation.findUnique({
      where: { token },
      include: {
        organization: { select: { id: true, name: true, slug: true, logoUrl: true } },
        role: { select: { name: true, description: true } },
        invitedBy: { select: { name: true, email: true } },
      },
    });

    if (!invitation) {
      return NextResponse.json(
        { error: "NOT_FOUND", message: "Invitation not found" },
        { status: 404 }
      );
    }

    // Check if invitation is valid
    if (invitation.status !== "pending") {
      return NextResponse.json(
        { error: "INVALID_INVITATION", message: `Invitation is ${invitation.status}` },
        { status: 400 }
      );
    }

    if (invitation.expiresAt < new Date()) {
      // Auto-expire
      await prisma.invitation.update({
        where: { id: invitation.id },
        data: { status: "expired" },
      });
      return NextResponse.json(
        { error: "INVITATION_EXPIRED", message: "Invitation has expired" },
        { status: 400 }
      );
    }

    return NextResponse.json({ invitation });
  } catch (error: any) {
    console.error("Get invitation error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * POST /api/core/invitations/[token]
 * Accept invitation (creates user account if needed)
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const body = await req.json();
    
    const validation = acceptInvitationSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { name, password } = validation.data;

    const invitation = await prisma.invitation.findUnique({
      where: { token },
      include: { role: true, organization: true },
    });

    if (!invitation) {
      throw new NotFoundError("Invitation", token);
    }

    if (invitation.status !== "pending") {
      throw new AppError(`Invitation is ${invitation.status}`, { statusCode: 400, code: ErrorCode.INVALID_INVITATION });
    }

    if (invitation.expiresAt < new Date()) {
      await prisma.invitation.update({
        where: { id: invitation.id },
        data: { status: "expired" },
      });
      throw new AppError("Invitation has expired", { statusCode: 400, code: ErrorCode.INVITATION_EXPIRED });
    }

    // Check if user already exists
    let user = await prisma.user.findUnique({ where: { email: invitation.email } });
    
    if (!user) {
      // Create new user
      const passwordHash = await hashPassword(password);
      user = await prisma.user.create({
        data: {
          email: invitation.email,
          passwordHash,
          name,
          isActive: true,
          emailVerified: true, // Invitation implies email verification
        },
      });
    } else {
      // Existing user - verify they're not already a member
      const existingMember = await prisma.organizationMember.findFirst({
        where: { userId: user.id, organizationId: invitation.organizationId, status: { not: "removed" } },
      });
      if (existingMember) {
        throw new AppError("User is already a member of this organization", { statusCode: 409, code: ErrorCode.DUPLICATE_RECORD });
      }
    }

    // Create membership
    await prisma.organizationMember.create({
      data: {
        userId: user.id,
        organizationId: invitation.organizationId,
        roleId: invitation.roleId,
        status: "active",
        joinedAt: new Date(),
        invitedById: invitation.invitedById,
        invitedAt: new Date(),
      },
    });

    // Mark invitation as accepted
    await prisma.invitation.update({
      where: { id: invitation.id },
      data: { status: "accepted", acceptedAt: new Date() },
    });

    logger.info("invitation_accepted", {
      invitationId: invitation.id,
      organizationId: invitation.organizationId,
      userId: user.id,
      roleId: invitation.roleId,
    });

    return NextResponse.json({ 
      success: true, 
      message: "Invitation accepted successfully",
      user: { id: user.id, email: user.email, name: user.name },
    });
  } catch (error: any) {
    console.error("Accept invitation error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * DELETE /api/core/invitations/[token]
 * Revoke invitation (requires auth)
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const admin = await getCurrentAdmin(req);
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }

    const { token } = await params;

    const invitation = await prisma.invitation.findUnique({
      where: { token },
      include: { organization: true },
    });

    if (!invitation) {
      throw new NotFoundError("Invitation", token);
    }

    const hasAccess = await (await import("@/lib/auth-helpers")).adminCanAccessOrganization(admin, invitation.organizationId);
    if (!hasAccess) {
      throw new ForbiddenError("Cannot revoke invitations for this organization");
    }

    await prisma.invitation.update({
      where: { id: invitation.id },
      data: { status: "revoked" },
    });

    logger.info("invitation_revoked", {
      invitationId: invitation.id,
      organizationId: invitation.organizationId,
      revokedBy: admin.id,
    });

    return NextResponse.json({ success: true, message: "Invitation revoked" });
  } catch (error: any) {
    console.error("Revoke invitation error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}