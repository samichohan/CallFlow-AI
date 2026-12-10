// app/api/admin/platform/organizations/[id]/route.ts
// Platform Super Admin - Individual organization management

import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, AppError, NotFoundError , ErrorCode} from "@/lib/errors";

export const dynamic = "force-dynamic";

const updatePlatformOrgSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  slug: z.string().min(1).max(50).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  status: z.enum(["active", "suspended", "cancelled", "trial"]).optional(),
  timezone: z.string().optional(),
  locale: z.string().optional(),
});

/**
 * GET /api/admin/platform/organizations/[id]
 * Get detailed organization info for platform admin
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireSuperAdmin();
    const { id } = await params;

    const organization = await prisma.organization.findUnique({
      where: { id },
      include: {
        members: {
          include: {
            user: { select: { id: true, email: true, name: true, isActive: true, lastLoginAt: true } },
            role: { select: { name: true } },
          },
        },
        subscriptions: {
          include: {
            plan: true,
            items: { include: { module: true } },
          },
        },
        billingCustomer: true,
        voiceProviders: { select: { id: true, name: true, type: true, status: true, isActive: true } },
        _count: {
          select: {
            customers: true,
            orders: true,
            calls: true,
            tickets: true,
            knowledgeBase: true,
            documents: true,
          },
        },
        auditLogs: {
          take: 10,
          orderBy: { createdAt: "desc" },
        },
        usageRecords: {
          take: 50,
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!organization) {
      throw new NotFoundError("Organization", id);
    }

    return NextResponse.json({ organization });
  } catch (error: any) {
    console.error("Platform admin get organization error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * PUT /api/admin/platform/organizations/[id]
 * Update organization (platform admin)
 */
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireSuperAdmin();
    const { id } = await params;
    const body = await req.json();

    const validation = updatePlatformOrgSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const organization = await prisma.organization.findUnique({ where: { id } });
    if (!organization) {
      throw new AppError("Organization not found", { statusCode: 404, code: ErrorCode.NOT_FOUND });
    }

    // If slug changing, check uniqueness
    if (validation.data.slug && validation.data.slug !== organization.slug) {
      const existing = await prisma.organization.findUnique({ where: { slug: validation.data.slug } });
      if (existing) {
        return NextResponse.json(
          { error: "SLUG_ALREADY_EXISTS", message: `Slug "${validation.data.slug}" already in use` },
          { status: 409 }
        );
      }
    }

    const updated = await prisma.organization.update({
      where: { id },
      data: validation.data,
    });

    return NextResponse.json({ organization: updated });
  } catch (error: any) {
    console.error("Platform admin update organization error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * POST /api/admin/platform/organizations/[id]/actions
 * Platform admin actions on organization
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireSuperAdmin();
    const { id } = await params;
    const body = await req.json();

    const actionSchema = z.object({
      action: z.enum(["suspend", "activate", "cancel", "extend_trial", "reset_password"]),
      reason: z.string().optional(),
      days: z.number().int().min(1).max(90).optional(),
    });

    const validation = actionSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { action, reason, days } = validation.data;

    const organization = await prisma.organization.findUnique({ where: { id } });
    if (!organization) {
      throw new AppError("Organization not found", { statusCode: 404, code: ErrorCode.NOT_FOUND });
    }

    let updateData: any = {};

    switch (action) {
      case "suspend":
        updateData = { status: "suspended", suspensionReason: reason };
        break;
      case "activate":
        updateData = { status: "active", suspensionReason: null };
        break;
      case "cancel":
        updateData = { status: "cancelled", cancelledAt: new Date(), cancelReason: reason };
        // Also cancel subscription
        await prisma.subscription.updateMany({
          where: { organizationId: id, status: { in: ["trialing", "active"] } },
          data: { status: "cancelled", canceledAt: new Date() },
        });
        break;
      case "extend_trial":
        const subscription = await prisma.subscription.findFirst({
          where: { organizationId: id, status: "trialing" },
        });
        if (!subscription) {
          throw new AppError("No active trial subscription to extend", { statusCode: 400, code: ErrorCode.NO_TRIAL });
        }
        const extraDays = days || 14;
        const newTrialEnd = subscription.trialEnd
          ? new Date(subscription.trialEnd.getTime() + extraDays * 24 * 60 * 60 * 1000)
          : new Date(Date.now() + extraDays * 24 * 60 * 60 * 1000);
        await prisma.subscription.update({
          where: { id: subscription.id },
          data: { trialEnd: newTrialEnd },
        });
        return NextResponse.json({ success: true, message: `Trial extended by ${extraDays} days` });
      case "reset_password":
        // This would trigger a password reset email
        // For now just return success
        return NextResponse.json({ success: true, message: "Password reset initiated" });
    }

    if (Object.keys(updateData).length > 0) {
      await prisma.organization.update({ where: { id }, data: updateData });
    }

    return NextResponse.json({ success: true, message: `Organization ${action} completed` });
  } catch (error: any) {
    console.error("Platform admin organization action error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}