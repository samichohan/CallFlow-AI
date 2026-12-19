// lib/auth-helpers.ts
// Helper functions to bridge AdminUser and TenantContext

import { AdminUser } from "@/lib/auth";
import { TenantContext, canAccessOrganization, hasPermission } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";

export async function resolveAdminUserRecord(admin: AdminUser) {
  // Prefer direct ID match; fall back to email bridge (registration creates AdminUser + User).
  const byId = await prisma.user.findUnique({ where: { id: admin.id } });
  if (byId) return byId;
  return prisma.user.findUnique({ where: { email: admin.email.toLowerCase() } });
}

export async function resolveAdminActiveMembership(admin: AdminUser) {
  const user = await resolveAdminUserRecord(admin);
  if (!user) return null;
  return prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "active" },
    include: { organization: true, role: true, user: true },
  });
}

/**
 * Convert AdminUser to TenantContext by resolving memberships
 */
export async function adminToTenantContext(admin: AdminUser): Promise<TenantContext> {
  try {
    let user = await prisma.user.findUnique({
      where: { id: admin.id },
      include: {
        memberships: {
          include: {
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    // Bridge AdminUser -> User by email when IDs differ (registration flow).
    if (!user) {
      user = await prisma.user.findUnique({
        where: { email: admin.email.toLowerCase() },
        include: {
          memberships: {
            include: {
              role: {
                include: {
                  permissions: {
                    include: { permission: true },
                  },
                },
              },
            },
          },
        },
      });
    }

    if (!user) {
      let fallbackOrgId: string | null = null;
      let fallbackOrgSlug: string | null = null;
      if (admin.role === "super_admin") {
        const defaultOrg = await prisma.organization.findFirst({
          orderBy: { createdAt: "asc" },
        });
        fallbackOrgId = defaultOrg?.id ?? null;
        fallbackOrgSlug = defaultOrg?.slug ?? null;
      }
      return {
        organizationId: fallbackOrgId,
        organizationSlug: fallbackOrgSlug,
        userId: admin.id,
        userEmail: admin.email,
        userRole: admin.role,
        rolePermissions: [],
        isSuperAdmin: admin.role === "super_admin",
        isAuthenticated: true,
      };
    }

    // Find active membership
    const activeMembership = user.memberships.find(
      (m) => m.status === "active"
    );

    if (!activeMembership) {
      let fallbackOrgId: string | null = null;
      let fallbackOrgSlug: string | null = null;
      if (admin.role === "super_admin") {
        const defaultOrg = await prisma.organization.findFirst({
          orderBy: { createdAt: "asc" },
        });
        fallbackOrgId = defaultOrg?.id ?? null;
        fallbackOrgSlug = defaultOrg?.slug ?? null;
      }
      return {
        organizationId: fallbackOrgId,
        organizationSlug: fallbackOrgSlug,
        userId: admin.id,
        userEmail: admin.email,
        userRole: admin.role,
        rolePermissions: [],
        isSuperAdmin: admin.role === "super_admin",
        isAuthenticated: true,
      };
    }

    const role = activeMembership.role;
    const rolePermissions = role.permissions.map(
      (rp) => rp.permission.key
    );

    const isSuperAdmin = role.name === "super_admin" || admin.role === "super_admin";

    return {
      organizationId: activeMembership.organizationId,
      organizationSlug: null,
      userId: admin.id,
      userEmail: admin.email,
      userRole: role.name,
      rolePermissions,
      isSuperAdmin,
      isAuthenticated: true,
    };
  } catch (error) {
    console.error("Error converting admin to tenant context:", error);
    return {
      organizationId: null,
      organizationSlug: null,
      userId: admin.id,
      userEmail: admin.email,
      userRole: admin.role,
      rolePermissions: [],
      isSuperAdmin: admin.role === "super_admin",
      isAuthenticated: true,
    };
  }
}

/**
 * Check if admin can access organization
 */
export async function adminCanAccessOrganization(admin: AdminUser, targetOrganizationId: string): Promise<boolean> {
  const context = await adminToTenantContext(admin);
  return canAccessOrganization(context, targetOrganizationId);
}

/**
 * Check if admin has permission
 */
export async function adminHasPermission(admin: AdminUser, permission: string): Promise<boolean> {
  const context = await adminToTenantContext(admin);
  return hasPermission(context, permission);
}

/**
 * Require organization access for admin
 */
export async function requireAdminOrganizationAccess(admin: AdminUser, targetOrganizationId: string): Promise<void> {
  const hasAccess = await adminCanAccessOrganization(admin, targetOrganizationId);
  if (!hasAccess) {
    throw new Error("FORBIDDEN: Cannot access this organization");
  }
}