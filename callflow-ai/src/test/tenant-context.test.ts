// lib/tenant.ts - Tenant Context Tests
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { requireTenant, requirePermission, requireSuperAdmin, hasPermission, canAccessOrganization } from '../../lib/tenant';

describe('Tenant Context', () => {
  const baseContext = {
    organizationId: 'org_test_001',
    organizationSlug: 'test-org',
    userId: 'user_test_001',
    userEmail: 'test@testorg.com',
    userRole: 'agent',
    rolePermissions: ['crm:customers:read', 'crm:customers:create', 'voice:calls:read'],
    isSuperAdmin: false,
    isAuthenticated: true,
  };

  beforeEach(() => {
    // Reset context before each test
  });

  afterEach(() => {
    // Clean up after each test
  });

  describe('requireTenant', () => {
    it('should return context when authenticated with organization', () => {
      const result = requireTenant(baseContext);
      expect(result.organizationId).toBe('org_test_001');
      expect(result.isAuthenticated).toBe(true);
    });

    it('should throw when not authenticated', () => {
      const ctx = { ...baseContext, isAuthenticated: false, organizationId: null };
      expect(() => requireTenant(ctx)).toThrow('UNAUTHENTICATED');
    });

    it('should throw when no organization', () => {
      const ctx = { ...baseContext, isAuthenticated: true, organizationId: null };
      expect(() => requireTenant(ctx)).toThrow('NO_ORGANIZATION');
    });
  });

  describe('hasPermission', () => {
    it('should return true when user has permission', () => {
      expect(hasPermission(baseContext, 'crm:customers:read')).toBe(true);
      expect(hasPermission(baseContext, 'crm:customers:create')).toBe(true);
    });

    it('should return false when user does not have permission', () => {
      expect(hasPermission(baseContext, 'voice:providers:manage')).toBe(false);
      expect(hasPermission(baseContext, 'finance:invoices:create')).toBe(false);
    });

    it('should return false for unauthenticated user', () => {
      const ctx = { ...baseContext, isAuthenticated: false, rolePermissions: [] };
      expect(hasPermission(ctx, 'crm:customers:read')).toBe(false);
    });
  });

  describe('canAccessOrganization', () => {
    it('should return true for same organization', () => {
      expect(canAccessOrganization(baseContext, 'org_test_001')).toBe(true);
    });

    it('should return false for different organization', () => {
      expect(canAccessOrganization(baseContext, 'org_other_002')).toBe(false);
    });

    it('should return true for super admin accessing any org', () => {
      const superAdminCtx = { ...baseContext, isSuperAdmin: true, organizationId: 'org_super_001' };
      expect(canAccessOrganization(superAdminCtx, 'org_any_other')).toBe(true);
    });
  });

  describe('requirePermission', () => {
    it('should return context when user has permission', () => {
      const result = requirePermission(baseContext, 'crm:customers:read');
      expect(result.isAuthenticated).toBe(true);
    });

    it('should throw when user lacks permission', () => {
      expect(() => requirePermission(baseContext, 'voice:providers:manage')).toThrow('FORBIDDEN');
    });
  });

  describe('requireSuperAdmin', () => {
    it('should return context for super admin', () => {
      const superAdminCtx = { ...baseContext, isSuperAdmin: true };
      const result = requireSuperAdmin(superAdminCtx);
      expect(result.isSuperAdmin).toBe(true);
    });

    it('should throw for non-super admin', () => {
      expect(() => requireSuperAdmin(baseContext)).toThrow('FORBIDDEN');
    });
  });
});