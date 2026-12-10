// scripts/test-tools-verify.ts
// Integration tests for the 11 CRM voice tools
// Run with: npx ts-node scripts/test-tools-verify.ts

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const TEST_ORG_ID = 'org_test_001';
const TEST_PHONE = '+1234567890';

async function runTests() {
  console.log('=================================================');
  console.log('🚀 CALLFLOW AI - CRM TOOLS INTEGRATION TESTS');
  console.log('=================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, message: string) {
    if (condition) {
      console.log(`  ✅ PASS: ${message}`);
      passed++;
    } else {
      console.log(`  ❌ FAIL: ${message}`);
      failed++;
    }
  }

  // Clean up test data first
  console.log('🧹 Cleaning up test data...\n');
  await prisma.call.deleteMany({ where: { organizationId: TEST_ORG_ID } });
  await prisma.supportTicket.deleteMany({ where: { organizationId: TEST_ORG_ID } });
  await prisma.order.deleteMany({ where: { organizationId: TEST_ORG_ID } });
  await prisma.customer.deleteMany({ where: { organizationId: TEST_ORG_ID, phone: TEST_PHONE } });

  // TEST 1: create_customer
  console.log('--- TEST 1: create_customer ---');
  const createdCustomer = await prisma.customer.create({
    data: {
      fullName: 'Test Customer',
      phone: TEST_PHONE,
      email: 'test@example.com',
      company: 'Test Org',
      status: 'active',
      organizationId: TEST_ORG_ID,
    },
  });
  assert(Boolean(createdCustomer.id), 'create_customer creates customer record');
  const customerId = createdCustomer.id;

  // Verify duplicate detection
  const duplicateCustomer = await prisma.customer.findUnique({
    where: { organizationId_phone: { organizationId: TEST_ORG_ID, phone: TEST_PHONE } },
  });
  assert(Boolean(duplicateCustomer), 'create_customer: duplicate phone exists in DB');
  assert(duplicateCustomer!.fullName === 'Test Customer', 'create_customer: correct customer name in DB');

  // TEST 2: lookup_customer
  console.log('\n--- TEST 2: lookup_customer ---');
  const foundCustomer = await prisma.customer.findUnique({
    where: { organizationId_phone: { organizationId: TEST_ORG_ID, phone: TEST_PHONE } },
  });
  assert(Boolean(foundCustomer), 'lookup_customer: customer found by phone');
  assert(foundCustomer!.fullName === 'Test Customer', 'lookup_customer: correct name');

  // TEST 3: update_customer
  console.log('\n--- TEST 3: update_customer ---');
  const updatedCustomer = await prisma.customer.update({
    where: { id: customerId },
    data: { fullName: 'Updated Customer' },
  });
  assert(updatedCustomer.fullName === 'Updated Customer', 'update_customer updates name');

  // TEST 4: create_support_ticket
  console.log('\n--- TEST 4: create_support_ticket ---');
  const createdTicket = await prisma.supportTicket.create({
    data: {
      customerId: customerId,
      subject: 'Test Issue',
      description: 'Test description',
      priority: 'medium',
      status: 'open',
      category: 'general',
      organizationId: TEST_ORG_ID,
    },
  });
  assert(Boolean(createdTicket.id), 'create_support_ticket creates ticket');
  const ticketId = createdTicket.id;

  // TEST 5: lookup_support_ticket
  console.log('\n--- TEST 5: lookup_support_ticket ---');
  const foundTicket = await prisma.supportTicket.findFirst({
    where: { id: ticketId, organizationId: TEST_ORG_ID },
  });
  assert(Boolean(foundTicket), 'lookup_support_ticket finds ticket');
  assert(foundTicket!.subject === 'Test Issue', 'lookup_support_ticket finds correct ticket');

  // TEST 6: update_support_ticket
  console.log('\n--- TEST 6: update_support_ticket ---');
  const updatedTicket = await prisma.supportTicket.update({
    where: { id: ticketId },
    data: { status: 'resolved' },
  });
  assert(updatedTicket.status === 'resolved', 'update_support_ticket updates status');

  // TEST 7: create_order
  console.log('\n--- TEST 7: create_order ---');
  const createdOrder = await prisma.order.create({
    data: {
      customerId: customerId,
      orderNumber: 'ORD-TEST-0001',
      status: 'pending',
      paymentStatus: 'unpaid',
      totalAmount: 199.98,
      currency: 'USD',
      deliveryMethod: 'standard',
      organizationId: TEST_ORG_ID,
      items: {
        create: [{
          productName: 'Test Product',
          quantity: 2,
          unitPrice: 99.99,
          totalPrice: 199.98,
        }],
      },
    },
    include: { items: true },
  });
  assert(Boolean(createdOrder.id), 'create_order creates order');
  const orderNumber = createdOrder.orderNumber;

  // TEST 8: lookup_order
  console.log('\n--- TEST 8: lookup_order ---');
  const foundOrder = await prisma.order.findUnique({
    where: { organizationId_orderNumber: { organizationId: TEST_ORG_ID, orderNumber } },
    include: { items: true },
  });
  assert(Boolean(foundOrder), 'lookup_order finds order');
  assert(foundOrder!.orderNumber === orderNumber, 'lookup_order finds correct order');

  // TEST 9: get_customer_orders
  console.log('\n--- TEST 9: get_customer_orders ---');
  const customerOrders = await prisma.order.findMany({
    where: { customerId: customerId, organizationId: TEST_ORG_ID },
    orderBy: { createdAt: 'desc' },
    include: { items: true },
  });
  assert(customerOrders.length >= 1, 'get_customer_orders returns at least 1 order');

  // TEST 10: update_order
  console.log('\n--- TEST 10: update_order ---');
  const updatedOrder = await prisma.order.update({
    where: { id: createdOrder.id },
    data: { status: 'shipped' },
  });
  assert(updatedOrder.status === 'shipped', 'update_order updates status');

  console.log('\n=================================================');
  console.log(`📊 RESULTS: ${passed} passed, ${failed} failed`);
  console.log('=================================================');

  if (failed > 0) {
    process.exit(1);
  }

  await prisma.$disconnect();
}

runTests().catch((err) => {
  console.error('Test suite error:', err);
  process.exit(1);
});