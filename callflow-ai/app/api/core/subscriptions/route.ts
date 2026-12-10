// app/api/core/subscriptions/route.ts
// Subscription lifecycle management

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getCurrentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminCanAccessOrganization } from "@/lib/auth-helpers";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError, NotFoundError , ErrorCode} from "@/lib/errors";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const createSubscriptionSchema = z.object({
  organizationId: z.string().min(1, "Organization ID is required"),
  planId: z.string().min(1, "Plan ID is required"),
  billingCycle: z.enum(["monthly", "yearly"]).default("monthly"),
  trialDays: z.number().int().min(0).max(90).optional().default(14),
});

const updateSubscriptionSchema = z.object({
  planId: z.string().optional(),
  billingCycle: z.enum(["monthly", "yearly"]).optional(),
  status: z.enum(["trialing", "active", "past_due", "cancelled", "expired", "paused"]).optional(),
  cancelAtPeriodEnd: z.boolean().optional(),
});

/**
 * GET /api/core/subscriptions
 * Get subscription for organization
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
        return NextResponse.json({ subscription: null });
      }
      organizationId = membership.organizationId;
    }

    const hasAccess = await adminCanAccessOrganization(admin, organizationId!);
    if (!hasAccess) {
      throw new ForbiddenError("Cannot access subscription for this organization");
    }

    const subscription = await prisma.subscription.findFirst({
      where: { organizationId, status: { not: "cancelled" } },
      include: {
        plan: true,
        items: { include: { module: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ subscription });
  } catch (error: any) {
    console.error("Get subscription error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * POST /api/core/subscriptions
 * Create or update subscription (super_admin or organization owner)
 */
export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    
    const validation = createSubscriptionSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { organizationId, planId, billingCycle, trialDays } = validation.data;

    // Check access
    const hasAccess = await adminCanAccessOrganization(admin, organizationId);
    if (!hasAccess) {
      throw new ForbiddenError("Cannot manage subscription for this organization");
    }

    // Verify plan exists
    const plan = await prisma.plan.findUnique({ where: { id: planId }, include: { modules: { include: { module: true } } } });
    if (!plan) {
      throw new NotFoundError("Plan", planId);
    }

    // Check for existing active subscription
    const existingSubscription = await prisma.subscription.findFirst({
      where: { organizationId, status: { in: ["trialing", "active", "past_due"] } },
    });

    if (existingSubscription) {
      throw new AppError("Organization already has an active subscription", { statusCode: 409, code: ErrorCode.DUPLICATE_RECORD });
    }

    const trialEnd = trialDays > 0 ? new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000) : null;
    const initialStatus = trialDays > 0 ? "trialing" : "active";

    const subscription = await prisma.subscription.create({
      data: {
        organizationId,
        planId,
        status: initialStatus,
        trialEnd,
        currentPeriodStart: new Date(),
        currentPeriodEnd: trialDays > 0 
          ? new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000)
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        items: {
          create: plan.modules.map(pm => ({
            moduleId: pm.moduleId,
            quantity: 1,
            unitPrice: 0, // Price handled at plan level
          })),
        },
      },
      include: {
        plan: true,
        items: { include: { module: true } },
      },
    });

    logger.info("subscription_created", {
      subscriptionId: subscription.id,
      organizationId,
      planId,
      billingCycle,
      status: initialStatus,
      createdBy: admin.id,
    });

    return NextResponse.json({ subscription }, { status: 201 });
  } catch (error: any) {
    console.error("Create subscription error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}