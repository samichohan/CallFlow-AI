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
  executeCreateLead,
  executeLookupLead,
  executeUpdateLead,
  executeConvertLead,
  executeCreatePipeline,
  executeLookupPipeline,
  executeCreatePipelineStage,
  executeCreateDeal,
  executeLookupDeal,
  executeUpdateDeal,
  executeCreateActivity,
  executeLookupActivity,
} from '../../lib/tools';

const prisma = new PrismaClient();
const TEST_ORG = 'org_crm_tools_test';
const TEST_PHONE = '+19999999999';

beforeAll(async () => {
    // Create test organization first (required by FK constraints)
    await prisma.organization.upsert({
      where: { id: TEST_ORG },
      update: {},
      create: { id: TEST_ORG, name: 'CRM Tools Test Org', slug: 'org-crm-tools-test', status: 'active' },
    });

    await prisma.customer.deleteMany({ where: { organizationId: TEST_ORG } });
    await prisma.supportTicket.deleteMany({ where: { organizationId: TEST_ORG } });
    await prisma.order.deleteMany({ where: { organizationId: TEST_ORG } });
  });

  afterAll(async () => {
    await prisma.activity.deleteMany({ where: { organizationId: TEST_ORG } });
    await prisma.deal.deleteMany({ where: { organizationId: TEST_ORG } });
    await prisma.pipelineStage.deleteMany({ where: { pipeline: { organizationId: TEST_ORG } } });
    await prisma.pipeline.deleteMany({ where: { organizationId: TEST_ORG } });
    await prisma.lead.deleteMany({ where: { organizationId: TEST_ORG } });
    await prisma.customer.deleteMany({ where: { organizationId: TEST_ORG } });
    await prisma.supportTicket.deleteMany({ where: { organizationId: TEST_ORG } });
    await prisma.order.deleteMany({ where: { organizationId: TEST_ORG } });
    // Clean up test organization
    await prisma.organization.delete({ where: { id: TEST_ORG } });
    await prisma.$disconnect();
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
    expect(result.total_amount).toBe('$149.97');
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
    
    // Create other org
    await prisma.organization.upsert({
      where: { id: OTHER_ORG },
      update: {},
      create: { id: OTHER_ORG, name: 'Other CRM Test Org', slug: 'org-crm-tools-other', status: 'active' },
    });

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
    await prisma.organization.delete({ where: { id: OTHER_ORG } });
  });
});

describe('CRM Tools - Phase 3 Lead, Pipeline, Deal & Activity Voice Tools (12-23)', () => {
  let leadId: string;
  let pipelineId: string;
  let stageId: string;
  let stage2Id: string;
  let dealId: string;

  it('12. create_lead should create a new lead', async () => {
    const result = await executeCreateLead({
      full_name: 'Phase3 Lead',
      phone: '+17775550101',
      email: 'lead3@crmtools.com',
      company: 'Acme Leads',
      source: 'voice_inbound',
      organization_id: TEST_ORG,
    });
    expect(result.success).toBe(true);
    expect(result.lead_id).toBeDefined();
    leadId = result.lead_id;
  });

  it('13. lookup_lead should find lead by ID', async () => {
    const result = await executeLookupLead({
      lead_id: leadId,
      organization_id: TEST_ORG,
    });
    expect(result.success).toBe(true);
    expect(result.found).toBe(true);
    expect(result.full_name).toBe('Phase3 Lead');
  });

  it('14. update_lead should update status and score', async () => {
    const result = await executeUpdateLead({
      lead_id: leadId,
      status: 'qualified',
      score: 85,
      organization_id: TEST_ORG,
    });
    expect(result.success).toBe(true);
    expect(result.status).toBe('qualified');
    expect(result.score).toBe(85);
  });

  it('15. convert_lead should convert lead into customer', async () => {
    const result = await executeConvertLead({
      lead_id: leadId,
      organization_id: TEST_ORG,
    });
    expect(result.success).toBe(true);
    expect(result.customer_id).toBeDefined();
  });

  it('16. create_pipeline should create a sales pipeline', async () => {
    const result = await executeCreatePipeline({
      name: 'Voice Test Pipeline',
      organization_id: TEST_ORG,
    });
    expect(result.success).toBe(true);
    expect(result.pipeline_id).toBeDefined();
    pipelineId = result.pipeline_id;
  });

  it('17. create_pipeline_stage should add stages to pipeline', async () => {
    const s1 = await executeCreatePipelineStage({
      pipeline_id: pipelineId,
      name: 'Discovery',
      probability: 20,
    });
    expect(s1.success).toBe(true);
    stageId = s1.stage_id;

    const s2 = await executeCreatePipelineStage({
      pipeline_id: pipelineId,
      name: 'Closed Won',
      probability: 100,
      isClosed: true,
      isWon: true,
    });
    expect(s2.success).toBe(true);
    stage2Id = s2.stage_id;
  });

  it('18. lookup_pipeline should return pipeline with stages', async () => {
    const result = await executeLookupPipeline({ organization_id: TEST_ORG });
    expect(result.success).toBe(true);
    const found = result.pipelines.find((p: any) => p.id === pipelineId);
    expect(found).toBeDefined();
    expect(found.stageCount).toBe(2);
  });

  it('19. create_deal should create a deal in pipeline stage', async () => {
    const result = await executeCreateDeal({
      name: 'Enterprise Voice Deal',
      pipeline_id: pipelineId,
      stage_id: stageId,
      value: 12000,
      probability: 20,
      organization_id: TEST_ORG,
    });
    expect(result.success).toBe(true);
    expect(result.deal_id).toBeDefined();
    dealId = result.deal_id;
  });

  it('20. lookup_deal should retrieve deal details', async () => {
    const result = await executeLookupDeal({
      deal_id: dealId,
      organization_id: TEST_ORG,
    });
    expect(result.success).toBe(true);
    expect(result.found).toBe(true);
    expect(result.name).toBe('Enterprise Voice Deal');
  });

  it('21. update_deal should advance deal stage and value', async () => {
    const result = await executeUpdateDeal({
      deal_id: dealId,
      stage_id: stage2Id,
      value: 15000,
      probability: 100,
      organization_id: TEST_ORG,
    });
    expect(result.success).toBe(true);
    expect(result.value).toBe(15000);
    expect(result.stage).toBe('Closed Won');
  });

  it('22. create_activity should log an activity on the deal', async () => {
    const result = await executeCreateActivity({
      type: 'call',
      subject: 'Discovery call completed',
      description: 'Customer approved proposal',
      entity_type: 'deal',
      entity_id: dealId,
      organization_id: TEST_ORG,
    });
    expect(result.success).toBe(true);
    expect(result.activity_id).toBeDefined();
  });

  it('23. lookup_activity should return logged activities for the deal', async () => {
    const result = await executeLookupActivity({
      entity_type: 'deal',
      entity_id: dealId,
      organization_id: TEST_ORG,
    });
    expect(result.success).toBe(true);
    expect(result.count).toBeGreaterThanOrEqual(1);
  });
});