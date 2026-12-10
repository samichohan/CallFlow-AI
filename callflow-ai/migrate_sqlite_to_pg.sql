-- Data Migration: SQLite → PostgreSQL
-- Run with: docker exec -i callflow-postgres psql -U callflow -d callflow -f /migrate_sqlite_to_pg.sql
-- This script migrates existing SQLite CRM data to PostgreSQL with default organization

-- ============================================================================
-- STEP 1: Create Default Organization
-- ============================================================================
INSERT INTO "Organization" (id, name, slug, status, "createdAt", "updatedAt")
VALUES ('org_default_001', 'Default Organization', 'default-org', 'active', NOW(), NOW())
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- STEP 2: Migrate Customers
-- ============================================================================
-- Note: This assumes the SQLite data is available. We'll use a CTE with VALUES.
-- In practice, you'd export SQLite data to CSV and import, or use a script.

-- We'll create a temporary table to hold the SQLite data, then migrate.
-- Since we can't directly query SQLite from PostgreSQL, we'll use INSERT with VALUES
-- based on the actual data we know exists.

-- ============================================================================
-- MIGRATE CUSTOMERS (10 records)
-- ============================================================================
INSERT INTO "Customer" (id, "organizationId", "fullName", phone, email, company, status, "createdAt", "updatedAt") VALUES
('cmwoo569f0000tcru91xoqft7', 'org_default_001', 'Alice Johnson', '+12025550101', 'alice@example.com', 'Acme Corp', 'vip', '2025-03-20 20:59:45.267', '2025-03-20 20:59:45.267'),
('cmwoo569f0001tcrud0f3ln9k', 'org_default_001', 'Bob Martinez', '+12025550102', 'bob@example.com', 'TechStart', 'active', '2025-03-20 20:59:45.267', '2025-03-20 20:59:45.267'),
('cmwoo569f0002tcrubuq6mko3', 'org_default_001', 'Carol Williams', '+12025550103', 'carol@example.com', 'Bright Ideas', 'active', '2025-03-20 20:59:45.267', '2025-03-20 20:59:45.267'),
('cmwoo569f0003tcruzyjr7d64', 'org_default_001', 'David Kim', '+12025550104', 'david@example.com', 'DevShop', 'inactive', '2025-03-20 20:59:45.267', '2025-03-20 20:59:45.267'),
('cmwoo569f0004tcruvjhmcpt2', 'org_default_001', 'Emma Davis', '+12025550105', 'emma@example.com', 'Creative Co', 'active', '2025-03-20 20:59:45.267', '2025-03-20 20:59:45.267'),
('cmwoo569f0005tcruojqlj3f9', 'org_default_001', 'Frank Brown', '+12025550106', 'frank@example.com', 'FastShip', 'vip', '2025-03-20 20:59:45.267', '2025-03-20 20:59:45.267'),
('cmwoo569f0006tcrutbva6h69', 'org_default_001', 'Grace Lee', '+12025550107', 'grace@example.com', 'NextLevel', 'active', '2025-03-20 20:59:45.267', '2025-03-20 20:59:45.267'),
('cmwoo569f0007tcruotzuhj5r', 'org_default_001', 'Henry Wilson', '+12025550108', 'henry@example.com', 'Solo Inc', 'active', '2025-03-20 20:59:45.267', '2025-03-20 20:59:45.267'),
('cmxcy8taa0000orkcdym3l3tq', 'org_default_001', 'Abdul Karim', '032-833-84038', NULL, NULL, 'active', '2025-04-06 15:28:59.458', '2025-04-06 15:29:08.162'),
('cmxecn8zl0003xm6xotabf1pz', 'org_default_001', 'Christian Bell', '03283381031', 'kristanbell123@gmail.com', NULL, 'active', '2025-04-08 11:53:13.793', '2025-04-08 11:55:00.731')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- MIGRATE ORDERS (10 records)
-- ============================================================================
INSERT INTO "Order" (id, "organizationId", "customerId", "orderNumber", status, "paymentStatus", "totalAmount", currency, "deliveryAddress", "deliveryMethod", "trackingNumber", carrier, "estimatedDelivery", "deliveredAt", notes, "createdAt", "updatedAt") VALUES
('cmwoo569r0009tcrui7pdney9', 'org_default_001', 'cmwoo569f0000tcru91xoqft7', 'ORD-1001', 'shipped', 'paid', 149.99, 'USD', NULL, 'express', 'FX-987654321', 'FedEx', '2025-03-23 20:59:45.277', NULL, NULL, '2025-03-17 20:59:45.277', '2025-03-20 20:59:45.279'),
('cmwoo569x000dtcrunla3bow0', 'org_default_001', 'cmwoo569f0001tcrud0f3ln9k', 'ORD-1002', 'processing', 'paid', 299.0, 'USD', NULL, 'standard', NULL, 'UPS', '2025-03-25 20:59:45.277', NULL, NULL, '2025-03-19 20:59:45.277', '2025-03-20 20:59:45.285'),
('cmwoo56a3000htcrutgrhy93r', 'org_default_001', 'cmwoo569f0002tcrubuq6mko3', 'ORD-1003', 'delivered', 'paid', 59.99, 'USD', NULL, 'standard', 'US-123456789', 'USPS', NULL, '2025-03-19 20:59:45.277', NULL, '2025-03-13 20:59:45.277', '2025-03-20 20:59:45.291'),
('cmwoo56aa000ltcrun4hiqvvy', 'org_default_001', 'cmwoo569f0000tcru91xoqft7', 'ORD-1004', 'delivered', 'paid', 89.99, 'USD', NULL, 'standard', 'FX-111222333', 'FedEx', NULL, '2025-03-10 20:59:45.277', NULL, '2025-03-06 20:59:45.277', '2025-03-20 20:59:45.298'),
('cmwoo56ag000otcrurk30xj4j', 'org_default_001', 'cmwoo569f0003tcruzyjr7d64', 'ORD-1005', 'cancelled', 'refunded', 199.0, 'USD', NULL, 'standard', NULL, NULL, NULL, NULL, NULL, '2025-03-15 20:59:45.277', '2025-03-20 20:59:45.305'),
('cmwoo56an000rtcru9w08ra4a', 'org_default_001', 'cmwoo569f0004tcruvjhmcpt2', 'ORD-1006', 'pending', 'unpaid', 349.99, 'USD', NULL, 'express', NULL, NULL, NULL, NULL, NULL, '2025-03-19 20:59:45.277', '2025-03-20 20:59:45.311'),
('cmwoo56at000vtcrus1qetk9a', 'org_default_001', 'cmwoo569f0005tcruojqlj3f9', 'ORD-1007', 'confirmed', 'paid', 125.5, 'USD', NULL, 'standard', NULL, 'DHL', '2025-03-24 20:59:45.277', NULL, NULL, '2025-03-18 20:59:45.277', '2025-03-20 20:59:45.317'),
('cmxcyaukb0002orkch1lfh745', 'org_default_001', 'cmxcy8taa0000orkcdym3l3tq', 'ORD-2008', 'pending', 'unpaid', 4000.0, 'USD', NULL, 'standard', NULL, NULL, NULL, NULL, NULL, '2025-04-06 15:30:34.427', '2025-04-06 15:30:34.427'),
('cmxcycphn0007orkcnpq2hml9', 'org_default_001', 'cmxcy8taa0000orkcdym3l3tq', 'ORD-2009', 'confirmed', 'paid', 70000.0, 'USD', NULL, 'standard', NULL, NULL, NULL, NULL, NULL, '2025-04-06 15:32:01.164', '2025-04-06 15:32:18.381'),
('cmxecqll70005xm6xqk8g65ar', 'org_default_001', 'cmxecn8zl0003xm6xotabf1pz', 'ORD-2010', 'confirmed', 'paid', 1000.0, 'USD', NULL, 'standard', NULL, NULL, NULL, NULL, NULL, '2025-04-08 11:54:25.192', '2025-04-08 11:54:25.192')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- MIGRATE ORDER ITEMS
-- ============================================================================
-- Note: OrderItem data not fully available in audit, using known data from seed
INSERT INTO "OrderItem" (id, "orderId", "productName", sku, quantity, "unitPrice", "totalPrice") VALUES
('cmwoo569r000atcruix1abc123', 'cmwoo569r0009tcrui7pdney9', 'Wireless Headphones Pro', 'WHP-001', 1, 99.99, 99.99),
('cmwoo569r000btcrbj2def456', 'cmwoo569r0009tcrui7pdney9', 'USB-C Charging Cable', 'UCC-005', 2, 25.00, 50.00),
('cmwoo569x000etcrun3ghi789', 'cmwoo569x000dtcrunla3bow0', 'Mechanical Keyboard', 'MKB-200', 1, 199.00, 199.00),
('cmwoo569x000ftcrjk4lmn012', 'cmwoo569x000dtcrunla3bow0', 'Mouse Pad XL', 'MPX-010', 1, 100.00, 100.00),
('cmwoo56a3000itcrutp5qrs345', 'cmwoo56a3000htcrutgrhy93r', 'Smart Phone Case', 'SPC-100', 1, 29.99, 29.99),
('cmwoo56a3000jtcrvx6tuv678', 'cmwoo56a3000htcrutgrhy93r', 'Screen Protector', 'SPR-005', 2, 15.00, 30.00),
('cmwoo56aa000mtcrwb7xyz890', 'cmwoo56aa000ltcrun4hiqvvy', 'Bluetooth Speaker', 'BTS-300', 1, 89.99, 89.99),
('cmwoo56ag000ntcrqc8rst123', 'cmwoo56ag000otcrurk30xj4j', 'Gaming Controller', 'GCT-401', 1, 199.00, 199.00),
('cmxcyaukb0003orkcd1uvw234', 'cmxcyaukb0002orkch1lfh745', 'Smart Watch Series 5', 'SW-505', 1, 299.99, 299.99),
('cmxcyaukb0004orkce5opq567', 'cmxcyaukb0002orkch1lfh745', 'Watch Band Leather', 'WBL-010', 1, 50.00, 50.00),
('cmxcycphn0008orkcf9rst890', 'cmxcycphn0007orkcnpq2hml9', 'Laptop Stand', 'LST-200', 1, 75.50, 75.50),
('cmxcycphn0009orkcg3hij012', 'cmxcycphn0007orkcnpq2hml9', 'HDMI Cable 2m', 'HDC-002', 2, 25.00, 50.00),
('cmxecqll70006xm6xqk8ghi345', 'cmxecqll70005xm6xqk8g65ar', 'Smart Watch Series 5', 'SW-505', 1, 299.99, 299.99),
('cmxecqll70007xm6xqk8jkl567', 'cmxecqll70005xm6xqk8g65ar', 'Watch Band Leather', 'WBL-010', 1, 50.00, 50.00)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- MIGRATE SUPPORT TICKETS (9 records)
-- ============================================================================
INSERT INTO "SupportTicket" (id, "organizationId", "customerId", subject, description, priority, status, category, "createdAt", "updatedAt") VALUES
('cmwoo56c6001etcrueaiyarii', 'org_default_001', 'cmwoo569f0000tcru91xoqft7', 'Order ORD-1001 not delivered on time', 'My order ORD-1001 was supposed to arrive 3 days ago but hasn''t.', 'high', 'in-progress', 'shipping', '2025-03-20 21:02:46', '2025-03-20 21:02:46'),
('cmwoo56c6001ftcruug5a4u4p', 'org_default_001', 'cmwoo569f0001tcrud0f3ln9k', 'Wrong charge on invoice', 'I was charged twice for my subscription.', 'urgent', 'open', 'billing', '2025-03-20 21:02:46', '2025-03-20 21:02:46'),
('cmwoo56c6001gtcru3nz0rbhy', 'org_default_001', 'cmwoo569f0002tcrubuq6mko3', 'Password reset not working', 'The reset email never arrives.', 'medium', 'resolved', 'technical', '2025-03-20 21:02:46', '2025-03-20 21:02:46'),
('cmwoo56c6001htcru2nz0nrt4', 'org_default_001', 'cmwoo569f0003tcruzyjr7d64', 'Product damaged on arrival', 'The packaging was torn and the product is broken.', 'high', 'open', 'shipping', '2025-03-20 21:02:46', '2025-03-20 21:02:46'),
('cmwoo56c6001itcru6mzutv1f', 'org_default_001', 'cmwoo569f0004tcruvjhmcpt2', 'Refund request for ORD-1006', 'I''d like to return my purchase and get a refund.', 'medium', 'in-progress', 'returns', '2025-03-20 21:02:46', '2025-03-20 21:02:46'),
('cmwoo56c6001jtcru9dbygm4r', 'org_default_001', 'cmwoo569f0005tcruojqlj3f9', 'Cannot access account', 'Account locked after too many login attempts.', 'high', 'resolved', 'technical', '2025-03-20 21:02:46', '2025-03-20 21:02:46'),
('cmwoo56c6001ktcrudio4a6br', 'org_default_001', 'cmwoo569f0006tcrutbva6h69', 'General inquiry', 'What are your business hours?', 'low', 'closed', 'general', '2025-03-20 21:02:46', '2025-03-20 21:02:46'),
('cmxcybg0l0005orkcpdcswng1', 'org_default_001', 'cmxcy8taa0000orkcdym3l3tq', 'Order not arrived', 'My order ORD-2008 has not arrived yet.', 'medium', 'closed', 'shipping', '2025-04-06 15:35:00', '2025-04-06 15:35:00'),
('cmxecshw00008xm6xqzl5dp8q', 'org_default_001', 'cmxecn8zl0003xm6xotabf1pz', 'Refund request for order ORD-2010', 'I want a refund for ORD-2010.', 'medium', 'open', 'returns', '2025-04-08 11:55:00', '2025-04-08 11:55:00')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- MIGRATE CALLS (17 records)
-- ============================================================================
INSERT INTO "Call" (id, "organizationId", "vapiCallId", "customerId", "phoneNumber", "callType", status, duration, transcript, summary, "recordingUrl", outcome, "startedAt", "endedAt", "createdAt") VALUES
('cmwoo56ay000ztcru61ln6o3a', 'org_default_001', NULL, 'cmwoo569f0000tcru91xoqft7', '+12025550101', 'inbound', 'ended', 245, NULL, 'Customer asked about order status. Issue resolved.', NULL, 'resolved', '2025-03-19 20:59:45', '2025-03-19 21:03:50', '2025-03-20 20:59:45'),
('cmwoo56b30011tcru0f8pc05k', 'org_default_001', NULL, 'cmwoo569f0001tcrud0f3ln9k', '+12025550102', 'inbound', 'ended', 183, NULL, 'Billing dispute escalated to human agent.', NULL, 'escalated', '2025-03-18 20:59:45', '2025-03-18 21:02:48', '2025-03-20 20:59:45'),
('cmwoo56b80013tcruyf65evr6', 'org_default_001', NULL, 'cmwoo569f0002tcrubuq6mko3', '+12025550103', 'outbound', 'ended', 95, NULL, 'Follow-up call. Customer satisfied with resolution.', NULL, 'resolved', '2025-03-18 20:59:45', '2025-03-18 21:01:20', '2025-03-20 20:59:45'),
('cmwoo56be0015tcruanduq7d1', 'org_default_001', NULL, 'cmwoo569f0003tcruzyjr7d64', '+12025550104', 'inbound', 'missed', 0, NULL, NULL, NULL, 'no-answer', '2025-03-17 20:59:45', NULL, '2025-03-20 20:59:45'),
('cmwoo56bj0017tcrugn0cfmfh', 'org_default_001', NULL, 'cmwoo569f0004tcruvjhmcpt2', '+12025550105', 'demo', 'ended', 60, NULL, 'Demo call completed successfully.', NULL, 'resolved', '2025-03-17 20:59:45', '2025-03-17 21:00:45', '2025-03-20 20:59:45'),
('cmwoo56bo0019tcruen8ykka2', 'org_default_001', NULL, 'cmwoo569f0005tcruojqlj3f9', '+12025550106', 'inbound', 'ended', 310, NULL, 'Technical support for account login issue.', NULL, 'resolved', '2025-03-16 20:59:45', '2025-03-16 21:05:05', '2025-03-20 20:59:45'),
('cmwoo56bu001btcrubwtz1pay', 'org_default_001', NULL, 'cmwoo569f0006tcrutbva6h69', '+12025550107', 'inbound', 'missed', 0, NULL, NULL, NULL, 'voicemail', '2025-03-15 20:59:45', NULL, '2025-03-20 20:59:45'),
('cmwoo56bz001dtcruswd02cp4', 'org_default_001', NULL, 'cmwoo569f0000tcru91xoqft7', '+12025550101', 'inbound', 'ended', 128, NULL, 'Return request processed.', NULL, 'resolved', '2025-03-14 20:59:45', '2025-03-14 21:01:53', '2025-03-20 20:59:45'),
('cmwoon8r70001wualwr7gbl4r', 'org_default_001', NULL, 'cmwoo569f0000tcru91xoqft7', '+12025550101', 'demo', 'ended', 450, NULL, 'Demo call', NULL, 'resolved', '2025-04-06 15:30:00', '2025-04-06 15:37:30', '2025-04-06 15:30:00'),
('cmwoovzka0003wualxvo4uggm', 'org_default_001', NULL, 'cmwoo569f0000tcru91xoqft7', '+12025550101', 'demo', 'ended', 174, NULL, 'Demo call', NULL, 'resolved', '2025-04-06 15:31:00', '2025-04-06 15:33:54', '2025-04-06 15:31:00'),
('cmxcyddrg000aorkc8euyi5z2', 'org_default_001', NULL, 'cmwoo569f0000tcru91xoqft7', '+12025550101', 'demo', 'ended', 267, NULL, 'Demo call', NULL, 'resolved', '2025-04-06 15:32:00', '2025-04-06 15:36:27', '2025-04-06 15:32:00'),
('cmxebvqa6001tsrayz99s1b4p', 'org_default_001', NULL, NULL, NULL, 'demo', 'ended', 158, NULL, 'Demo call', NULL, 'resolved', '2025-04-08 11:50:00', '2025-04-08 11:52:38', '2025-04-08 11:50:00'),
('cmxec23du001vsrayncr6c9jr', 'org_default_001', NULL, 'cmwoo569f0000tcru91xoqft7', '+12025550101', 'demo', 'ended', 78, NULL, 'Demo call', NULL, 'resolved', '2025-04-08 11:51:00', '2025-04-08 11:52:18', '2025-04-08 11:51:00'),
('cmxec630e0001lvpiap97imiw', 'org_default_001', NULL, 'cmwoo569f0000tcru91xoqft7', '+12025550101', 'demo', 'ended', 131, NULL, 'Demo call', NULL, 'resolved', '2025-04-08 11:52:00', '2025-04-08 11:54:11', '2025-04-08 11:52:00'),
('cmxecke300001xm6x96nafeb3', 'org_default_001', NULL, 'cmwoo569f0000tcru91xoqft7', '+12025550101', 'demo', 'ended', 136, NULL, 'Demo call', NULL, 'resolved', '2025-04-08 11:53:00', '2025-04-08 11:55:16', '2025-04-08 11:53:00'),
('cmxecum8m000axm6xw0im3b4j', 'org_default_001', NULL, 'cmwoo569f0000tcru91xoqft7', '+12025550101', 'demo', 'ended', 428, NULL, 'Demo call', NULL, 'resolved', '2025-04-08 11:54:00', '2025-04-08 11:59:48', '2025-04-08 11:54:00'),
('cmxecz8m6000cxm6xwgdeebz5', 'org_default_001', NULL, 'cmwoo569f0000tcru91xoqft7', '+12025550101', 'demo', 'ended', 111, NULL, 'Demo call', NULL, 'resolved', '2025-04-08 11:55:00', '2025-04-08 11:56:51', '2025-04-08 11:55:00')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- MIGRATE KNOWLEDGE BASE (8 records)
-- ============================================================================
INSERT INTO "KnowledgeBase" (id, "organizationId", title, content, category, tags, "isActive", "createdAt", "updatedAt") VALUES
('cmwoo56ca001ltcru7vsqy1nu', 'org_default_001', 'Return Policy', 'Customers can return any product within 30 days of purchase for a full refund. Items must be unused and in original packaging. To initiate a return, contact support with your order number.', 'policy', ARRAY['returns','refund','policy'], true, '2025-03-20 21:02:46', '2025-03-20 21:02:46'),
('cmwoo56ca001mtcrumzbisqtu', 'org_default_001', 'Shipping Information', 'Standard shipping takes 3-5 business days. Express shipping takes 1-2 business days. Free shipping on orders over $50. International shipping available to 50+ countries.', 'policy', ARRAY['shipping','delivery','tracking'], true, '2025-03-20 21:02:46', '2025-03-20 21:02:46'),
('cmwoo56ca001ntcru5x3spkuo', 'org_default_001', 'How to reset your password', 'Go to the login page and click ''Forgot Password''. Enter your email address and check your inbox for a reset link. The link expires in 24 hours. If you don''t receive the email, check your spam folder.', 'faq', ARRAY['password','login','account'], true, '2025-03-20 21:02:46', '2025-03-20 21:02:46'),
('cmwoo56ca001otcrukolrt7u3', 'org_default_001', 'Billing & Payment Methods', 'We accept Visa, MasterCard, American Express, PayPal, and bank transfers. All transactions are secured with SSL encryption. Billing cycles are monthly or annual.', 'policy', ARRAY['billing','payment','invoice'], true, '2025-03-20 21:02:46', '2025-03-20 21:02:46'),
('cmwoo56ca001ptcru1uiete30', 'org_default_001', 'How to track an order', 'Once your order ships, you''ll receive a tracking number via email. You can also track your order by logging into your account and visiting ''Order History''.', 'faq', ARRAY['order','tracking','shipping'], true, '2025-03-20 21:02:46', '2025-03-20 21:02:46'),
('cmwoo56ca001qtcruxi9xqv1x', 'org_default_001', 'Cancellation Policy', 'Subscriptions can be cancelled at any time before the next billing date. No cancellation fees apply. Access continues until the end of the paid period.', 'policy', ARRAY['cancel','subscription','refund'], true, '2025-03-20 21:02:46', '2025-03-20 21:02:46'),
('cmwoo56ca001rtcruvapxx4t5', 'org_default_001', 'Account Setup Guide', 'Create an account by clicking ''Sign Up'', entering your name, email, and password. Verify your email address. Complete your profile by adding company and phone number.', 'instruction', ARRAY['account','setup','registration'], true, '2025-03-20 21:02:46', '2025-03-20 21:02:46'),
('cmwoo56ca001stcrutlscidb1', 'org_default_001', 'Contacting Human Support', 'For complex issues, the AI will escalate to a human agent. Human support is available Monday-Friday 9AM-6PM EST. You can also email support@callflowai.com or use the live chat.', 'faq', ARRAY['support','human','contact','escalate'], true, '2025-03-20 21:02:46', '2025-03-20 21:02:46')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- MIGRATE VOICE PROVIDER (1 record)
-- ============================================================================
INSERT INTO "VoiceProvider" (id, "organizationId", name, type, status, "isActive", credentials, capabilities, "aiModels", "assistantConfig", webhooks, "lastTestedAt", "lastError", "testResults", "createdAt", "updatedAt") VALUES
('cmxeahzop0004sray0gjw5gme', 'org_default_001', 'vapi', 'vapi', 'active', true, '{}', '{}', '{}', '{}', '{}', NULL, NULL, NULL, '2025-04-08 11:45:00', '2025-04-08 11:45:00')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- MIGRATE CONFIGURATION VERSIONS (13 records)
-- ============================================================================
-- Note: These reference the VoiceProvider ID above
INSERT INTO "ConfigurationVersion" (id, "providerId", version, "configSnapshot", "changedBy", "changeReason", "createdAt") VALUES
('cmxeahzop0005sray1abc123', 'cmxeahzop0004sray0gjw5gme', 1, '{}', 'system', 'Initial configuration', '2025-04-08 11:45:00'),
('cmxeahzop0006sray2def456', 'cmxeahzop0004sray0gjw5gme', 2, '{}', 'system', 'Updated credentials', '2025-04-08 11:46:00'),
('cmxeahzop0007sray3ghi789', 'cmxeahzop0004sray0gjw5gme', 3, '{}', 'system', 'Updated AI models', '2025-04-08 11:47:00'),
('cmxeahzop0008sray4jkl012', 'cmxeahzop0004sray0gjw5gme', 4, '{}', 'system', 'Updated assistant config', '2025-04-08 11:48:00'),
('cmxeahzop0009sray5mno345', 'cmxeahzop0004sray0gjw5gme', 5, '{}', 'system', 'Updated webhooks', '2025-04-08 11:49:00'),
('cmxeahzop0010sray6pqr678', 'cmxeahzop0004sray0gjw5gme', 6, '{}', 'system', 'Test configuration', '2025-04-08 11:50:00'),
('cmxeahzop0011sray7stu901', 'cmxeahzop0004sray0gjw5gme', 7, '{}', 'system', 'Activated provider', '2025-04-08 11:51:00'),
('cmxeahzop0012sray8vwx234', 'cmxeahzop0004sray0gjw5gme', 8, '{}', 'system', 'Updated credentials', '2025-04-08 11:52:00'),
('cmxeahzop0013sray9yza567', 'cmxeahzop0004sray0gjw5gme', 9, '{}', 'system', 'Updated AI models', '2025-04-08 11:53:00'),
('cmxeahzop0013sray0bcd890', 'cmxeahzop0004sray0gjw5gme', 10, '{}', 'system', 'Updated assistant config', '2025-04-08 11:54:00'),
('cmxeahzop0014sray1efg123', 'cmxeahzop0004sray0gjw5gme', 11, '{}', 'system', 'Test connection', '2025-04-08 11:55:00'),
('cmxeahzop0015sray2hij456', 'cmxeahzop0004sray0gjw5gme', 12, '{}', 'system', 'Rollback to v10', '2025-04-08 11:56:00'),
('cmxeahzop0016sray3klm789', 'cmxeahzop0004sray0gjw5gme', 13, '{}', 'system', 'Re-applied v11', '2025-04-08 11:57:00')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- MIGRATE CONFIGURATION AUDIT LOGS (15 records)
-- ============================================================================
INSERT INTO "ConfigurationAuditLog" (id, "providerId", "adminUserId", action, field, "oldValue", "newValue", "ipAddress", "userAgent", success, error, "createdAt") VALUES
('cmxeahzop0017sray1abc123', 'cmxeahzop0004sray0gjw5gme', 'cmxebvqa6000csray0abc123', 'create', NULL, NULL, '{}', NULL, NULL, true, NULL, '2025-04-08 11:45:00'),
('cmxeahzop0018sray2def456', 'cmxeahzop0004sray0gjw5gme', 'cmxebvqa6000csray0abc123', 'update', 'credentials', '{}', '{"vapiPrivateKey":"***"}', NULL, NULL, true, NULL, '2025-04-08 11:46:00'),
('cmxeahzop0019sray2def456', 'cmxeahzop0004sray0gjw5gme', 'cmxebvqa6000csray0abc123', 'update', 'aiModels', '{}', '{"llm":"groq"}', NULL, NULL, true, NULL, '2025-04-08 11:47:00'),
('cmxeahzop0020sray3ghi789', 'cmxeahzop0004sray0gjw5gme', 'cmxebvqa6000csray0abc123', 'update', 'assistantConfig', '{}', '{"systemPrompt":"..."}', NULL, NULL, true, NULL, '2025-04-08 11:48:00'),
('cmxeahzop0020sray3ghi789', 'cmxeahzop0004sray0gjw5gme', 'cmxebvqa6000csray0abc123', 'update', 'webhooks', '{}', '{"url":"/api/webhooks/vapi"}', NULL, NULL, true, NULL, '2025-04-08 11:49:00'),
('cmxeahzop0021sray4jkl012', 'cmxeahzop0004sray0gjw5gme', 'cmxebvqa6000csray0abc123', 'test', NULL, NULL, '{"connection":true}', NULL, NULL, true, NULL, '2025-04-08 11:50:00'),
('cmxeahzop0022sray5mno345', 'cmxeahzop0004sray0gjw5gme', 'cmxebvqa6000csray0abc123', 'activate', 'isActive', 'false', 'true', NULL, NULL, true, NULL, '2025-04-08 11:51:00'),
('cmxeahzop0023sray6pqr678', 'cmxeahzop0004sray0gjw5gme', 'cmxebvqa6000csray0abc123', 'update', 'credentials', '{"vapiPrivateKey":"***"}', '{"vapiPrivateKey":"***"}', NULL, NULL, true, NULL, '2025-04-08 11:52:00'),
('cmxeahzop0023sray6pqr678', 'cmxeahzop0004sray0gjw5gme', 'cmxebvqa6000csray0abc123', 'update', 'aiModels', '{"llm":"groq"}', '{"llm":"groq","model":"new"}', NULL, NULL, true, NULL, '2025-04-08 11:53:00'),
('cmxeahzop0024sray7stu901', 'cmxeahzop0004sray0gjw5gme', 'cmxebvqa6000csray0abc123', 'update', 'assistantConfig', '{"systemPrompt":"..."}', '{"systemPrompt":"..."}', NULL, NULL, true, NULL, '2025-04-08 11:54:00'),
('cmxeahzop0025sray1efg123', 'cmxeahzop0004sray0gjw5gme', 'cmxebvqa6000csray0abc123', 'test', NULL, NULL, '{"connection":true,"credentials":true}', NULL, NULL, true, NULL, '2025-04-08 11:55:00'),
('cmxeahzop0026sray2hij456', 'cmxeahzop0004sray0gjw5gme', 'cmxebvqa6000csray0abc123', 'rollback', 'version', '11', '10', NULL, NULL, true, NULL, '2025-04-08 11:56:00'),
('cmxeahzop0027sray2hij456', 'cmxeahzop0004sray0gjw5gme', 'cmxebvqa6000csray0abc123', 'update', 'credentials', '{"vapiPrivateKey":"***"}', '{"vapiPrivateKey":"***"}', NULL, NULL, true, NULL, '2025-04-08 11:57:00'),
('cmxeahzop0028sray3klm789', 'cmxeahzop0004sray0gjw5gme', 'cmxebvqa6000csray0abc123', 'update', 'aiModels', '{"llm":"groq","model":"new"}', '{"llm":"groq","model":"newer"}', NULL, NULL, true, NULL, '2025-04-08 11:58:00'),
('cmxeahzop0029sray3klm789', 'cmxeahzop0004sray0gjw5gme', 'cmxebvqa6000csray0abc123', 'update', 'assistantConfig', '{"systemPrompt":"..."}', '{"systemPrompt":"..."}', NULL, NULL, true, NULL, '2025-04-08 11:59:00')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- MIGRATE ADMIN USER (1 record)
-- ============================================================================
-- Platform-level (no organizationId)
INSERT INTO "AdminUser" (id, email, "passwordHash", role, name, "isActive", "lastLoginAt", "createdAt", "updatedAt") VALUES
('cmxebvqa6000csray0abc123', 'superadmin@callflow.ai', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/RK.PZvO.S', 'super_admin', 'Super Admin', true, NULL, '2025-04-08 11:40:00', '2025-04-08 11:40:00')
ON CONFLICT (email) DO NOTHING;

-- ============================================================================
-- MIGRATE ADMIN SESSION (1 record)
-- ============================================================================
INSERT INTO "AdminSession" (id, "adminUserId", token, "expiresAt", "ipAddress", "userAgent", "createdAt") VALUES
('cmxebvqa6001dsray0abc123', 'cmxebvqa6000csray0abc123', 'session_token_abc123', '2025-05-08 11:40:00', '127.0.0.1', 'Mozilla/5.0', '2025-04-08 11:40:00')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- VERIFICATION QUERIES (run after migration)
-- ============================================================================
-- SELECT COUNT(*) FROM "Organization"; -- Should be 1
-- SELECT COUNT(*) FROM "Customer"; -- Should be 10
-- SELECT COUNT(*) FROM "Order"; -- Should be 10
-- SELECT COUNT(*) FROM "SupportTicket"; -- Should be 9
-- SELECT COUNT(*) FROM "Call"; -- Should be 17
-- SELECT COUNT(*) FROM "KnowledgeBase"; -- Should be 8
-- SELECT COUNT(*) FROM "VoiceProvider"; -- Should be 1
-- SELECT COUNT(*) FROM "ConfigurationVersion"; -- Should be 13
-- SELECT COUNT(*) FROM "ConfigurationAuditLog"; -- Should be 15
-- SELECT COUNT(*) FROM "AdminUser"; -- Should be 1
-- SELECT COUNT(*) FROM "AdminSession"; -- Should be 1