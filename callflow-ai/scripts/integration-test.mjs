// scripts/integration-test.mjs
// Integration tests for tenant isolation and CRM tools
// Run with: tsx scripts/integration-test.mjs

import { PrismaClient } from '@prisma/client';
import { 
  TenantAwarePrisma,
  requireTenant,
  hasPermission,
  canAccessOrganization,
} from '../lib/tenant.js';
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
} from '../lib/tools.js';

const prisma = new PrismaClient();

const ORG_A = 'org_test_a';
const ORG_B = 'org_test_b';

const makeContext = (orgId, userId) => ({
  organizationId: orgId,
  organizationSlug: orgId,
  userId,
  userEmail: `${userId}@test.org`,
  userRole: 'agent',
  rolePermissions: ['crm:customers:read', 'crm:customers:create', 'crm:customers:update',
                    'crm:orders:read', 'crm:orders:create', 'crm:orders:update',
                    'crm:tickets:read', 'crm:tickets:create', 'crm:tickets:update',
                    'voice:calls:read'],
  isSuperAdmin: false,
  isAuthenticated: true,
});

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passed++;
  } else {
    console.log(`  ❌ FAIL: ${message}`);
    failed++;
  }
}

async function runTests() {
  console.log('=================================================');
  console.log('🚀 CALLFLOW AI - INTEGRATION TESTS');
  console.log('=================================================\n');

  // Clean up test data first
  console.log('🧹 Cleaning up test data...');
  await prisma.customer.deleteMany({ where: { organizationId: { in: [ORG_A, ORG_B] } } });
  await prisma.supportTicket.deleteMany({ where: { organizationId: { in: [ORG_A, ORG_B] } } });
  await prisma.order.deleteMany({ where: { organizationId: { in: [ORG_A, ORG_B] } } });
  await prisma.call.deleteMany({ where: { organizationId: { in: [ORG_A, ORG_B] } } });
  console.log('');

  // === TENANT ISOLATION TESTS ===
  console.log('--- TENANT ISOLATION TESTS ---');

  // Test 1: Customer isolation
  console.log('\n--- Test 1: Customer isolation between orgs ---');
  const custA = await prisma.customer.create({
    data: { fullName: 'Customer A', phone: '+1000000001', email: 'a@test.com', organizationId: ORG_A, status: 'active' },
  });
  const custB = await prisma.customer.create({
    data: { fullName: 'Customer B', phone: '+1000000002', email: 'b@test.com', organizationId: ORG_B, status: 'active' },
  });

  const dbA = new TenantAwarePrisma(prisma, makeContext(ORG_A, 'user_a'));
  const dbB = new TenantAwarePrisma(prisma, makeContext(ORG_B, 'user_b'));

  const customersA = await dbA.customers();
  assert(customersA.length === 1, 'Org A sees only its customer');
  assert(customersA[0].id === custA.id, 'Org A sees correct customer');

  const customersB = await dbB.customers();
  assert(customersB.length === 1, 'Org B sees only its customer');
  assert(customersB[0].id === custB.id, 'Org B sees correct customer');

  // Direct cross-org query should return null
  const crossA = await prisma.customer.findUnique({
    where: { organizationId_phone: { organizationId: ORG_A, phone: '+1000000002' } },
  });
  assert(crossA === null, 'Cross-org query returns null (unique constraint)');

  const crossB = await prisma.customer.findUnique({
    where: { organizationId_phone: { organizationId: ORG_B, phone: '+1000000001' } },
  });
  assert(crossB === null, 'Cross-org query returns null (unique constraint)');

  // Test 2: Support ticket isolation
  console.log('\n--- Test 2: Support ticket isolation between orgs ---');
  const ticketA = await prisma.supportTicket.create({
    data: { customerId: custA.id, subject: 'Ticket A', description: 'Desc A', organizationId: ORG_A, status: 'open', category: 'general' },
  });
  const ticketB = await prisma.supportTicket.create({
    data: { customerId: custB.id, subject: 'Ticket B', description: 'Desc B', organizationId: ORG_B, status: 'open', category: 'general' },
  });

  const ticketsA = await dbA.tickets();
  assert(ticketsA.length === 1, 'Org A sees only its ticket');
  assert(ticketsA[0].subject === 'Ticket A', 'Org A sees correct ticket');

  const ticketsB = await dbB.tickets();
  assert(ticketsB.length === 1, 'Org B sees only its ticket');
  assert(ticketsB[0].subject === 'Ticket B', 'Org B sees correct ticket');

  // Test 3: Order isolation
  console.log('\n--- Test 3: Order isolation between orgs ---');
  const orderA = await prisma.order.create({
    data: { customerId: custA.id, orderNumber: 'ORD-A-001', organizationId: ORG_A, status: 'pending', paymentStatus: 'unpaid', totalAmount: 100, currency: 'USD', deliveryMethod: 'standard' },
  });
  const orderB = await prisma.order.create({
    data: { customerId: custB.id, orderNumber: 'ORD-B-001', organizationId: ORG_B, status: 'pending', paymentStatus: 'unpaid', totalAmount: 200, currency: 'USD', deliveryMethod: 'standard' },
  });

  const ordersA = await dbA.orders();
  assert(ordersA.length === 1, 'Org A sees only its order');
  assert(ordersA[0].orderNumber === 'ORD-A-001', 'Org A sees correct order');

  const ordersB = await dbB.orders();
  assert(ordersB.length === 1, 'Org B sees only its order');
  assert(ordersB[0].orderNumber === 'ORD-B-001', 'Org B sees correct order');

  // Test 4: Empty org returns no data
  console.log('\n--- Test 4: Empty org returns no data ---');
  const emptyDb = new TenantAwarePrisma(prisma, makeContext('org_empty', 'user_empty'));
  const emptyCustomers = await emptyDb.customers();
  assert(emptyCustomers.length === 0, 'Empty org returns no customers');

  // === TENANT CONTEXT HELPERS ===
  console.log('\n--- TENANT CONTEXT HELPER TESTS ---');
  const ctxA = makeContext(ORG_A, 'user_a');
  assert(hasPermission(ctxA, 'crm:customers:read') === true, 'hasPermission: crm:customers:read');
  assert(hasPermission(ctxA, 'voice:providers:manage') === false, 'hasPermission: voice:providers:manage');
  assert(canAccessOrganization(ctxA, ORG_A) === true, 'canAccessOrganization: same org');
  assert(canAccessOrganization(ctxA, ORG_B) === false, 'canAccessOrganization: different org');
  assert(requireTenant(ctxA).organizationId === ORG_A, 'requireTenant: valid context');
  try { requireTenant({ ...ctxA, isAuthenticated: false }); assert(false, 'requireTenant: unauthenticated throws'); } catch { assert(true, 'requireTenant: unauthenticated throws'); }
  try { requireTenant({ ...ctxA, organizationId: null }); assert(false, 'requireTenant: no org throws'); } catch { assert(true, 'requireTenant: no org throws'); }

  // === CRM TOOLS INTEGRATION TESTS ===
  console.log('\n--- CRM TOOLS INTEGRATION TESTS ---');
  const CRM_ORG = 'org_crm_test';
  const CRM_PHONE = '+19999999999';
  await prisma.customer.deleteMany({ where: { organizationId: CRM_ORG } });
  await prisma.supportTicket.deleteMany({ where: { organizationId: CRM_ORG } });
  await prisma.order.deleteMany({ where: { organizationId: CRM_ORG } });

  let customerId;

  console.log('\n--- Test 1: create_customer ---');
  const createResult = await executeCreateCustomer({
    full_name: 'Test Customer',
    phone: CRM_PHONE,
    email: 'test@crm.com',
    company: 'Test Co',
    organization_id: CRM_ORG,
  });
  assert(createResult.success === true, 'create_customer: success');
  assert(createResult.already_exists === false, 'create_customer: new customer');
  assert(createResult.customer_id !== undefined, 'create_customer: returns customer_id');
  customerId = createResult.customer_id;

  console.log('\n--- Test 2: create_customer duplicate ---');
  const dupResult = await executeCreateCustomer({
    full_name: 'Test Customer',
    phone: CRM_PHONE,
    organization_id: CRM_ORG,
  });
  assert(dupResult.success === true, 'duplicate: success');
  assert(dupResult.already_exists === true, 'duplicate: already_exists');
  assert(dupResult.customer_id === customerId, 'duplicate: same customer_id');

  console.log('\n--- Test 3: lookup_customer ---');
  const lookupResult = await executeLookupCustomer({
    phone: CRM_PHONE,
    organization_id: CRM_ORG,
  });
  assert(lookupResult.success === true, 'lookup_customer: success');
  assert(lookupResult.found === true, 'lookup_customer: found');
  assert(lookupResult.customer_id === customerId, 'lookup_customer: correct id');

  console.log('\n--- Test 4: update_customer ---');
  const updateResult = await executeUpdateCustomer({
    customer_id: customerId,
    full_name: 'Updated Name',
    email: 'updated@crm.com',
    organization_id: CRM_ORG,
  });
  assert(updateResult.success === true, 'update_customer: success');
  assert(updateResult.full_name === 'Updated Name', 'update_customer: updated name');

  console.log('\n--- Test 5: create_support_ticket ---');
  const ticketResult = await executeCreateSupportTicket({
    subject: 'Test Ticket',
    description: 'Test description',
    priority: 'high',
    customer_id: customerId,
    organization_id: CRM_ORG,
  });
  assert(ticketResult.success === true, 'create_support_ticket: success');
  assert(ticketResult.ticket_id !== undefined, 'create_support_ticket: returns ticket_id');

  console.log('\n--- Test 6: lookup_support_ticket ---');
  const ticketLookup = await executeLookupSupportTicket({
    ticket_id: ticketResult.ticket_id,
    organization_id: CRM_ORG,
  });
  assert(ticketLookup.success === true, 'lookup_support_ticket: success');
  assert(ticketLookup.found === true, 'lookup_support_ticket: found');

  console.log('\n--- Test 7: update_support_ticket ---');
  const ticketUpdate = await executeUpdateSupportTicket({
    ticket_id: ticketResult.ticket_id,
    status: 'resolved',
    organization_id: CRM_ORG,
  });
  assert(ticketUpdate.success === true, 'update_support_ticket: success');
  assert(ticketUpdate.status === 'resolved', 'update_support_ticket: updated status');

  console.log('\n--- Test 8: create_order ---');
  const orderResult = await executeCreateOrder({
    phone: CRM_PHONE,
    productName: 'Test Product',
    quantity: 3,
    unit_price: 49.99,
    delivery_method: 'express',
    organization_id: CRM_ORG,
  });
  assert(orderResult.success === true, 'create_order: success');
  assert(orderResult.order_number !== undefined, 'create_order: returns order_number');
  const total = parseFloat(orderResult.total_amount.replace(/[^0-9.]/g, '')); assert(Math.abs(total - 149.97) < 0.01, 'create_order: correct total');

  console.log('\n--- Test 9: lookup_order ---');
  const orderLookup = await executeLookupOrder({
    order_number: orderResult.order_number,
    organization_id: CRM_ORG,
  });
  assert(orderLookup.success === true, 'lookup_order: success');
  assert(orderLookup.found === true, 'lookup_order: found');

  console.log('\n--- Test 10: get_customer_orders ---');
  const ordersResult = await executeGetCustomerOrders({
    phone: CRM_PHONE,
    organization_id: CRM_ORG,
  });
  assert(ordersResult.success === true, 'get_customer_orders: success');
  assert(ordersResult.orders.length >= 1, 'get_customer_orders: at least 1 order');

  console.log('\n--- Test 11: update_order ---');
  const orderUpdate = await executeUpdateOrder({
    order_number: orderResult.order_number,
    status: 'shipped',
    organization_id: CRM_ORG,
  });
  assert(orderUpdate.success === true, 'update_order: success');
  assert(orderUpdate.status === 'shipped', 'update_order: updated status');

  // Test cross-org isolation for CRM tools
  console.log('\n--- Test 12: CRM tools cross-org isolation ---');
  const OTHER_ORG = 'org_other_test';
  await prisma.customer.deleteMany({ where: { organizationId: OTHER_ORG } });
  await prisma.customer.create({
    data: { fullName: 'Other', phone: '+18888888888', organizationId: OTHER_ORG, status: 'active' },
  });
  const crossLookup = await executeLookupCustomer({
    phone: '+18888888888',
    organization_id: CRM_ORG,
  });
  assert(crossLookup.found === false, 'Cross-org lookup returns not found');
  await prisma.customer.deleteMany({ where: { organizationId: OTHER_ORG } });

  // Cleanup
  await prisma.customer.deleteMany({ where: { organizationId: CRM_ORG } });
  await prisma.supportTicket.deleteMany({ where: { organizationId: CRM_ORG } });
  await prisma.order.deleteMany({ where: { organizationId: CRM_ORG } });

  // === ADVANCED CRM TOOLS INTEGRATION TESTS ===
  console.log('\n--- ADVANCED CRM TOOLS INTEGRATION TESTS ---');
  const ADV_ORG = 'org_crm_test';
  await prisma.lead.deleteMany({ where: { organizationId: ADV_ORG } });
  await prisma.pipeline.deleteMany({ where: { organizationId: ADV_ORG } });
  await prisma.activity.deleteMany({ where: { organizationId: ADV_ORG } });
  await prisma.deal.deleteMany({ where: { organizationId: ADV_ORG } });

  console.log('\n--- Test 13: create_lead ---');
  const leadResult = await executeCreateLead({
    full_name: 'Advanced Lead',
    phone: '+17777777777',
    email: 'lead@adv.com',
    company: 'Adv Co',
    source: 'web',
    organization_id: ADV_ORG,
  });
  assert(leadResult.success === true, 'create_lead: success');
  assert(leadResult.lead_id !== undefined, 'create_lead: returns lead_id');
  const leadId = leadResult.lead_id;

  console.log('\n--- Test 14: lookup_lead ---');
  const leadLookup = await executeLookupLead({
    phone: '+17777777777',
    organization_id: ADV_ORG,
  });
  assert(leadLookup.success === true, 'lookup_lead: success');
  assert(leadLookup.found === true, 'lookup_lead: found');
  assert(leadLookup.lead_id === leadId, 'lookup_lead: correct id');

  console.log('\n--- Test 15: update_lead ---');
  const leadUpdate = await executeUpdateLead({
    lead_id: leadId,
    status: 'contacted',
    score: 50,
    organization_id: ADV_ORG,
  });
  assert(leadUpdate.success === true, 'update_lead: success');
  assert(leadUpdate.status === 'contacted', 'update_lead: updated status');
  assert(leadUpdate.score === 50, 'update_lead: updated score');

  console.log('\n--- Test 16: create_pipeline ---');
  const pipelineResult = await executeCreatePipeline({
    name: 'Test Pipeline',
    organization_id: ADV_ORG,
  });
  assert(pipelineResult.success === true, 'create_pipeline: success');
  assert(pipelineResult.pipeline_id !== undefined, 'create_pipeline: returns pipeline_id');
  const pipelineId = pipelineResult.pipeline_id;

  console.log('\n--- Test 17: lookup_pipeline ---');
  const pipelineLookup = await executeLookupPipeline({
    organization_id: ADV_ORG,
  });
  assert(pipelineLookup.success === true, 'lookup_pipeline: success');
  assert(pipelineLookup.pipelines.length >= 1, 'lookup_pipeline: found pipelines');

  console.log('\n--- Test 18: create_pipeline_stage ---');
  const stageResult = await executeCreatePipelineStage({
    pipeline_id: pipelineId,
    name: 'Proposal',
    probability: 60,
    isClosed: false,
    isWon: false,
  });
  assert(stageResult.success === true, 'create_pipeline_stage: success');
  assert(stageResult.stage_id !== undefined, 'create_pipeline_stage: returns stage_id');
  const stageId = stageResult.stage_id;

  console.log('\n--- Test 19: create_deal ---');
  const dealResult = await executeCreateDeal({
    name: 'Big Deal',
    pipeline_id: pipelineId,
    stage_id: stageId,
    value: 50000,
    probability: 60,
    organization_id: ADV_ORG,
  });
  assert(dealResult.success === true, 'create_deal: success');
  assert(dealResult.deal_id !== undefined, 'create_deal: returns deal_id');
  const dealId = dealResult.deal_id;

  console.log('\n--- Test 20: lookup_deal ---');
  const dealLookup = await executeLookupDeal({
    deal_id: dealId,
    organization_id: ADV_ORG,
  });
  assert(dealLookup.success === true, 'lookup_deal: success');
  assert(dealLookup.found === true, 'lookup_deal: found');
  assert(dealLookup.deal_id === dealId, 'lookup_deal: correct id');

  console.log('\n--- Test 21: update_deal ---');
  const dealUpdate = await executeUpdateDeal({
    deal_id: dealId,
    probability: 80,
    organization_id: ADV_ORG,
  });
  assert(dealUpdate.success === true, 'update_deal: success');
  assert(dealUpdate.probability === 80, 'update_deal: updated probability');

  console.log('\n--- Test 22: create_activity ---');
  const activityResult = await executeCreateActivity({
    type: 'call',
    subject: 'Follow up call',
    description: 'Discussed pricing',
    entity_type: 'deal',
    entity_id: dealId,
    organization_id: ADV_ORG,
  });
  assert(activityResult.success === true, 'create_activity: success');
  assert(activityResult.activity_id !== undefined, 'create_activity: returns activity_id');

  console.log('\n--- Test 23: lookup_activity ---');
  const activityLookup = await executeLookupActivity({
    entity_type: 'deal',
    entity_id: dealId,
    organization_id: ADV_ORG,
  });
  assert(activityLookup.success === true, 'lookup_activity: success');
  assert(activityLookup.activities.length >= 1, 'lookup_activity: found activities');

  console.log('\n--- Test 24: convert_lead ---');
  const convertResult = await executeConvertLead({
    lead_id: leadId,
    organization_id: ADV_ORG,
  });
  assert(convertResult.success === true, 'convert_lead: success');
  assert(convertResult.customer_id !== undefined, 'convert_lead: creates customer');
  assert(convertResult.lead_id === leadId, 'convert_lead: correct lead');

  // Cleanup advanced CRM test data
  await prisma.lead.deleteMany({ where: { organizationId: ADV_ORG } });
  await prisma.pipeline.deleteMany({ where: { organizationId: ADV_ORG } });
  await prisma.activity.deleteMany({ where: { organizationId: ADV_ORG } });
  await prisma.deal.deleteMany({ where: { organizationId: ADV_ORG } });

  console.log('\n=================================================');
  console.log(`📊 RESULTS: ${passed} passed, ${failed} failed`);
  console.log('=================================================');

  await prisma.$disconnect();
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch(err => {
  console.error('Test suite error:', err);
  process.exit(1);
});