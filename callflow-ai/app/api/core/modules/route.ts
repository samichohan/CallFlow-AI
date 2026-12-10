// app/api/core/modules/route.ts
// Module activation and entitlement management

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getCurrentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminCanAccessOrganization } from "@/lib/auth-helpers";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError , ErrorCode} from "@/lib/errors";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const updateModuleSchema = z.object({
  moduleId: z.string().min(1, "Module ID is required"),
  enabled: z.boolean(),
});

/**
 * GET /api/core/modules
 * List available modules and organization's enabled modules
 */
export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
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
        return NextResponse.json({ modules: [], enabledModules: [] });
      }
      organizationId = membership.organizationId;
    }

    const hasAccess = await adminCanAccessOrganization(admin, organizationId!);
    if (!hasAccess) {
      throw new ForbiddenError("Cannot access modules for this organization");
    }

    // Get all available modules
    const allModules = await prisma.module.findMany({
      where: { isCore: false }, // Only show non-core modules as toggleable
      orderBy: { key: "asc" },
    });

    // Get organization's subscription to determine entitlements
    const subscription = await prisma.subscription.findFirst({
      where: { organizationId, status: { in: ["trialing", "active"] } },
      include: {
        plan: { include: { modules: { include: { module: true } } } },
        items: { include: { module: true } },
      },
    });

    // Determine enabled modules based on plan
    const planModuleIds = new Set(subscription?.plan.modules.map(pm => pm.moduleId) || []);
    const enabledModuleIds = new Set(
      subscription?.items.map(item => item.moduleId) || 
      Array.from(planModuleIds)
    );

    const modules = allModules.map(module => ({
      ...module,
      isEntitled: planModuleIds.has(module.id),
      isEnabled: enabledModuleIds.has(module.id),
    }));

    return NextResponse.json({ modules, subscription: subscription ? { plan: subscription.plan } : null });
  } catch (error: any) {
    console.error("Get modules error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * PUT /api/core/modules
 * Enable/disable module for organization (requires entitlement)
 */
export async function PUT(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    
    const validation = updateModuleSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { moduleId, enabled } = validation.data;

    // Get organization from membership
    const membership = await prisma.organizationMember.findFirst({
      where: { userId: admin.id, status: "active" },
    });

    if (!membership) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No active organization membership" }, { status: 403 });
    }

    const organizationId = membership.organizationId;

    // Check if super_admin or organization owner
    const hasAccess = await adminCanAccessOrganization(admin, organizationId);
    if (!hasAccess) {
      throw new ForbiddenError("Cannot modify modules for this organization");
    }

    // Verify module exists
    const module = await prisma.module.findUnique({ where: { id: moduleId } });
    if (!module) {
      throw new AppError("Module not found", { statusCode: 404, code: ErrorCode.NOT_FOUND });
    }

    // Get subscription to check entitlement
    const subscription = await prisma.subscription.findFirst({
      where: { organizationId, status: { in: ["trialing", "active"] } },
      include: { plan: { include: { modules: true } }, items: true },
    });

    if (!subscription) {
      throw new AppError("No active subscription found", { statusCode: 400, code: ErrorCode.NO_SUBSCRIPTION });
    }

    // Check if module is entitled by plan
    const isEntitled = subscription.plan.modules.some(pm => pm.moduleId === moduleId);
    if (!isEntitled) {
      throw new AppError("Module not included in current plan", { statusCode: 403, code: ErrorCode.NOT_ENTITLED });
    }

    if (enabled) {
      // Enable module - upsert subscription item
      await prisma.subscriptionItem.upsert({
        where: {
          subscriptionId_moduleId: {
            subscriptionId: subscription.id,
            moduleId,
          },
        },
        update: { quantity: 1 },
        create: {
          subscriptionId: subscription.id,
          moduleId,
          quantity: 1,
        },
      });
    } else {
      // Disable module - remove subscription item
      await prisma.subscriptionItem.deleteMany({
        where: { subscriptionId: subscription.id, moduleId },
      });
    }

    logger.info("module_toggled", {
      organizationId,
      moduleId,
      enabled,
      subscriptionId: subscription.id,
      toggledBy: admin.id,
    });

    return NextResponse.json({ success: true, message: `Module ${enabled ? "enabled" : "disabled"}` });
  } catch (error: any) {
    console.error("Toggle module error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}