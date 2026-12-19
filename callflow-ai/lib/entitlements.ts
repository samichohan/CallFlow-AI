// lib/entitlements.ts
// Centralized entitlement and module access enforcement

import { prisma } from "@/lib/prisma";
import { TenantContext, hasPermission as checkPermission } from "@/lib/tenant";
import { AppError } from "@/lib/errors";

export type ModuleKey = 
  | "crm"
  | "voice"
  | "knowledge"
  | "automation"
  | "hcm"
  | "finance";

export type PermissionScope = "organization" | "own" | "platform";

export interface EntitlementCheck {
  allowed: boolean;
  reason?: string;
  requiredModule?: ModuleKey;
  requiredPermission?: string;
}

/**
 * Check if organization has access to a module
 */
export async function checkModuleAccess(
  organizationId: string,
  moduleKey: ModuleKey
): Promise<EntitlementCheck> {
  const subscription = await prisma.subscription.findFirst({
    where: {
      organizationId,
      status: { in: ["trialing", "active"] },
    },
    include: {
      plan: { include: { modules: { include: { module: true } } } },
      items: { include: { module: true } },
    },
  });

  if (!subscription) {
    return { allowed: false, reason: "No active subscription", requiredModule: moduleKey };
  }

  // Check if module is explicitly enabled on this organization's subscription items
  const isEnabled = subscription.items.some(item => item.module.key === moduleKey);
  if (isEnabled) {
    return { allowed: true };
  }

  // Otherwise check if module is included in plan (when no explicit items override)
  const planModule = subscription.plan.modules.find(pm => pm.module.key === moduleKey);
  if (!planModule) {
    return { allowed: false, reason: `Module ${moduleKey} not included in current plan`, requiredModule: moduleKey };
  }

  return { allowed: false, reason: `Module ${moduleKey} is not enabled`, requiredModule: moduleKey };
}

/**
 * Check if organization has a specific permission (via module access)
 */
export async function checkOrganizationPermission(
  organizationId: string,
  permissionKey: string
): Promise<EntitlementCheck> {
  // Extract module from permission key (e.g., "crm:customers:create" -> "crm")
  const moduleKey = permissionKey.split(":")[0] as ModuleKey;
  
  const moduleAccess = await checkModuleAccess(organizationId, moduleKey);
  if (!moduleAccess.allowed) {
    return moduleAccess;
  }

  // Check if subscription is still valid
  const subscription = await prisma.subscription.findFirst({
    where: {
      organizationId,
      status: { in: ["trialing", "active"] },
    },
  });

  if (!subscription) {
    return { allowed: false, reason: "No active subscription" };
  }

  // For trial subscriptions, check if trial expired
  if (subscription.status === "trialing" && subscription.trialEnd && subscription.trialEnd < new Date()) {
    return { allowed: false, reason: "Trial period has expired" };
  }

  return { allowed: true };
}

/**
 * Middleware helper to enforce module access on API routes
 * Usage: const entitlement = await enforceModuleAccess(tenantContext, "voice");
 *        if (!entitlement.allowed) throw new ForbiddenError(entitlement.reason);
 */
export async function enforceModuleAccess(
  context: TenantContext,
  moduleKey: ModuleKey
): Promise<EntitlementCheck> {
  if (context.isSuperAdmin) {
    return { allowed: true };
  }

  if (!context.organizationId) {
    return { allowed: false, reason: "No organization context", requiredModule: moduleKey };
  }

  return checkModuleAccess(context.organizationId, moduleKey);
}

/**
 * Middleware helper to enforce permission on API routes
 * Usage: const entitlement = await enforcePermission(tenantContext, "voice:providers:manage");
 */
export async function enforcePermission(
  context: TenantContext,
  permissionKey: string
): Promise<EntitlementCheck> {
  if (context.isSuperAdmin) {
    return { allowed: true };
  }

  // First check RBAC permission
  if (!checkPermission(context, permissionKey)) {
    return { 
      allowed: false, 
      reason: `Permission ${permissionKey} required`,
      requiredPermission: permissionKey 
    };
  }

  // Then check module entitlement
  if (!context.organizationId) {
    return { allowed: false, reason: "No organization context" };
  }

  return checkOrganizationPermission(context.organizationId, permissionKey);
}

/**
 * Get all enabled modules for an organization
 */
export async function getEnabledModules(organizationId: string): Promise<string[]> {
  const subscription = await prisma.subscription.findFirst({
    where: {
      organizationId,
      status: { in: ["trialing", "active"] },
    },
    include: {
      items: { include: { module: true } },
    },
  });

  if (!subscription) return [];

  return subscription.items.map(item => item.module.key);
}

/**
 * Check if organization is within usage limits
 */
export async function checkUsageLimit(
  organizationId: string,
  metric: "voiceMinutes" | "apiCalls" | "storageGb" | "employees" | "agents",
  currentUsage: number
): Promise<{ allowed: boolean; limit?: number; remaining?: number }> {
  const subscription = await prisma.subscription.findFirst({
    where: {
      organizationId,
      status: { in: ["trialing", "active"] },
    },
    include: { plan: true },
  });

  if (!subscription) {
    return { allowed: false };
  }

  const limits = subscription.plan.limits as Record<string, number> || {};
  const limit = limits[metric];

  if (limit === undefined || limit === 0) {
    // Unlimited or not tracked
    return { allowed: true, limit: 0, remaining: 0 };
  }

  const remaining = Math.max(0, limit - currentUsage);
  return { allowed: currentUsage < limit, limit, remaining };
}

/**
 * Record usage for billing/limits
 */
export async function recordUsage(
  organizationId: string,
  metric: "voiceMinutes" | "apiCalls" | "storageGb" | "employees" | "agents",
  quantity: number,
  metadata?: Record<string, any>
): Promise<void> {
  await prisma.usageRecord.create({
    data: {
      organizationId,
      metric,
      quantity,
      metadata: metadata || {},
      periodStart: new Date(),
      periodEnd: new Date(),
    },
  });
}

/**
 * Get usage summary for organization
 */
export async function getUsageSummary(
  organizationId: string,
  startDate: Date,
  endDate: Date
): Promise<Record<string, number>> {
  const records = await prisma.usageRecord.findMany({
    where: {
      organizationId,
      createdAt: { gte: startDate, lte: endDate },
    },
  });

  const summary: Record<string, number> = {};
  for (const record of records) {
    summary[record.metric] = (summary[record.metric] || 0) + record.quantity;
  }

  return summary;
}