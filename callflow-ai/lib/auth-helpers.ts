// lib/auth-helpers.ts
// Helper functions to bridge AdminUser and TenantContext

import { AdminUser } from "@/lib/auth";
import { TenantContext, canAccessOrganization, hasPermission } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";

/**
 * Convert AdminUser to TenantContext by resolving memberships
 */
export async function adminToTenantContext(admin: AdminUser): Promise<TenantContext> {
  try {
    const user = await prisma.user.findUnique({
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

    if (!user) {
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

    // Find active membership
    const activeMembership = user.memberships.find(
      (m) => m.status === "active"
    );

    if (!activeMembership) {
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