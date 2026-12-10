// lib/tools.ts - CRM Tools Tests (requires database)
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { 
  executeCreateCustomer,
  executeLookupCustomer,
  executeUpdateCustomer,
  executeCreateSupportTicket,
  executeLookupSupportTicket,
  executeUpdateSupportTicket,
  executeGetLatestOrder,
  executeLookupOrder,
  executeGetCustomerOrders,
  executeCreateOrder,
  executeUpdateOrder,
} from '../../lib/tools';

const prisma = new PrismaClient();
const TEST_ORG = 'org_crm_tools_test';
const TEST_PHONE = '+19999999999';

beforeAll(async () => {
  await prisma.customer.deleteMany({ where: { organizationId: TEST_ORG } });
  await prisma.supportTicket.deleteMany({ where: { organizationId: TEST_ORG } });
  await prisma.order.deleteMany({ where: { organizationId: TEST_ORG } });
});

afterAll(async () => {
  await prisma.customer.deleteMany({ where: { organizationId: TEST_ORG } });
  await prisma.supportTicket.deleteMany({ where: { organizationId: TEST_ORG } });
  await prisma.order.deleteMany({ where: { organizationId: TEST_ORG } });
  await prisma.$disconnect();
});

beforeEach(async () => {
  await prisma.customer.deleteMany({ where: { organizationId: TEST_ORG } });
  await prisma.supportTicket.deleteMany({ where: { organizationId: TEST_ORG } });
  await prisma.order.deleteMany({ where: { organizationId: TEST_ORG } });
});

describe('CRM Tools - 11 Voice Tools Integration', () => {
  let customerId: string;

  it('1. create_customer should create new customer', async () => {
    const result = await executeCreateCustomer({
      full_name: 'Test Customer',
      phone: TEST_PHONE,
      email: 'test@crmtools.com',
      company: 'Test Company',
      organization_id: TEST_ORG,
    });
    
    expect(result.success).toBe(true);
    expect(result.already_exists).toBe(false);
    expect(result.customer_id).toBeDefined();
    customerId = result.customer_id!;
  });

  it('2. create_customer should detect duplicate', async () => {
    const result = await executeCreateCustomer({
      full_name: 'Test Customer',
      phone: TEST_PHONE,
      organization_id: TEST_ORG,
    });
    
    expect(result.success).toBe(true);
    expect(result.already_exists).toBe(true);
    expect(result.customer_id).toBe(customerId);
  });

  it('3. lookup_customer should find customer by phone', async () => {
    const result = await executeLookupCustomer({
      phone: TEST_PHONE,
      organization_id: TEST_ORG,
    });
    
    expect(result.success).toBe(true);
    expect(result.found).toBe(true);
    expect(result.customer_id).toBe(customerId);
    expect(result.full_name).toBe('Test Customer');
  });

  it('4. update_customer should update customer fields', async () => {
    const result = await executeUpdateCustomer({
      customer_id: customerId,
      full_name: 'Updated Customer Name',
      email: 'updated@crmtools.com',
      organization_id: TEST_ORG,
    });
    
    expect(result.success).toBe(true);
    expect(result.full_name).toBe('Updated Customer Name');
    expect(result.email).toBe('updated@crmtools.com');
  });

  it('5. create_support_ticket should create ticket', async () => {
    const result = await executeCreateSupportTicket({
      subject: 'Test Ticket',
      description: 'Test description for ticket',
      priority: 'high',
      customer_id: customerId,
      organization_id: TEST_ORG,
    });
    
    expect(result.success).toBe(true);
    expect(result.ticket_id).toBeDefined();
    expect(result.subject).toBe('Test Ticket');
    expect(result.priority).toBe('high');
  });

  it('6. lookup_support_ticket should find ticket by ID', async () => {
    // First create a ticket
    const createResult = await executeCreateSupportTicket({
      subject: 'Lookup Test Ticket',
      description: 'Description',
      priority: 'medium',
      customer_id: customerId,
      organization_id: TEST_ORG,
    });
    
    const result = await executeLookupSupportTicket({
      ticket_id: createResult.ticket_id!,
      organization_id: TEST_ORG,
    });
    
    expect(result.success).toBe(true);
    expect(result.found).toBe(true);
    expect(result.ticket_id).toBe(createResult.ticket_id);
    expect(result.subject).toBe('Lookup Test Ticket');
  });

  it('7. update_support_ticket should update ticket status', async () => {
    const createResult = await executeCreateSupportTicket({
      subject: 'Update Test Ticket',
      description: 'Description',
      priority: 'low',
      customer_id: customerId,
      organization_id: TEST_ORG,
    });
    
    const result = await executeUpdateSupportTicket({
      ticket_id: createResult.ticket_id!,
      status: 'resolved',
      organization_id: TEST_ORG,
    });
    
    expect(result.success).toBe(true);
    expect(result.status).toBe('resolved');
  });

  it('8. create_order should create order with items', async () => {
    const result = await executeCreateOrder({
      phone: TEST_PHONE,
      productName: 'Test Product',
      quantity: 3,
      unit_price: 49.99,
      delivery_method: 'express',
      organization_id: TEST_ORG,
    });
    
    expect(result.success).toBe(true);
    expect(result.order_number).toBeDefined();
    expect(result.total_amount).toBe(149.97);
  });

  it('9. lookup_order should find order by order_number', async () => {
    const createResult = await executeCreateOrder({
      phone: TEST_PHONE,
      productName: 'Lookup Product',
      quantity: 1,
      unit_price: 99.99,
      delivery_method: 'standard',
      organization_id: TEST_ORG,
    });
    
    const result = await executeLookupOrder({
      order_number: createResult.order_number!,
      organization_id: TEST_ORG,
    });
    
    expect(result.success).toBe(true);
    expect(result.found).toBe(true);
    expect(result.order_number).toBe(createResult.order_number);
    expect(result.items).toBeDefined();
    expect(result.items!.length).toBe(1);
  });

  it('10. get_customer_orders should return all orders for customer', async () => {
    const result = await executeGetCustomerOrders({
      phone: TEST_PHONE,
      organization_id: TEST_ORG,
    });
    
    expect(result.success).toBe(true);
    expect(result.orders).toBeDefined();
    expect(result.orders!.length).toBeGreaterThanOrEqual(2); // from previous tests
    expect(result.order_count).toBeGreaterThanOrEqual(2);
  });

  it('11. update_order should update order status', async () => {
    const createResult = await executeCreateOrder({
      phone: TEST_PHONE,
      productName: 'Update Product',
      quantity: 1,
      unit_price: 199.99,
      delivery_method: 'standard',
      organization_id: TEST_ORG,
    });
    
    const result = await executeUpdateOrder({
      order_number: createResult.order_number!,
      status: 'shipped',
      organization_id: TEST_ORG,
    });
    
    expect(result.success).toBe(true);
    expect(result.status).toBe('shipped');
  });

  it('should enforce tenant isolation - org A cannot access org B data', async () => {
    const OTHER_ORG = 'org_crm_tools_other';
    await prisma.customer.deleteMany({ where: { organizationId: OTHER_ORG } });
    
    // Create customer in other org
    await prisma.customer.create({
      data: {
        fullName: 'Other Org Customer',
        phone: '+18888888888',
        organizationId: OTHER_ORG,
        status: 'active',
      },
    });
    
    // Try to lookup from test org - should not find
    const result = await executeLookupCustomer({
      phone: '+18888888888',
      organization_id: TEST_ORG,
    });
    
    expect(result.found).toBe(false);
    expect(result.success).toBe(true);
    
    await prisma.customer.deleteMany({ where: { organizationId: OTHER_ORG } });
  });
});