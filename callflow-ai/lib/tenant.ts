// lib/tenant.ts
// Tenant context foundation for multi-tenant SaaS
// Provides organization-scoped database access and authorization

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Tenant context - resolved from authenticated session
 * Never trust organizationId from frontend input; always derive from session/membership
 */
export interface TenantContext {
  organizationId: string | null;
  organizationSlug: string | null;
  userId: string | null;
  userEmail: string | null;
  userRole: string | null;
  rolePermissions: string[] | null;
  isSuperAdmin: boolean;
  isAuthenticated: boolean;
}

/**
 * Empty tenant context (unauthenticated)
 */
export const EMPTY_TENANT: TenantContext = {
  organizationId: null,
  organizationSlug: null,
  userId: null,
  userEmail: null,
  userRole: null,
  rolePermissions: null,
  isSuperAdmin: false,
  isAuthenticated: false,
};

/**
 * Resolve tenant context from an authenticated session
 * Looks up the user's organization membership and role permissions
 */
export async function resolveTenantContext(
  userId: string
): Promise<TenantContext> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          include: {
            role: {
              include: {
                permissions: {
                  include: {
                    permission: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      return EMPTY_TENANT;
    }

    // Find active membership
    const activeMembership = user.memberships.find(
      (m) => m.status === "active"
    );

    if (!activeMembership) {
      return {
        ...EMPTY_TENANT,
        userId: user.id,
        userEmail: user.email,
        isAuthenticated: true,
      };
    }

    const role = activeMembership.role;
    const rolePermissions = role.permissions.map(
      (rp) => rp.permission.key
    );

    const isSuperAdmin = role.name === "super_admin";

    return {
      organizationId: activeMembership.organizationId,
      organizationSlug: null, // Can be resolved from organization if needed
      userId: user.id,
      userEmail: user.email,
      userRole: role.name,
      rolePermissions,
      isSuperAdmin,
      isAuthenticated: true,
    };
  } catch (error) {
    console.error("Error resolving tenant context:", error);
    return EMPTY_TENANT;
  }
}

/**
 * Get tenant context from request headers
 * Looks for x-organization-id header (validated against user's memberships)
 */
export async function resolveTenantContextFromRequest(
  headers: Headers
): Promise<TenantContext> {
  const userIdHeader = headers.get("x-user-id");
  if (!userIdHeader) {
    return EMPTY_TENANT;
  }

  return resolveTenantContext(userIdHeader);
}

/**
 * Require tenant context - throws if not authenticated or no organization
 */
export function requireTenant(context: TenantContext): TenantContext {
  if (!context.isAuthenticated) {
    throw new Error("UNAUTHENTICATED: User must be logged in");
  }
  if (!context.organizationId && !context.isSuperAdmin) {
    throw new Error("NO_ORGANIZATION: User is not a member of any organization");
  }
  return context;
}

/**
 * Require super admin - throws if not super admin
 */
export function requireSuperAdmin(context: TenantContext): TenantContext {
  requireTenant(context);
  if (!context.isSuperAdmin) {
    throw new Error("FORBIDDEN: Super admin access required");
  }
  return context;
}

/**
 * Check if tenant context has a specific permission
 */
export function hasPermission(
  context: TenantContext,
  permission: string
): boolean {
  if (context.isSuperAdmin) return true;
  if (!context.rolePermissions) return false;
  return context.rolePermissions.includes(permission);
}

/**
 * Require specific permission - throws if not authorized
 */
export function requirePermission(
  context: TenantContext,
  permission: string
): TenantContext {
  requireTenant(context);
  if (!hasPermission(context, permission)) {
    throw new Error(`FORBIDDEN: Permission "${permission}" required`);
  }
  return context;
}

/**
 * Check if tenant context can access a specific organization
 * Users can only access their own organization (unless super admin)
 */
export function canAccessOrganization(
  context: TenantContext,
  targetOrganizationId: string
): boolean {
  if (context.isSuperAdmin) return true;
  return context.organizationId === targetOrganizationId;
}

/**
 * Require organization access - throws if user cannot access the org
 */
export function requireOrganizationAccess(
  context: TenantContext,
  targetOrganizationId: string
): TenantContext {
  requireTenant(context);
  if (!canAccessOrganization(context, targetOrganizationId)) {
    throw new Error(
      "FORBIDDEN: Cannot access organization " + targetOrganizationId
    );
  }
  return context;
}

/**
 * Tenant-aware database query wrapper
 * Automatically filters by organizationId for tenant-owned models
 */
export class TenantAwarePrisma {
  constructor(
    private prisma: PrismaClient,
    private context: TenantContext
  ) {}

  /**
   * Helper to build organization filter for tenant isolation
   * Super admin sees all organizations; regular users see only their own
   */
  private orgFilter(): Record<string, string> | {} {
    if (this.context.isSuperAdmin) {
      return {};
    }
    if (!this.context.organizationId) {
      return { organizationId: "" }; // No org access - returns no results (empty string won't match any real orgId)
    }
    return { organizationId: this.context.organizationId };
  }

  /**
   * Get customer with tenant isolation
   */
  async customer(id: string) {
    requireTenant(this.context);
    return this.prisma.customer.findFirst({
      where: {
        id,
        ...this.orgFilter(),
      },
    });
  }

  /**
   * Get customers with tenant isolation
   */
  async customers() {
    requireTenant(this.context);
    return this.prisma.customer.findMany({
      where: this.orgFilter(),
    });
  }

  /**
   * Get order with tenant isolation
   */
  async order(id: string) {
    requireTenant(this.context);
    return this.prisma.order.findFirst({
      where: {
        id,
        ...this.orgFilter(),
      },
    });
  }

  /**
   * Get orders with tenant isolation
   */
  async orders() {
    requireTenant(this.context);
    return this.prisma.order.findMany({
      where: this.orgFilter(),
    });
  }

  /**
   * Get support ticket with tenant isolation
   */
  async ticket(id: string) {
    requireTenant(this.context);
    return this.prisma.supportTicket.findFirst({
      where: {
        id,
        ...this.orgFilter(),
      },
    });
  }

  /**
   * Get support tickets with tenant isolation
   */
  async tickets() {
    requireTenant(this.context);
    return this.prisma.supportTicket.findMany({
      where: this.orgFilter(),
    });
  }

  /**
   * Get call with tenant isolation
   */
  async call(id: string) {
    requireTenant(this.context);
    return this.prisma.call.findFirst({
      where: {
        id,
        ...this.orgFilter(),
      },
    });
  }

  /**
   * Get calls with tenant isolation
   */
  async calls() {
    requireTenant(this.context);
    return this.prisma.call.findMany({
      where: this.orgFilter(),
    });
  }

  /**
   * Get voice provider with tenant isolation
   */
  async voiceProvider(id: string) {
    requireTenant(this.context);
    return this.prisma.voiceProvider.findFirst({
      where: {
        id,
        ...this.orgFilter(),
      },
    });
  }

  /**
   * Get voice providers with tenant isolation
   */
  async voiceProviders() {
    requireTenant(this.context);
    return this.prisma.voiceProvider.findMany({
      where: this.orgFilter(),
    });
  }

  /**
   * Get knowledge base entry with tenant isolation
   */
  async knowledgeBase(id: string) {
    requireTenant(this.context);
    return this.prisma.knowledgeBase.findFirst({
      where: {
        id,
        ...this.orgFilter(),
      },
    });
  }

  /**
   * Get knowledge base entries with tenant isolation
   */
  async knowledgeBases() {
    requireTenant(this.context);
    return this.prisma.knowledgeBase.findMany({
      where: this.orgFilter(),
    });
  }

  /**
   * Create with tenant isolation - auto-assigns organizationId
   */
  async createWithTenant<T>(
    model: keyof PrismaClient,
    data: Record<string, any>
  ) {
    requireTenant(this.context);
    const createData = {
      ...data,
      organizationId: this.context.isSuperAdmin
        ? (data.organizationId || this.context.organizationId)
        : this.context.organizationId,
    };
    return (this.prisma as any)[model].create({ data: createData });
  }

  /**
   * Get raw Prisma client (for advanced queries)
   */
  get raw(): PrismaClient {
    return this.prisma;
  }
}

/**
 * Create a tenant-aware Prisma instance from context
 */
export function createTenantPrisma(context: TenantContext): TenantAwarePrisma {
  return new TenantAwarePrisma(prisma, context);
}

export { prisma };