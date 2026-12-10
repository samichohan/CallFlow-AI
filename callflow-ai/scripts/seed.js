// scripts/seed.js
// Idempotent seed script for multi-tenant SaaS platform
// Run with: node scripts/seed.js
// Requires DATABASE_URL environment variable

const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database...");

  // ── 1. System Permissions ─────────────────────────────────────────────────
  console.log("  📝 Creating permissions...");
  const permissions = [
    // CRM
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

    // Voice
    { key: "voice:providers:manage", name: "Manage Voice Providers", resource: "voice", action: "manage", scope: "organization" },
    { key: "voice:assistants:manage", name: "Manage Assistants", resource: "voice", action: "manage", scope: "organization" },
    { key: "voice:calls:read", name: "Read Call History", resource: "voice", action: "read", scope: "organization" },
    { key: "voice:calls:execute", name: "Execute Calls", resource: "voice", action: "execute", scope: "organization" },
    { key: "voice:analytics:read", name: "Read Voice Analytics", resource: "voice", action: "read", scope: "organization" },

    // Knowledge
    { key: "knowledge:documents:create", name: "Upload Documents", resource: "knowledge", action: "create", scope: "organization" },
    { key: "knowledge:documents:read", name: "Read Documents", resource: "knowledge", action: "read", scope: "organization" },
    { key: "knowledge:documents:delete", name: "Delete Documents", resource: "knowledge", action: "delete", scope: "organization" },
    { key: "knowledge:search:execute", name: "Search Knowledge Base", resource: "knowledge", action: "execute", scope: "organization" },

    // Settings
    { key: "settings:organization:manage", name: "Manage Organization Settings", resource: "settings", action: "manage", scope: "organization" },
    { key: "settings:members:manage", name: "Manage Team Members", resource: "settings", action: "manage", scope: "organization" },
    { key: "settings:roles:manage", name: "Manage Roles", resource: "settings", action: "manage", scope: "organization" },
    { key: "settings:billing:manage", name: "Manage Billing", resource: "settings", action: "manage", scope: "organization" },

    // Platform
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
  console.log(`    ✓ ${permissions.length} permissions`);

  // ── 2. System Roles ───────────────────────────────────────────────────────
  console.log("  👥 Creating roles...");

  // Platform roles (organizationId = null)
  const superAdminRole = await prisma.role.upsert({
    where: { name_organizationId: { name: "super_admin", organizationId: null } },
    update: {},
    create: {
      name: "super_admin",
      description: "Platform super administrator with full access",
      isSystem: true,
      organizationId: null,
    },
  });

  const platformAdminRole = await prisma.role.upsert({
    where: { name_organizationId: { name: "admin", organizationId: null } },
    update: {},
    create: {
      name: "admin",
      description: "Platform administrator",
      isSystem: true,
      organizationId: null,
    },
  });

  // Organization roles templates
  const orgRoleTemplates = [
    { name: "owner", description: "Organization owner with full access", isSystem: true },
    { name: "admin", description: "Organization administrator", isSystem: true },
    { name: "manager", description: "Team manager with limited admin access", isSystem: true },
    { name: "agent", description: "Support/sales agent with CRM access", isSystem: true },
    { name: "employee", description: "Regular employee with limited access", isSystem: true },
  ];

  const orgRoles = {};
  for (const role of orgRoleTemplates) {
    const r = await prisma.role.upsert({
      where: { name_organizationId: { name: role.name, organizationId: null } },
      update: {},
      create: { ...role, organizationId: null },
    });
    orgRoles[role.name] = r;
  }

  console.log(`    ✓ Super Admin + ${orgRoleTemplates.length} org role templates`);

  // ── 3. Role-Permission Assignments ────────────────────────────────────────
  console.log("  🔗 Assigning permissions to roles...");

  const allPermissions = await prisma.permission.findMany();

  // Super Admin gets ALL permissions
  for (const perm of allPermissions) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: superAdminRole.id, permissionId: perm.id } },
      update: {},
      create: { roleId: superAdminRole.id, permissionId: perm.id },
    });
  }

  // Platform Admin gets platform permissions + org permissions (non-platform)
  for (const perm of allPermissions.filter(p => p.scope === "platform" || p.resource !== "platform")) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: platformAdminRole.id, permissionId: perm.id } },
      update: {},
      create: { roleId: platformAdminRole.id, permissionId: perm.id },
    });
  }

  console.log("    ✓ Role-permission assignments");

  // ── 4. Modules ────────────────────────────────────────────────────────────
  console.log("  📦 Creating modules...");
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
  console.log(`    ✓ ${modules.length} modules`);

  // ── 5. Plans ──────────────────────────────────────────────────────────────
  console.log("  💰 Creating plans...");

  const allModules = await prisma.module.findMany();
  const moduleMap = new Map(allModules.map(m => [m.key, m.id]));

  const plans = [
    {
      key: "starter",
      name: "Starter",
      description: "Perfect for small teams getting started",
      monthlyPriceCents: 4900,
      yearlyPriceCents: 49000,
      isActive: true,
      isPopular: false,
      sortOrder: 1,
      features: ["Up to 5 team members", "CRM with 10,000 contacts", "Voice AI (500 min/month)", "Knowledge Base (100 docs)", "Basic analytics", "Email support"],
      limits: { teamMembers: 5, contacts: 10000, voiceMinutes: 500, documents: 100, agents: 1, workflows: 5 },
      moduleKeys: ["crm", "voice", "knowledge"],
    },
    {
      key: "professional",
      name: "Professional",
      description: "For growing businesses that need more power",
      monthlyPriceCents: 14900,
      yearlyPriceCents: 149000,
      isActive: true,
      isPopular: true,
      sortOrder: 2,
      features: ["Up to 25 team members", "CRM with 100,000 contacts", "Voice AI (2,500 min/month)", "Knowledge Base (1,000 docs)", "Advanced analytics & reports", "Workflow automation (50/month)", "Priority email & chat support", "Custom roles & permissions"],
      limits: { teamMembers: 25, contacts: 100000, voiceMinutes: 2500, documents: 1000, agents: 5, workflows: 50 },
      moduleKeys: ["crm", "voice", "knowledge", "automation"],
    },
    {
      key: "enterprise",
      name: "Enterprise",
      description: "For large organizations with advanced needs",
      monthlyPriceCents: 49900,
      yearlyPriceCents: 499000,
      isActive: true,
      isPopular: false,
      sortOrder: 3,
      features: ["Unlimited team members", "Unlimited contacts", "Voice AI (10,000+ min/month)", "Unlimited Knowledge Base", "Custom analytics & dashboards", "Unlimited workflow automation", "24/7 phone & Slack support", "SSO & advanced security", "Dedicated success manager", "Custom SLA", "On-premise deployment option"],
      limits: { teamMembers: -1, contacts: -1, voiceMinutes: 10000, documents: -1, agents: -1, workflows: -1 },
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
  console.log(`    ✓ ${plans.length} plans`);

  // ── 6. Default Organization ───────────────────────────────────────────────
  console.log("  🏢 Creating default organization...");

  const defaultOrg = await prisma.organization.upsert({
    where: { slug: "default-org" },
    update: {},
    create: {
      id: "org_default_001",
      name: "Default Organization",
      slug: "default-org",
      status: "active",
      timezone: "UTC",
      locale: "en-US",
    },
  });
  console.log(`    ✓ Organization: ${defaultOrg.name}`);

  // ── 7. Super Admin User ───────────────────────────────────────────────────
  console.log("  👤 Creating platform super admin...");

  const bcrypt = require("bcryptjs");
  const superAdminPassword = "ChangeMe123!";
  const passwordHash = await bcrypt.hash(superAdminPassword, 12);

  const superAdmin = await prisma.adminUser.upsert({
    where: { email: "superadmin@callflow.ai" },
    update: {},
    create: {
      email: "superadmin@callflow.ai",
      passwordHash,
      name: "Super Admin",
      role: "super_admin",
      isActive: true,
    },
  });
  console.log(`    ✓ Super Admin: superadmin@callflow.ai / ${superAdminPassword}`);

  // ── 8. Default Organization Owner Membership ──────────────────────────────
  console.log("  👤 Creating organization owner membership...");

  const ownerRole = await prisma.role.findFirst({
    where: { name: "owner", organizationId: null },
  });

  if (!ownerRole) {
    throw new Error("Owner role not found");
  }

  const owner = await prisma.user.upsert({
    where: { email: "owner@default-org.com" },
    update: {},
    create: {
      email: "owner@default-org.com",
      passwordHash: await bcrypt.hash("ChangeMe123!", 12),
      name: "Default Organization Owner",
      isActive: true,
      emailVerified: true,
    },
  });

  await prisma.organizationMember.upsert({
    where: { organizationId_userId: { organizationId: defaultOrg.id, userId: owner.id } },
    update: {},
    create: {
      organizationId: defaultOrg.id,
      userId: owner.id,
      roleId: ownerRole.id,
      status: "active",
      joinedAt: new Date(),
    },
  });

  // ── 9. Default Subscription (Starter Plan) ────────────────────────────────
  console.log("  📋 Creating default subscription...");

  const starterPlan = await prisma.plan.findUnique({ where: { key: "starter" } });
  if (starterPlan) {
    const subscription = await prisma.subscription.upsert({
      where: { organizationId: defaultOrg.id },
      update: {},
      create: {
        organizationId: defaultOrg.id,
        planId: starterPlan.id,
        status: "active",
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        trialStart: new Date(),
        trialEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
    console.log(`    ✓ Subscription: Starter Plan (trial: 30 days)`);
  }

  console.log("\n✅ Database seeded successfully!");
  console.log("\n📋 Credentials:");
  console.log("   Super Admin: superadmin@callflow.ai / ChangeMe123!");
  console.log("   Org Owner:   owner@default-org.com / ChangeMe123!");
}

main()
  .catch((e) => {
    console.error("❌ Seed error:", e);
    process.exit(1);
  })
  .finally(async () => { await prisma.$disconnect(); });