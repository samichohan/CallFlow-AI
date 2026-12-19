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
  userId: string,
  preferredOrgId?: string | null
): Promise<TenantContext> {
  try {
    let resolvedPreferredOrgId = preferredOrgId || null;
    if (!resolvedPreferredOrgId) {
      const latestUserSession = await prisma.userSession.findFirst({
        where: { userId, expiresAt: { gt: new Date() }, activeOrganizationId: { not: null } },
        orderBy: { createdAt: "desc" },
        select: { activeOrganizationId: true },
      });
      if (latestUserSession?.activeOrganizationId) {
        resolvedPreferredOrgId = latestUserSession.activeOrganizationId;
      } else {
        const latestAdminSession = await prisma.adminSession.findFirst({
          where: { adminUserId: userId, expiresAt: { gt: new Date() }, activeOrganizationId: { not: null } },
          orderBy: { createdAt: "desc" },
          select: { activeOrganizationId: true },
        });
        resolvedPreferredOrgId = latestAdminSession?.activeOrganizationId || null;
      }
    }

    let user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          include: {
            organization: { select: { id: true, slug: true } },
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

    // Bridge AdminUser sessions to User memberships (registration creates both records).
    if (!user) {
      const adminUser = await prisma.adminUser.findUnique({ where: { id: userId } });
      if (!adminUser) {
        return EMPTY_TENANT;
      }

      user = await prisma.user.findUnique({
        where: { email: adminUser.email.toLowerCase() },
        include: {
          memberships: {
            include: {
              organization: { select: { id: true, slug: true } },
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
          let fallbackOrgId: string | null = null;
          let fallbackOrgSlug: string | null = null;
          if (adminUser.role === "super_admin") {
            const defaultOrg = await prisma.organization.findFirst({
              orderBy: { createdAt: "asc" },
            });
            fallbackOrgId = defaultOrg?.id ?? null;
            fallbackOrgSlug = defaultOrg?.slug ?? null;
          }
          return {
            ...EMPTY_TENANT,
            organizationId: fallbackOrgId,
            organizationSlug: fallbackOrgSlug,
            userId: adminUser.id,
            userEmail: adminUser.email,
            userRole: adminUser.role,
            isSuperAdmin: adminUser.role === "super_admin",
            isAuthenticated: true,
          };
        }
        // AdminUser session mapped to User via email bridge.
        // If the AdminUser is a super_admin, grant super_admin status
        // while preserving active organization context (or falling back to default org).
        if (adminUser.role === "super_admin") {
          const activeMembership =
            (resolvedPreferredOrgId
              ? user.memberships.find((m) => m.status === "active" && m.organizationId === resolvedPreferredOrgId)
              : null) || user.memberships.find((m) => m.status === "active");
          let orgId = resolvedPreferredOrgId || activeMembership?.organizationId || null;
          let orgSlug: string | null = null;
          if (!orgId) {
            const defaultOrg = await prisma.organization.findFirst({
              orderBy: { createdAt: "asc" },
            });
            orgId = defaultOrg?.id ?? null;
            orgSlug = defaultOrg?.slug ?? null;
          } else {
            const orgRow = await prisma.organization.findUnique({
              where: { id: orgId },
              select: { slug: true },
            });
            orgSlug = orgRow?.slug ?? null;
          }
          const rolePermissions = user.memberships.flatMap((m) =>
            m.role.permissions.map((rp) => rp.permission.key)
          );
          return {
            ...EMPTY_TENANT,
            organizationId: orgId,
            organizationSlug: orgSlug,
            userId: adminUser.id,
            userEmail: adminUser.email,
            userRole: "super_admin",
            rolePermissions,
            isSuperAdmin: true,
            isAuthenticated: true,
          };
        }
      }

      // Find active membership (preferring session's activeOrganizationId if user is an active member)
      const activeMembership =
        (resolvedPreferredOrgId
          ? user.memberships.find((m) => m.status === "active" && m.organizationId === resolvedPreferredOrgId)
          : null) || user.memberships.find((m) => m.status === "active");

      if (!activeMembership) {
        return {
          ...EMPTY_TENANT,
          userId: user.id,
          userEmail: user.email,
          userRole: null,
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
        organizationSlug: (activeMembership as any).organization?.slug ?? null,
        userId: user.id,
        userEmail: user.email,
        userRole: activeMembership.role.name,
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
        return { organizationId: "" };
      }
      return { organizationId: this.context.organizationId };
    }

    /** Get raw Prisma client (for advanced queries) */
    get raw(): PrismaClient {
      return this.prisma;
    }

    // ─────────────────────────────────────────────────────────────────
    // Convenience methods with automatic tenant isolation
    // ─────────────────────────────────────────────────────────────────

    /** Get customers filtered by organization */
    async customers() {
      return this.prisma.customer.findMany({ where: this.orgFilter() });
    }

    /** Get support tickets filtered by organization */
    async tickets() {
      return this.prisma.supportTicket.findMany({ where: this.orgFilter() });
    }

    /** Get orders filtered by organization */
    async orders() {
      return this.prisma.order.findMany({ where: this.orgFilter() });
    }

    /** Get leads filtered by organization */
    async leads() {
      return this.prisma.lead.findMany({ where: this.orgFilter() });
    }

    /** Get deals filtered by organization */
    async deals() {
      return this.prisma.deal.findMany({ where: this.orgFilter() });
    }

    /** Get calls filtered by organization */
    async calls() {
      return this.prisma.call.findMany({ where: this.orgFilter() });
    }

    /** Get activities filtered by organization */
    async activities() {
      return this.prisma.activity.findMany({ where: this.orgFilter() });
    }

    /** Get departments filtered by organization */
    async departments() {
      return this.prisma.department.findMany({ where: this.orgFilter() });
    }

    /** Get designations filtered by organization */
    async designations() {
      return this.prisma.designation.findMany({ where: this.orgFilter() });
    }

    /** Get branches filtered by organization */
    async branches() {
      return this.prisma.branch.findMany({ where: this.orgFilter() });
    }

    /** Get employees filtered by organization */
    async employees() {
      return this.prisma.employee.findMany({ where: this.orgFilter() });
    }

    /** Get job postings filtered by organization */
    async jobPostings() {
      return this.prisma.jobPosting.findMany({ where: this.orgFilter() });
    }

    /** Get job applications filtered by organization */
    async jobApplications() {
      return this.prisma.jobApplication.findMany({ where: this.orgFilter() });
    }

    /** Get interviews filtered by organization */
    async interviews() {
      return this.prisma.interview.findMany({ where: this.orgFilter() });
    }

    /** Get attendance records filtered by organization */
    async attendances() {
      return this.prisma.attendance.findMany({ where: this.orgFilter() });
    }

    /** Get leave requests filtered by organization */
    async leaveRequests() {
      return this.prisma.leaveRequest.findMany({ where: this.orgFilter() });
    }

    /** Get leave types filtered by organization */
    async leaveTypes() {
      return this.prisma.leaveType.findMany({ where: this.orgFilter() });
    }

    /** Get leave balances filtered by organization */
    async leaveBalances() {
      return this.prisma.leaveBalance.findMany({ where: this.orgFilter() });
    }

    /** Get holidays filtered by organization */
    async holidays() {
      return this.prisma.holiday.findMany({ where: this.orgFilter() });
    }

    /** Get salary structures filtered by organization */
    async salaryStructures() {
      return this.prisma.salaryStructure.findMany({ where: this.orgFilter() });
    }

    /** Get payroll periods filtered by organization */
    async payrollPeriods() {
      return this.prisma.payrollPeriod.findMany({ where: this.orgFilter() });
    }

    /** Get payroll records filtered by organization */
    async payrollRecords() {
      return this.prisma.payrollRecord.findMany({ where: this.orgFilter() });
    }

    /** Get payslips filtered by organization */
    async payslips() {
      return this.prisma.payslip.findMany({ where: this.orgFilter() });
    }

    /** Get employee goals filtered by organization */
    async employeeGoals() {
      return this.prisma.employeeGoal.findMany({ where: this.orgFilter() });
    }

    /** Get performance reviews filtered by organization */
    async performanceReviews() {
      return this.prisma.performanceReview.findMany({ where: this.orgFilter() });
    }

    /** Get employee documents filtered by organization */
    async employeeDocuments() {
      return this.prisma.employeeDocument.findMany({ where: this.orgFilter() });
    }

    /** Get HR notifications filtered by organization */
    async hrNotifications() {
      return this.prisma.hRNotification.findMany({ where: this.orgFilter() });
    }

    /** Get pipeline stages filtered by organization */
    async pipelineStages() {
      return this.prisma.pipelineStage.findMany({ where: this.orgFilter() });
    }

    /** Get pipelines filtered by organization */
    async pipelines() {
      return this.prisma.pipeline.findMany({ where: this.orgFilter() });
    }
  }

  /**
   * Create a tenant-aware Prisma instance from context
   */
  export function createTenantPrisma(context: TenantContext): TenantAwarePrisma {
    return new TenantAwarePrisma(prisma, context);
  }