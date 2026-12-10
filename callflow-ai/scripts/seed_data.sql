-- Seed Data: Default Organization, Permissions, Roles, Plans
-- Run with: docker exec -i callflow-postgres psql -U callflow -d callflow -f /scripts/seed_data.sql
-- This script is idempotent - uses ON CONFLICT DO NOTHING

-- ── 1. Default Organization ─────────────────────────────────────────────────
INSERT INTO "Organization" (id, name, slug, status, timezone, locale, "createdAt", "updatedAt")
VALUES ('org_default_001', 'Default Organization', 'default-org', 'active', 'UTC', 'en-US', NOW(), NOW())
ON CONFLICT (slug) DO NOTHING;

-- ── 2. Permissions ──────────────────────────────────────────────────────────
INSERT INTO "Permission" (id, key, name, description, resource, action, scope, "createdAt") VALUES
-- CRM
('perm_crm_customers_create', 'crm:customers:create', 'Create Customers', 'Create customer records', 'crm', 'create', 'organization', NOW()),
('perm_crm_customers_read', 'crm:customers:read', 'Read Customers', 'Read customer records', 'crm', 'read', 'organization', NOW()),
('perm_crm_customers_update', 'crm:customers:update', 'Update Customers', 'Update customer records', 'crm', 'update', 'organization', NOW()),
('perm_crm_customers_delete', 'crm:customers:delete', 'Delete Customers', 'Delete customer records', 'crm', 'delete', 'organization', NOW()),
('perm_crm_leads_create', 'crm:leads:create', 'Create Leads', 'Create lead records', 'crm', 'create', 'organization', NOW()),
('perm_crm_leads_read', 'crm:leads:read', 'Read Leads', 'Read lead records', 'crm', 'read', 'organization', NOW()),
('perm_crm_leads_update', 'crm:leads:update', 'Update Leads', 'Update lead records', 'crm', 'update', 'organization', NOW()),
('perm_crm_leads_delete', 'crm:leads:delete', 'Delete Leads', 'Delete lead records', 'crm', 'delete', 'organization', NOW()),
('perm_crm_deals_create', 'crm:deals:create', 'Create Deals', 'Create deal records', 'crm', 'create', 'organization', NOW()),
('perm_crm_deals_read', 'crm:deals:read', 'Read Deals', 'Read deal records', 'crm', 'read', 'organization', NOW()),
('perm_crm_deals_update', 'crm:deals:update', 'Update Deals', 'Update deal records', 'crm', 'update', 'organization', NOW()),
('perm_crm_deals_delete', 'crm:deals:delete', 'Delete Deals', 'Delete deal records', 'crm', 'delete', 'organization', NOW()),
('perm_crm_pipelines_manage', 'crm:pipelines:manage', 'Manage Pipelines', 'Manage sales pipelines', 'crm', 'manage', 'organization', NOW()),
('perm_crm_orders_create', 'crm:orders:create', 'Create Orders', 'Create order records', 'crm', 'create', 'organization', NOW()),
('perm_crm_orders_read', 'crm:orders:read', 'Read Orders', 'Read order records', 'crm', 'read', 'organization', NOW()),
('perm_crm_orders_update', 'crm:orders:update', 'Update Orders', 'Update order records', 'crm', 'update', 'organization', NOW()),
('perm_crm_tickets_create', 'crm:tickets:create', 'Create Tickets', 'Create support tickets', 'crm', 'create', 'organization', NOW()),
('perm_crm_tickets_read', 'crm:tickets:read', 'Read Tickets', 'Read support tickets', 'crm', 'read', 'organization', NOW()),
('perm_crm_tickets_update', 'crm:tickets:update', 'Update Tickets', 'Update support tickets', 'crm', 'update', 'organization', NOW()),
('perm_crm_activities_read', 'crm:activities:read', 'Read Activities', 'Read activity timeline', 'crm', 'read', 'organization', NOW()),
-- Voice
('perm_voice_providers_manage', 'voice:providers:manage', 'Manage Voice Providers', 'Manage voice provider configurations', 'voice', 'manage', 'organization', NOW()),
('perm_voice_assistants_manage', 'voice:assistants:manage', 'Manage Assistants', 'Manage AI assistant configurations', 'voice', 'manage', 'organization', NOW()),
('perm_voice_calls_read', 'voice:calls:read', 'Read Call History', 'Read voice call history', 'voice', 'read', 'organization', NOW()),
('perm_voice_calls_execute', 'voice:calls:execute', 'Execute Calls', 'Execute voice calls', 'voice', 'execute', 'organization', NOW()),
('perm_voice_analytics_read', 'voice:analytics:read', 'Read Voice Analytics', 'Read voice analytics', 'voice', 'read', 'organization', NOW()),
-- Knowledge
('perm_knowledge_documents_create', 'knowledge:documents:create', 'Upload Documents', 'Upload knowledge documents', 'knowledge', 'create', 'organization', NOW()),
('perm_knowledge_documents_read', 'knowledge:documents:read', 'Read Documents', 'Read knowledge documents', 'knowledge', 'read', 'organization', NOW()),
('perm_knowledge_documents_delete', 'knowledge:documents:delete', 'Delete Documents', 'Delete knowledge documents', 'knowledge', 'delete', 'organization', NOW()),
('perm_knowledge_search_execute', 'knowledge:search:execute', 'Search Knowledge Base', 'Search knowledge base', 'knowledge', 'execute', 'organization', NOW()),
-- Settings
('perm_settings_org_manage', 'settings:organization:manage', 'Manage Organization Settings', 'Manage organization settings', 'settings', 'manage', 'organization', NOW()),
('perm_settings_members_manage', 'settings:members:manage', 'Manage Team Members', 'Manage organization members', 'settings', 'manage', 'organization', NOW()),
('perm_settings_roles_manage', 'settings:roles:manage', 'Manage Roles', 'Manage organization roles', 'settings', 'manage', 'organization', NOW()),
('perm_settings_billing_manage', 'settings:billing:manage', 'Manage Billing', 'Manage organization billing', 'settings', 'manage', 'organization', NOW()),
-- Platform
('perm_platform_orgs_manage', 'platform:organizations:manage', 'Manage All Organizations', 'Manage all organizations', 'platform', 'manage', 'platform', NOW()),
('perm_platform_plans_manage', 'platform:plans:manage', 'Manage Plans', 'Manage subscription plans', 'platform', 'manage', 'platform', NOW()),
('perm_platform_users_manage', 'platform:users:manage', 'Manage Platform Users', 'Manage platform users', 'platform', 'manage', 'platform', NOW()),
('perm_platform_audit_read', 'platform:audit:read', 'Read Platform Audit Logs', 'Read platform audit logs', 'platform', 'read', 'platform', NOW())
ON CONFLICT (key) DO NOTHING;

-- ── 3. Roles ────────────────────────────────────────────────────────────────
INSERT INTO "Role" (id, name, description, "isSystem", "organizationId", "createdAt", "updatedAt") VALUES
-- Platform roles (organizationId = null)
('role_super_admin', 'super_admin', 'Platform super administrator with full access', true, NULL, NOW(), NOW()),
('role_platform_admin', 'admin', 'Platform administrator', true, NULL, NOW(), NOW()),
-- Organization role templates
('role_org_owner', 'owner', 'Organization owner with full access', true, NULL, NOW(), NOW()),
('role_org_admin', 'admin', 'Organization administrator', true, NULL, NOW(), NOW()),
('role_org_manager', 'manager', 'Team manager with limited admin access', true, NULL, NOW(), NOW()),
('role_org_agent', 'agent', 'Support/sales agent with CRM access', true, NULL, NOW(), NOW()),
('role_org_employee', 'employee', 'Regular employee with limited access', true, NULL, NOW(), NOW())
ON CONFLICT (name, "organizationId") DO NOTHING;

-- ── 4. Role-Permission Mappings ─────────────────────────────────────────────
-- Super Admin gets ALL permissions
INSERT INTO "RolePermission" (id, "roleId", "permissionId")
SELECT gen_random_uuid(), 'role_super_admin', id FROM "Permission"
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- Platform Admin gets platform permissions + org permissions (non-platform scope)
INSERT INTO "RolePermission" (id, "roleId", "permissionId")
SELECT gen_random_uuid(), 'role_platform_admin', id FROM "Permission"
WHERE scope = 'platform' OR resource != 'platform'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- Owner gets all organization-scoped permissions
INSERT INTO "RolePermission" (id, "roleId", "permissionId")
SELECT gen_random_uuid(), 'role_org_owner', id FROM "Permission"
WHERE scope = 'organization'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- Admin gets most org permissions
INSERT INTO "RolePermission" (id, "roleId", "permissionId")
SELECT gen_random_uuid(), 'role_org_admin', id FROM "Permission"
WHERE scope = 'organization' AND resource IN ('crm', 'voice', 'knowledge', 'settings')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- Manager gets read + write on CRM, read on voice/knowledge
INSERT INTO "RolePermission" (id, "roleId", "permissionId")
SELECT gen_random_uuid(), 'role_org_manager', id FROM "Permission"
WHERE scope = 'organization' AND resource IN ('crm', 'voice', 'knowledge') AND action IN ('create', 'read', 'update')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- Agent gets read + write on CRM only
INSERT INTO "RolePermission" (id, "roleId", "permissionId")
SELECT gen_random_uuid(), 'role_org_agent', id FROM "Permission"
WHERE scope = 'organization' AND resource = 'crm' AND action IN ('create', 'read', 'update')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- Employee gets read-only on CRM
INSERT INTO "RolePermission" (id, "roleId", "permissionId")
SELECT gen_random_uuid(), 'role_org_employee', id FROM "Permission"
WHERE scope = 'organization' AND resource = 'crm' AND action = 'read'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- ── 5. Modules ──────────────────────────────────────────────────────────────
INSERT INTO "Module" (id, key, name, description, "isCore", "defaultEnabled", "createdAt", "updatedAt") VALUES
('mod_crm', 'crm', 'CRM', 'Customer Relationship Management', true, true, NOW(), NOW()),
('mod_voice', 'voice', 'Voice AI', 'AI Voice Calling & Conversation Intelligence', true, true, NOW(), NOW()),
('mod_knowledge', 'knowledge', 'Knowledge Base', 'Document Management & RAG', false, true, NOW(), NOW()),
('mod_automation', 'automation', 'Automation', 'AI Agents & Workflow Automation', false, false, NOW(), NOW()),
('mod_hcm', 'hcm', 'Human Capital Management', 'Employee Management & HR', false, false, NOW(), NOW()),
('mod_finance', 'finance', 'Finance & Accounting', 'Invoicing, Expenses & Financial Reports', false, false, NOW(), NOW())
ON CONFLICT (key) DO NOTHING;

-- ── 6. Plans ────────────────────────────────────────────────────────────────
INSERT INTO "Plan" (id, key, name, description, "monthlyPriceCents", "yearlyPriceCents", "isActive", "isPopular", "sortOrder", features, limits, "createdAt", "updatedAt") VALUES
('plan_starter', 'starter', 'Starter', 'Perfect for small teams getting started', 4900, 49000, true, false, 1,
 '["Up to 5 team members", "CRM with 10,000 contacts", "Voice AI (500 min/month)", "Knowledge Base (100 docs)", "Basic analytics", "Email support"]',
 '{"teamMembers": 5, "contacts": 10000, "voiceMinutes": 500, "documents": 100, "agents": 1, "workflows": 5}',
 NOW(), NOW()),
('plan_professional', 'professional', 'Professional', 'For growing businesses that need more power', 14900, 149000, true, true, 2,
 '["Up to 25 team members", "CRM with 100,000 contacts", "Voice AI (2,500 min/month)", "Knowledge Base (1,000 docs)", "Advanced analytics & reports", "Workflow automation (50/month)", "Priority email & chat support", "Custom roles & permissions"]',
 '{"teamMembers": 25, "contacts": 100000, "voiceMinutes": 2500, "documents": 1000, "agents": 5, "workflows": 50}',
 NOW(), NOW()),
('plan_enterprise', 'enterprise', 'Enterprise', 'For large organizations with advanced needs', 49900, 499000, true, false, 3,
 '["Unlimited team members", "Unlimited contacts", "Voice AI (10,000+ min/month)", "Unlimited Knowledge Base", "Custom analytics & dashboards", "Unlimited workflow automation", "24/7 phone & Slack support", "SSO & advanced security", "Dedicated success manager", "Custom SLA", "On-premise deployment option"]',
 '{"teamMembers": -1, "contacts": -1, "voiceMinutes": 10000, "documents": -1, "agents": -1, "workflows": -1}',
 NOW(), NOW())
ON CONFLICT (key) DO NOTHING;

-- ── 7. Plan-Module Entitlements ─────────────────────────────────────────────
INSERT INTO "PlanModule" (id, "planId", "moduleId", included, "limit")
SELECT gen_random_uuid(), p.id, m.id, true, NULL
FROM "Plan" p, "Module" m
WHERE (
  (p.key = 'starter' AND m.key IN ('crm', 'voice', 'knowledge'))
  OR (p.key = 'professional' AND m.key IN ('crm', 'voice', 'knowledge', 'automation'))
  OR (p.key = 'enterprise' AND m.key IN ('crm', 'voice', 'knowledge', 'automation', 'hcm', 'finance'))
)
ON CONFLICT ("planId", "moduleId") DO NOTHING;

-- ── 8. Default Organization Owner Membership ────────────────────────────────
INSERT INTO "User" (id, email, "passwordHash", name, "avatarUrl", phone, timezone, locale, "isActive", "emailVerified", "lastLoginAt", "createdAt", "updatedAt")
VALUES ('user_default_owner', 'owner@default-org.com', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/RK.PZvO.S', 'Default Organization Owner', NULL, NULL, 'UTC', 'en-US', true, true, NULL, NOW(), NOW())
ON CONFLICT (email) DO NOTHING;

INSERT INTO "OrganizationMember" (id, "organizationId", "userId", "roleId", status, "joinedAt", "invitedById", "invitedAt")
VALUES ('om_default_owner', 'org_default_001', 'user_default_owner', 'role_org_owner', 'active', NOW(), NULL, NULL)
ON CONFLICT ("organizationId", "userId") DO NOTHING;

-- ── 9. Default Subscription (Starter Plan) ──────────────────────────────────
INSERT INTO "Subscription" (id, "organizationId", "planId", "stripeCustomerId", "stripeSubscriptionId", status, "currentPeriodStart", "currentPeriodEnd", "trialStart", "trialEnd", "cancelAtPeriodEnd", "canceledAt", "endedAt", metadata, "createdAt", "updatedAt")
VALUES ('sub_default_starter', 'org_default_001',
  (SELECT id FROM "Plan" WHERE key = 'starter'),
  NULL, NULL, 'active', NOW(), NOW() + INTERVAL '1 year', NOW(), NOW() + INTERVAL '30 days',
  false, NULL, NULL, NULL, NOW(), NOW())
ON CONFLICT ("organizationId") DO NOTHING;

-- ── 10. Platform Super Admin User ───────────────────────────────────────────
INSERT INTO "AdminUser" (id, email, "passwordHash", name, "isActive", "lastLoginAt", "createdAt", "updatedAt")
VALUES ('admin_super_admin', 'superadmin@callflow.ai', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/RK.PZvO.S', 'Super Admin', true, NULL, NOW(), NOW())
ON CONFLICT (email) DO NOTHING;

-- ── Verification Queries ────────────────────────────────────────────────────
SELECT 'Organizations' as entity, COUNT(*) as count FROM "Organization"
UNION ALL SELECT 'Users', COUNT(*) FROM "User"
UNION ALL SELECT 'OrganizationMembers', COUNT(*) FROM "OrganizationMember"
UNION ALL SELECT 'Permissions', COUNT(*) FROM "Permission"
UNION ALL SELECT 'Roles', COUNT(*) FROM "Role"
UNION ALL SELECT 'RolePermissions', COUNT(*) FROM "RolePermission"
UNION ALL SELECT 'Modules', COUNT(*) FROM "Module"
UNION ALL SELECT 'Plans', COUNT(*) FROM "Plan"
UNION ALL SELECT 'PlanModules', COUNT(*) FROM "PlanModule"
UNION ALL SELECT 'Subscriptions', COUNT(*) FROM "Subscription"
UNION ALL SELECT 'AdminUsers', COUNT(*) FROM "AdminUser";