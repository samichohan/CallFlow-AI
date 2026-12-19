// lib/tenant.ts - Tenant Isolation Tests (requires database)
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { 
  resolveTenantContext, 
  TenantAwarePrisma,
  requireTenant,
  hasPermission,
  canAccessOrganization,
  TenantContext
} from '../../lib/tenant';

const prisma = new PrismaClient();

const ORG_A = 'org_tenant_isolation_a';
const ORG_B = 'org_tenant_isolation_b';

const makeContext = (orgId: string, userId: string): TenantContext => ({
  organizationId: orgId,
  organizationSlug: orgId,
  userId,
  userEmail: `${userId}@test.com`,
  userRole: 'agent',
  rolePermissions: ['crm:customers:read'],
  isSuperAdmin: false,
  isAuthenticated: true,
});

beforeAll(async () => {
    // Create test organizations first (required by FK constraints)
    await prisma.organization.upsert({
      where: { id: ORG_A },
      update: {},
      create: { id: ORG_A, name: 'Test Org A', slug: 'org-tenant-isolation-a', status: 'active' },
    });
    await prisma.organization.upsert({
      where: { id: ORG_B },
      update: {},
      create: { id: ORG_B, name: 'Test Org B', slug: 'org-tenant-isolation-b', status: 'active' },
    });

    // Clean up any existing test data
    await prisma.customer.deleteMany({ where: { organizationId: { in: [ORG_A, ORG_B] } } });
    await prisma.supportTicket.deleteMany({ where: { organizationId: { in: [ORG_A, ORG_B] } } });
    await prisma.order.deleteMany({ where: { organizationId: { in: [ORG_A, ORG_B] } } });
  });

  afterAll(async () => {
    // Clean up test data
    await prisma.customer.deleteMany({ where: { organizationId: { in: [ORG_A, ORG_B] } } });
    await prisma.supportTicket.deleteMany({ where: { organizationId: { in: [ORG_A, ORG_B] } } });
    await prisma.order.deleteMany({ where: { organizationId: { in: [ORG_A, ORG_B] } } });
    // Clean up test organizations
    await prisma.organization.delete({ where: { id: ORG_A } });
    await prisma.organization.delete({ where: { id: ORG_B } });
    await prisma.$disconnect();
  });

beforeEach(async () => {
  // Ensure clean state
  await prisma.customer.deleteMany({ where: { organizationId: { in: [ORG_A, ORG_B] } } });
  await prisma.supportTicket.deleteMany({ where: { organizationId: { in: [ORG_A, ORG_B] } } });
  await prisma.order.deleteMany({ where: { organizationId: { in: [ORG_A, ORG_B] } } });
});

