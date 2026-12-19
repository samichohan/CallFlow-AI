// prisma/seed.ts
// Run with: npm run db:seed
// Seeds default data for multi-tenant SaaS platform

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function hashPassword(password: string): Promise<string> {
  // Simple hash for development - in production use bcrypt
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
}

async function main() {
  console.log("🌱 Seeding database...");

  // ── Clear existing data (in development only) ────────────────────────────────
  if (process.env.NODE_ENV === "development") {
    await prisma.webhookEvent.deleteMany();
    await prisma.providerUsageLog.deleteMany();
    await prisma.providerConnectionLog.deleteMany();
    await prisma.configurationAuditLog.deleteMany();
    await prisma.configurationVersion.deleteMany();
    await prisma.voiceProvider.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.usageRecord.deleteMany();
    await prisma.usageLimit.deleteMany();
    await prisma.subscriptionItem.deleteMany();
    await prisma.subscription.deleteMany();
    await prisma.billingCustomer.deleteMany();
    await prisma.planModule.deleteMany();
    await prisma.module.deleteMany();
    await prisma.plan.deleteMany();
    await prisma.invitation.deleteMany();
    await prisma.rolePermission.deleteMany();
    await prisma.permission.deleteMany();
    await prisma.role.deleteMany();
    await prisma.organizationMember.deleteMany();
    await prisma.organization.deleteMany();
    await prisma.user.deleteMany();
    await prisma.adminSession.deleteMany();
    await prisma.adminUser.deleteMany();
    // Existing CRM data
    await prisma.document.deleteMany();
    await prisma.knowledgeBase.deleteMany();
    await prisma.supportTicket.deleteMany();
    await prisma.call.deleteMany();
    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany();
    await prisma.customer.deleteMany();
    await prisma.lead.deleteMany();
    await prisma.deal.deleteMany();
    await prisma.activity.deleteMany();
    await prisma.pipelineStage.deleteMany();
    await prisma.pipeline.deleteMany();
  }

  // ── System Permissions ───────────────────────────────────────────────────────
  const permissions = [
    // CRM Permissions
    { key: "crm:customers:create", name: "Create Customers", resource: "crm", action: "create", scope: "organization" },
    { key: "crm:customers:read", name: "Read Customers", resource: "crm", action: "read", scope: "organization" },
    { key: "crm:customers:update", name: "Update Customers", resource: "crm", action: "update", scope: "organization" },
    { key: "crm:customers:delete", name: "Delete Customers", resource: "crm", action: "delete", scope: "organization" },
    { key: "crm:leads:create", name: "Create Leads", resource: "crm", action: "create", scope: "organization" },
    { key: "crm:leads:read", name: "Read Leads", resource: "crm", action: "read", scope: "organization" },
    { key: "crm:leads:update", name: "Update Leads", resource: "crm", action: "update", scope: "organization" },
    { key: "crm:leads:delete", name: "Delete Leads", resource: "crm", action: "delete", scope: "organization" },
    { key: "crm:deals:create", name: "Create Deals", resource: "crm", action: "create", scope: "organization" },
    { key: "crm:deals:read", name: "Read Deals", resource: "crm", action: "read", scope: "organization" },
    { key: "crm:deals:update", name: "Update Deals", resource: "crm", action: "update", scope: "organization" },
    { key: "crm:deals:delete", name: "Delete Deals", resource: "crm", action: "delete", scope: "organization" },
    { key: "crm:pipelines:manage", name: "Manage Pipelines", resource: "crm", action: "manage", scope: "organization" },
    { key: "crm:orders:create", name: "Create Orders", resource: "crm", action: "create", scope: "organization" },
    { key: "crm:orders:read", name: "Read Orders", resource: "crm", action: "read", scope: "organization" },
    { key: "crm:orders:update", name: "Update Orders", resource: "crm", action: "update", scope: "organization" },
    { key: "crm:tickets:create", name: "Create Tickets", resource: "crm", action: "create", scope: "organization" },
    { key: "crm:tickets:read", name: "Read Tickets", resource: "crm", action: "read", scope: "organization" },
    { key: "crm:tickets:update", name: "Update Tickets", resource: "crm", action: "update", scope: "organization" },
    { key: "crm:activities:read", name: "Read Activities", resource: "crm", action: "read", scope: "organization" },

    // Voice Permissions
    { key: "voice:providers:manage", name: "Manage Voice Providers", resource: "voice", action: "manage", scope: "organization" },
    { key: "voice:assistants:manage", name: "Manage Assistants", resource: "voice", action: "manage", scope: "organization" },
    { key: "voice:calls:read", name: "Read Call History", resource: "voice", action: "read", scope: "organization" },
    { key: "voice:calls:execute", name: "Execute Calls", resource: "voice", action: "execute", scope: "organization" },
    { key: "voice:analytics:read", name: "Read Voice Analytics", resource: "voice", action: "read", scope: "organization" },

    // Knowledge Base Permissions
    { key: "knowledge:documents:create", name: "Upload Documents", resource: "knowledge", action: "create", scope: "organization" },
    { key: "knowledge:documents:read", name: "Read Documents", resource: "knowledge", action: "read", scope: "organization" },
    { key: "knowledge:documents:delete", name: "Delete Documents", resource: "knowledge", action: "delete", scope: "organization" },
    { key: "knowledge:search:execute", name: "Search Knowledge Base", resource: "knowledge", action: "execute", scope: "organization" },

    // HCM Permissions
    { key: "hcm:employees:create", name: "Create Employees", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:employees:read", name: "Read Employees", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:employees:update", name: "Update Employees", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:employees:delete", name: "Delete Employees", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:departments:create", name: "Create Departments", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:departments:read", name: "Read Departments", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:departments:update", name: "Update Departments", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:departments:delete", name: "Delete Departments", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:attendance:create", name: "Create Attendance", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:attendance:read", name: "Read Attendance", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:leave:create", name: "Create Leave", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:leave:read", name: "Read Leave", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:leave:update", name: "Update Leave", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:designations:read", name: "Read Designations", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:designations:create", name: "Create Designations", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:designations:update", name: "Update Designations", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:designations:delete", name: "Delete Designations", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:branches:read", name: "Read Branches", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:branches:create", name: "Create Branches", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:branches:update", name: "Update Branches", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:branches:delete", name: "Delete Branches", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:recruitment:read", name: "Read Recruitment", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:recruitment:create", name: "Create Recruitment", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:recruitment:update", name: "Update Recruitment", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:recruitment:delete", name: "Delete Recruitment", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:payroll:read", name: "Read Payroll", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:payroll:create", name: "Create Payroll", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:payroll:update", name: "Update Payroll", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:performance:read", name: "Read Performance", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:performance:create", name: "Create Performance", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:performance:update", name: "Update Performance", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:documents:read", name: "Read Employee Documents", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:documents:create", name: "Create Employee Documents", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:documents:delete", name: "Delete Employee Documents", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:notifications:read", name: "Read HR Notifications", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:notifications:create", name: "Create HR Notifications", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:holidays:read", name: "Read Holidays", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:holidays:create", name: "Create Holidays", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:policies:read", name: "Read Attendance Policies", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:policies:create", name: "Create Attendance Policies", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:self_service:read", name: "Read Employee Self Service", resource: "hcm", action: "read", scope: "own" },

    // Settings Permissions
    { key: "settings:organization:manage", name: "Manage Organization Settings", resource: "settings", action: "manage", scope: "organization" },
    { key: "settings:members:manage", name: "Manage Team Members", resource: "settings", action: "manage", scope: "organization" },
    { key: "settings:roles:manage", name: "Manage Roles", resource: "settings", action: "manage", scope: "organization" },
    { key: "settings:billing:manage", name: "Manage Billing", resource: "settings", action: "manage", scope: "organization" },

    // HCM Permissions
    { key: "hcm:employees:create", name: "Create Employees", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:employees:read", name: "Read Employees", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:employees:update", name: "Update Employees", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:employees:delete", name: "Delete Employees", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:departments:create", name: "Create Departments", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:departments:read", name: "Read Departments", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:departments:update", name: "Update Departments", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:departments:delete", name: "Delete Departments", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:designations:create", name: "Create Designations", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:designations:read", name: "Read Designations", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:designations:update", name: "Update Designations", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:designations:delete", name: "Delete Designations", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:branches:create", name: "Create Branches", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:branches:read", name: "Read Branches", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:branches:update", name: "Update Branches", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:branches:delete", name: "Delete Branches", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:job-postings:create", name: "Create Job Postings", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:job-postings:read", name: "Read Job Postings", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:job-postings:update", name: "Update Job Postings", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:job-postings:delete", name: "Delete Job Postings", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:job-applications:create", name: "Create Job Applications", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:job-applications:read", name: "Read Job Applications", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:job-applications:update", name: "Update Job Applications", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:job-applications:delete", name: "Delete Job Applications", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:interviews:create", name: "Create Interviews", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:interviews:read", name: "Read Interviews", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:interviews:update", name: "Update Interviews", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:interviews:delete", name: "Delete Interviews", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:attendance:create", name: "Create Attendance Records", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:attendance:read", name: "Read Attendance Records", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:attendance:update", name: "Update Attendance Records", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:attendance:delete", name: "Delete Attendance Records", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:leave-types:create", name: "Create Leave Types", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:leave-types:read", name: "Read Leave Types", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:leave-types:update", name: "Update Leave Types", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:leave-types:delete", name: "Delete Leave Types", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:leave-requests:create", name: "Create Leave Requests", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:leave-requests:read", name: "Read Leave Requests", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:leave-requests:update", name: "Update Leave Requests", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:leave-requests:delete", name: "Delete Leave Requests", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:payroll:create", name: "Create Payroll Records", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:payroll:read", name: "Read Payroll Records", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:payroll:update", name: "Update Payroll Records", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:payroll:delete", name: "Delete Payroll Records", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:performance:create", name: "Create Performance Reviews", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:performance:read", name: "Read Performance Reviews", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:performance:update", name: "Update Performance Reviews", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:performance:delete", name: "Delete Performance Reviews", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:documents:create", name: "Create Employee Documents", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:documents:read", name: "Read Employee Documents", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:documents:update", name: "Update Employee Documents", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:documents:delete", name: "Delete Employee Documents", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:notifications:create", name: "Create HR Notifications", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:notifications:read", name: "Read HR Notifications", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:notifications:update", name: "Update HR Notifications", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:notifications:delete", name: "Delete HR Notifications", resource: "hcm", action: "delete", scope: "organization" },
    { key: "hcm:recruitment:create", name: "Create Recruitment Records", resource: "hcm", action: "create", scope: "organization" },
    { key: "hcm:recruitment:read", name: "Read Recruitment Records", resource: "hcm", action: "read", scope: "organization" },
    { key: "hcm:recruitment:update", name: "Update Recruitment Records", resource: "hcm", action: "update", scope: "organization" },
    { key: "hcm:recruitment:delete", name: "Delete Recruitment Records", resource: "hcm", action: "delete", scope: "organization" },

    // Platform Permissions (Super Admin only)
    { key: "platform:organizations:manage", name: "Manage All Organizations", resource: "platform", action: "manage", scope: "platform" },
    { key: "platform:plans:manage", name: "Manage Plans", resource: "platform", action: "manage", scope: "platform" },
    { key: "platform:users:manage", name: "Manage Platform Users", resource: "platform", action: "manage", scope: "platform" },
    { key: "platform:audit:read", name: "Read Platform Audit Logs", resource: "platform", action: "read", scope: "platform" },
  ];

  for (const perm of permissions) {
    await prisma.permission.upsert({
      where: { key: perm.key },
      update: perm,
      create: perm,
    });
  }
  console.log(`  ✓ Created ${permissions.length} permissions`);

  // ── System Roles ─────────────────────────────────────────────────────────────
  // Platform roles (organizationId = null)
  const ensurePlatformRole = async (name: string, description: string) => {
    const existing = await prisma.role.findFirst({
      where: { name, organizationId: null },
    });
    if (existing) return existing;
    return prisma.role.create({
      data: {
        name,
        description,
        isSystem: true,
        organizationId: null,
      },
    });
  };

  const platformSuperAdmin = await ensurePlatformRole(
    "super_admin",
    "Platform super administrator with full access"
  );

  const platformAdmin = await ensurePlatformRole(
    "admin",
    "Platform administrator"
  );

  // Organization roles (will be created per organization, but we create templates)
  const orgRoles = [
    { name: "owner", description: "Organization owner with full access", isSystem: true },
    { name: "admin", description: "Organization administrator", isSystem: true },
    { name: "manager", description: "Team manager with limited admin access", isSystem: true },
    { name: "agent", description: "Support/sales agent with CRM access", isSystem: true },
    { name: "employee", description: "Regular employee with limited access", isSystem: true },
  ];

  for (const role of orgRoles) {
    await prisma.role.upsert({
      where: { name_organizationId: { name: role.name, organizationId: "template" } },
      update: {},
      create: {
        ...role,
        organizationId: "template", // Placeholder, real org roles created per org
      },
    });
  }
  console.log("  ✓ Created system roles");

  // ── Role-Permission Assignments ──────────────────────────────────────────────
  // Super Admin gets all permissions
  const allPermissions = await prisma.permission.findMany();
  for (const perm of allPermissions) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: platformSuperAdmin.id, permissionId: perm.id } },
      update: {},
      create: { roleId: platformSuperAdmin.id, permissionId: perm.id },
    });
  }

  // Platform Admin gets platform permissions + most org permissions
  const platformPerms = allPermissions.filter(p => p.scope === "platform" || p.resource !== "platform");
  for (const perm of platformPerms) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: platformAdmin.id, permissionId: perm.id } },
      update: {},
      create: { roleId: platformAdmin.id, permissionId: perm.id },
    });
  }

  console.log("  ✓ Assigned permissions to roles");

  // ── Default Modules ──────────────────────────────────────────────────────────
  const modules = [
    { key: "crm", name: "CRM", description: "Customer Relationship Management", isCore: true, defaultEnabled: true },
    { key: "voice", name: "Voice AI", description: "AI Voice Calling & Conversation Intelligence", isCore: true, defaultEnabled: true },
    { key: "knowledge", name: "Knowledge Base", description: "Document Management & RAG", isCore: false, defaultEnabled: true },
    { key: "automation", name: "Automation", description: "AI Agents & Workflow Automation", isCore: false, defaultEnabled: false },
    { key: "hcm", name: "Human Capital Management", description: "Employee Management & HR", isCore: false, defaultEnabled: false },
    { key: "finance", name: "Finance & Accounting", description: "Invoicing, Expenses & Financial Reports", isCore: false, defaultEnabled: false },
  ];

  for (const mod of modules) {
    await prisma.module.upsert({
      where: { key: mod.key },
      update: mod,
      create: mod,
    });
  }
  console.log(`  ✓ Created ${modules.length} modules`);

  // ── Default Plans ────────────────────────────────────────────────────────────
  const allModules = await prisma.module.findMany();
  const moduleMap = new Map(allModules.map(m => [m.key, m.id]));

  const plans = [
    {
      key: "starter",
      name: "Starter",
      description: "Perfect for small teams getting started",
      monthlyPriceCents: 4900, // $49/month
      yearlyPriceCents: 49000, // $490/year (17% off)
      isActive: true,
      isPopular: false,
      sortOrder: 1,
      features: [
        "Up to 5 team members",
        "CRM with 10,000 contacts",
        "Voice AI (500 min/month)",
        "Knowledge Base (100 docs)",
        "Basic analytics",
        "Email support",
      ],
      limits: {
        teamMembers: 5,
        contacts: 10000,
        voiceMinutes: 500,
        documents: 100,
        agents: 1,
        workflows: 5,
      },
      moduleKeys: ["crm", "voice", "knowledge"],
    },
    {
      key: "professional",
      name: "Professional",
      description: "For growing businesses that need more power",
      monthlyPriceCents: 14900, // $149/month
      yearlyPriceCents: 149000, // $1,490/year (17% off)
      isActive: true,
      isPopular: true,
      sortOrder: 2,
      features: [
        "Up to 25 team members",
        "CRM with 100,000 contacts",
        "Voice AI (2,500 min/month)",
        "Knowledge Base (1,000 docs)",
        "Advanced analytics & reports",
        "Workflow automation (50/month)",
        "Priority email & chat support",
        "Custom roles & permissions",
      ],
      limits: {
        teamMembers: 25,
        contacts: 100000,
        voiceMinutes: 2500,
        documents: 1000,
        agents: 5,
        workflows: 50,
      },
      moduleKeys: ["crm", "voice", "knowledge", "automation"],
    },
    {
      key: "enterprise",
      name: "Enterprise",
      description: "For large organizations with advanced needs",
      monthlyPriceCents: 49900, // $499/month
      yearlyPriceCents: 499000, // $4,990/year (17% off)
      isActive: true,
      isPopular: false,
      sortOrder: 3,
      features: [
        "Unlimited team members",
        "Unlimited contacts",
        "Voice AI (10,000+ min/month)",
        "Unlimited Knowledge Base",
        "Custom analytics & dashboards",
        "Unlimited workflow automation",
        "24/7 phone & Slack support",
        "SSO & advanced security",
        "Dedicated success manager",
        "Custom SLA",
        "On-premise deployment option",
      ],
      limits: {
        teamMembers: -1, // unlimited
        contacts: -1,
        voiceMinutes: 10000,
        documents: -1,
        agents: -1,
        workflows: -1,
      },
      moduleKeys: ["crm", "voice", "knowledge", "automation", "hcm", "finance"],
    },
  ];

  for (const plan of plans) {
    const { moduleKeys, ...planData } = plan;
    const createdPlan = await prisma.plan.upsert({
      where: { key: plan.key },
      update: planData,
      create: planData,
    });

    // Link modules to plan
    for (const modKey of moduleKeys) {
      const moduleId = moduleMap.get(modKey);
      if (moduleId) {
        await prisma.planModule.upsert({
          where: { planId_moduleId: { planId: createdPlan.id, moduleId } },
          update: { included: true },
          create: { planId: createdPlan.id, moduleId, included: true },
        });
      }
    }
  }
  console.log(`  ✓ Created ${plans.length} plans with module entitlements`);

  // ── Platform Super Admin User ────────────────────────────────────────────────
  const superAdminEmail = "superadmin@callflow.ai";
  let superAdmin = await prisma.adminUser.findUnique({ where: { email: superAdminEmail } });
  
  if (!superAdmin) {
    const passwordHash = await hashPassword("ChangeMe123!");
    superAdmin = await prisma.adminUser.create({
      data: {
        email: superAdminEmail,
        passwordHash,
        name: "Super Admin",
        role: "super_admin",
        isActive: true,
      },
    });
    console.log("  ✓ Created platform super admin (email: superadmin@callflow.ai, password: ChangeMe123!)");
  }

  // ── Default Demo User, Organization, Membership & Enterprise Subscription ────
  let demoUser = await prisma.user.findUnique({ where: { email: superAdminEmail } });
  if (!demoUser) {
    demoUser = await prisma.user.create({
      data: {
        email: superAdminEmail,
        passwordHash: superAdmin.passwordHash,
        name: "Super Admin",
        isActive: true,
        emailVerified: true,
      },
    });
  }

  let demoOrg = await prisma.organization.findUnique({ where: { slug: "callflow-demo" } });
  if (!demoOrg) {
    demoOrg = await prisma.organization.create({
      data: {
        name: "CallFlow Demo Org",
        slug: "callflow-demo",
        status: "active",
        ownedOrgs: {
          connect: { id: demoUser.id },
        },
      },
    });
  }

  let ownerRole = await prisma.role.findFirst({
    where: { name: "owner", organizationId: demoOrg.id },
  });
  if (!ownerRole) {
    ownerRole = await prisma.role.create({
      data: {
        name: "owner",
        description: "Organization owner with full access",
        isSystem: true,
        organizationId: demoOrg.id,
      },
    });
    for (const perm of allPermissions) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: ownerRole.id, permissionId: perm.id } },
        update: {},
        create: { roleId: ownerRole.id, permissionId: perm.id },
      });
    }
  }

  const existingMembership = await prisma.organizationMember.findFirst({
    where: { organizationId: demoOrg.id, userId: demoUser.id },
  });
  if (!existingMembership) {
    await prisma.organizationMember.create({
      data: {
        organizationId: demoOrg.id,
        userId: demoUser.id,
        roleId: ownerRole.id,
        status: "active",
      },
    });
  }

  const enterprisePlan = await prisma.plan.findUnique({ where: { key: "enterprise" } });
  if (enterprisePlan) {
    const existingSub = await prisma.subscription.findFirst({
      where: { organizationId: demoOrg.id, status: { in: ["trialing", "active"] } },
    });
    if (!existingSub) {
      const now = new Date();
      const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      const sub = await prisma.subscription.create({
        data: {
          organizationId: demoOrg.id,
          planId: enterprisePlan.id,
          status: "active",
          currentPeriodStart: now,
          currentPeriodEnd: nextMonth,
        },
      });
      for (const mod of allModules) {
        await prisma.subscriptionItem.create({
          data: {
            subscriptionId: sub.id,
            moduleId: mod.id,
            quantity: 1,
          },
        });
      }
    }
  }
  console.log("  ✓ Created default organization (CallFlow Demo Org) with Enterprise modules enabled");

  console.log("\n✅ Database seeded successfully!");
}

main()
  .catch((e) => { console.error("❌ Seed error:", e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });