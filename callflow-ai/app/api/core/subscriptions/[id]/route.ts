// app/api/core/subscriptions/[id]/route.ts
// Individual subscription lifecycle operations

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getCurrentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminCanAccessOrganization } from "@/lib/auth-helpers";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError, NotFoundError , ErrorCode} from "@/lib/errors";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const updateSubscriptionSchema = z.object({
  planId: z.string().optional(),
  status: z.enum(["trialing", "active", "past_due", "canceled", "incomplete", "incomplete_expired", "paused"]).optional(),
  cancelAtPeriodEnd: z.boolean().optional(),
});

/**
 * GET /api/core/subscriptions/[id]
 * Get subscription details
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }

    const { id } = await params;

    const subscription = await prisma.subscription.findUnique({
      where: { id },
      include: {
        plan: true,
        items: { include: { module: true } },
        organization: { select: { id: true, name: true, slug: true } },
      },
    });

    if (!subscription) {
      throw new NotFoundError("Subscription", id);
    }

    const hasAccess = await adminCanAccessOrganization(admin, subscription.organizationId);
    if (!hasAccess) {
      throw new ForbiddenError("Cannot access this subscription");
    }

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
 * PUT /api/core/subscriptions/[id]
 * Update subscription (upgrade/downgrade, cancel, pause)
 */
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    const body = await req.json();

    const validation = updateSubscriptionSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const subscription = await prisma.subscription.findUnique({
      where: { id },
      include: { plan: true, organization: true },
    });

    if (!subscription) {
      throw new NotFoundError("Subscription", id);
    }

    const hasAccess = await adminCanAccessOrganization(admin, subscription.organizationId);
    if (!hasAccess) {
      throw new ForbiddenError("Cannot modify this subscription");
    }

    const { planId, status, cancelAtPeriodEnd } = validation.data;

    // Handle plan change (upgrade/downgrade)
    if (planId && planId !== subscription.planId) {
      const newPlan = await prisma.plan.findUnique({ where: { id: planId }, include: { modules: { include: { module: true } } } });
      if (!newPlan) {
        throw new NotFoundError("Plan", planId);
      }
    }

    // Build update data
    const updateData: any = {};
    if (planId) updateData.planId = planId;

    if (status) updateData.status = status;
    if (typeof cancelAtPeriodEnd === "boolean") updateData.cancelAtPeriodEnd = cancelAtPeriodEnd;

    // If status is canceled, set canceledAt
    if (status === "canceled") {
      updateData.canceledAt = new Date();
      updateData.cancelAtPeriodEnd = false;
    }

    // If plan changed, update subscription items
    if (planId && planId !== subscription.planId) {
      const newPlan = await prisma.plan.findUnique({ where: { id: planId }, include: { modules: { include: { module: true } } } });
      
      // Use transaction for plan change
      const updatedSubscription = await prisma.$transaction(async (tx) => {
        // Update subscription
        const updated = await tx.subscription.update({
          where: { id },
          data: updateData,
        });

        // Replace items
        await tx.subscriptionItem.deleteMany({ where: { subscriptionId: id } });
        
        await tx.subscriptionItem.createMany({
          data: newPlan!.modules.map((pm) => ({
            subscriptionId: id,
            moduleId: pm.moduleId,
            quantity: 1,
          })),
        });

        return tx.subscription.findUnique({ where: { id }, include: { plan: true, items: { include: { module: true } } } });
      });

      logger.info("subscription_plan_changed", {
        subscriptionId: id,
        oldPlanId: subscription.planId,
        newPlanId: planId,
        changedBy: admin.id,
      });

      return NextResponse.json({ subscription: updatedSubscription });
    }

    const updatedSubscription = await prisma.subscription.update({
      where: { id },
      data: updateData,
      include: { plan: true, items: { include: { module: true } } },
    });

    logger.info("subscription_updated", {
      subscriptionId: id,
      changes: Object.keys(validation.data),
      updatedBy: admin.id,
    });

    return NextResponse.json({ subscription: updatedSubscription });
  } catch (error: any) {
    console.error("Update subscription error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * POST /api/core/subscriptions/[id]/actions
 * Perform subscription actions (cancel, pause, resume, renew)
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin(req);
    const { id } = await params;
    const body = await req.json();

    const actionSchema = z.object({
      action: z.enum(["cancel", "pause", "resume", "renew", "extend_trial"]),
      reason: z.string().optional(),
    });

    const validation = actionSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { action, reason } = validation.data;

    const subscription = await prisma.subscription.findUnique({
      where: { id },
      include: { plan: true, organization: true },
    });

    if (!subscription) {
      throw new NotFoundError("Subscription", id);
    }

    const hasAccess = await adminCanAccessOrganization(admin, subscription.organizationId);
    if (!hasAccess) {
      throw new ForbiddenError("Cannot perform actions on this subscription");
    }

    let updateData: any = {};

    switch (action) {
      case "cancel":
        updateData = {
          status: "canceled",
          canceledAt: new Date(),
          cancelAtPeriodEnd: false,
          endedAt: new Date(),
          metadata: { ...(typeof subscription.metadata === 'object' && subscription.metadata ? subscription.metadata : {}), cancelReason: reason || null },
        };
        break;
      case "pause":
        if (subscription.status === "paused") {
          throw new AppError("Subscription is already paused", { statusCode: 400, code: ErrorCode.INVALID_INPUT });
        }
        updateData = { status: "paused" };
        break;
      case "resume":
        if (subscription.status !== "paused") {
          throw new AppError("Subscription is not paused", { statusCode: 400, code: ErrorCode.INVALID_INPUT });
        }
        updateData = { status: "active" };
        break;
      case "renew":
        updateData = {
          status: "active",
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        };
        break;
      case "extend_trial":
        if (subscription.status !== "trialing") {
          throw new AppError("Can only extend trial for trialing subscriptions", { statusCode: 400, code: ErrorCode.INVALID_INPUT });
        }
        const extraDays = 14; // Default extension
        const newTrialEnd = subscription.trialEnd 
          ? new Date(subscription.trialEnd.getTime() + extraDays * 24 * 60 * 60 * 1000)
          : new Date(Date.now() + extraDays * 24 * 60 * 60 * 1000);
        updateData = { trialEnd: newTrialEnd };
        break;
    }

    const updatedSubscription = await prisma.subscription.update({
      where: { id },
      data: updateData,
      include: { plan: true, items: { include: { module: true } } },
    });

    logger.info("subscription_action", {
      subscriptionId: id,
      action,
      reason,
      performedBy: admin.id,
    });

    return NextResponse.json({ subscription: updatedSubscription });
  } catch (error: any) {
    console.error("Subscription action error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}