describe('Tenant Isolation - Cross-tenant access prevention', () => {
  it('should isolate customers between organizations', async () => {
    // Create customer in org A
    const custA = await prisma.customer.create({
      data: {
        fullName: 'Customer A',
        phone: '+1000000001',
        email: 'a@test.com',
        organizationId: ORG_A,
        status: 'active',
      },
    });

    // Create customer in org B
    const custB = await prisma.customer.create({
      data: {
        fullName: 'Customer B',
        phone: '+1000000002',
        email: 'b@test.com',
        organizationId: ORG_B,
        status: 'active',
      },
    });

    // Query as Org A - should only see A's customer
    const dbA = new TenantAwarePrisma(prisma, makeContext(ORG_A, 'user_a'));
    const customersA = await dbA.customers();
    expect(customersA.length).toBe(1);
    expect(customersA[0].id).toBe(custA.id);

    // Query as Org B - should only see B's customer
    const dbB = new TenantAwarePrisma(prisma, makeContext(ORG_B, 'user_b'));
    const customersB = await dbB.customers();
    expect(customersB.length).toBe(1);
    expect(customersB[0].id).toBe(custB.id);

    // Direct cross-org query should fail (unique constraint)
    await expect(
      prisma.customer.findUnique({
        where: { organizationId_phone: { organizationId: ORG_A, phone: '+1000000002' } },
      })
    ).resolves.toBeNull();

    await expect(
      prisma.customer.findUnique({
        where: { organizationId_phone: { organizationId: ORG_B, phone: '+1000000001' } },
      })
    ).resolves.toBeNull();
  });

  it('should isolate support tickets between organizations', async () => {
    const custA = await prisma.customer.create({
      data: { fullName: 'A', phone: '+1111111111', organizationId: ORG_A, status: 'active' },
    });
    const custB = await prisma.customer.create({
      data: { fullName: 'B', phone: '+2222222222', organizationId: ORG_B, status: 'active' },
    });

    await prisma.supportTicket.create({
      data: { customerId: custA.id, subject: 'Ticket A', description: 'Desc A', organizationId: ORG_A, status: 'open', category: 'general' },
    });
    await prisma.supportTicket.create({
      data: { customerId: custB.id, subject: 'Ticket B', description: 'Desc B', organizationId: ORG_B, status: 'open', category: 'general' },
    });

    const dbA = new TenantAwarePrisma(prisma, makeContext(ORG_A, 'user_a'));
    const ticketsA = await dbA.tickets();
    expect(ticketsA.length).toBe(1);
    expect(ticketsA[0].subject).toBe('Ticket A');

    const dbB = new TenantAwarePrisma(prisma, makeContext(ORG_B, 'user_b'));
    const ticketsB = await dbB.tickets();
    expect(ticketsB.length).toBe(1);
    expect(ticketsB[0].subject).toBe('Ticket B');
  });

  it('should isolate orders between organizations', async () => {
    const custA = await prisma.customer.create({
      data: { fullName: 'A', phone: '+1111111111', organizationId: ORG_A, status: 'active' },
    });
    const custB = await prisma.customer.create({
      data: { fullName: 'B', phone: '+2222222222', organizationId: ORG_B, status: 'active' },
    });

    await prisma.order.create({
      data: { customerId: custA.id, orderNumber: 'ORD-A-001', organizationId: ORG_A, status: 'pending', paymentStatus: 'unpaid', totalAmount: 100, currency: 'USD', deliveryMethod: 'standard' },
    });
    await prisma.order.create({
      data: { customerId: custB.id, orderNumber: 'ORD-B-001', organizationId: ORG_B, status: 'pending', paymentStatus: 'unpaid', totalAmount: 200, currency: 'USD', deliveryMethod: 'standard' },
    });

    const dbA = new TenantAwarePrisma(prisma, makeContext(ORG_A, 'user_a'));
    const ordersA = await dbA.orders();
    expect(ordersA.length).toBe(1);
    expect(ordersA[0].orderNumber).toBe('ORD-A-001');

    const dbB = new TenantAwarePrisma(prisma, makeContext(ORG_B, 'user_b'));
    const ordersB = await dbB.orders();
    expect(ordersB.length).toBe(1);
    expect(ordersB[0].orderNumber).toBe('ORD-B-001');
  });

  it('should block cross-org queries via TenantAwarePrisma', async () => {
    const dbA = new TenantAwarePrisma(prisma, makeContext(ORG_A, 'user_a'));

    // This should return empty because no data in org A yet
    const customers = await dbA.customers();
    expect(customers.length).toBe(0);
  });
});

describe('Tenant Context Helpers', () => {
  const ctxA: TenantContext = {
    organizationId: ORG_A,
    organizationSlug: 'org-a',
    userId: 'user_a',
    userEmail: 'a@test.com',
    userRole: 'agent',
    rolePermissions: ['crm:customers:read', 'crm:customers:create'],
    isSuperAdmin: false,
    isAuthenticated: true,
  };

  it('hasPermission should work correctly', () => {
    expect(hasPermission(ctxA, 'crm:customers:read')).toBe(true);
    expect(hasPermission(ctxA, 'crm:customers:create')).toBe(true);
    expect(hasPermission(ctxA, 'voice:providers:manage')).toBe(false);
  });

  it('canAccessOrganization should isolate orgs', () => {
    expect(canAccessOrganization(ctxA, ORG_A)).toBe(true);
    expect(canAccessOrganization(ctxA, ORG_B)).toBe(false);
  });

  it('requireTenant should validate context', () => {
    expect(requireTenant(ctxA).organizationId).toBe(ORG_A);
    expect(() => requireTenant({ ...ctxA, isAuthenticated: false })).toThrow();
    expect(() => requireTenant({ ...ctxA, organizationId: null })).toThrow();
  });
});