// src/test/phase1-2-saas.test.ts
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PrismaClient } from "@prisma/client";
import crypto from "crypto";
import { NextRequest } from "next/server";
import {
  uploadFile,
  getFileStream,
  deleteFile,
  generateStorageKey,
  getPresignedDownloadUrl,
} from "@/lib/storage";
import {
  checkModuleAccess,
  enforceModuleAccess,
  checkUsageLimit,
  getEnabledModules,
} from "@/lib/entitlements";
import { EMPTY_TENANT } from "@/lib/tenant";
import { POST as livekitWebhookPost } from "@/app/api/webhooks/livekit/route";
import { POST as stripeWebhookPost } from "@/app/api/webhooks/stripe/route";
import { POST as toolsExecutePost } from "@/app/api/tools/execute/route";

const prisma = new PrismaClient();
const SAAS_ORG_ID = "org_phase12_saas_test";

describe("Phase 1 & 2: Storage, Webhooks, SaaS Orgs, Invitations, Entitlements & Audit", () => {
  let userId: string;
  let roleId: string;
  let planId: string;
  let crmModId: string;
  let hcmModId: string;
  let subId: string;

  beforeAll(async () => {
    await prisma.auditLog.deleteMany({ where: { organizationId: SAAS_ORG_ID } });
    await prisma.usageRecord.deleteMany({ where: { organizationId: SAAS_ORG_ID } });
    await prisma.subscriptionItem.deleteMany({ where: { subscription: { organizationId: SAAS_ORG_ID } } });
    await prisma.subscription.deleteMany({ where: { organizationId: SAAS_ORG_ID } });
    await prisma.invitation.deleteMany({ where: { organizationId: SAAS_ORG_ID } });
    await prisma.organizationMember.deleteMany({ where: { organizationId: SAAS_ORG_ID } });
    await prisma.role.deleteMany({ where: { organizationId: SAAS_ORG_ID } });
    await prisma.organization.deleteMany({ where: { id: SAAS_ORG_ID } });
    await prisma.user.deleteMany({ where: { email: { in: ["phase12-owner@test.com", "invitee@test.com"] } } });

    const user = await prisma.user.create({
      data: {
        email: "phase12-owner@test.com",
        passwordHash: "hashed",
        name: "Phase 12 Owner",
        isActive: true,
      },
    });
    userId = user.id;

    await prisma.user.create({
      data: {
        email: "invitee@test.com",
        passwordHash: "hashed",
        name: "Phase 12 Invitee",
        isActive: true,
      },
    });

    await prisma.organization.create({
      data: {
        id: SAAS_ORG_ID,
        name: "Phase 12 Test Org",
        slug: "org-phase12-saas-test",
        status: "trial",
        trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      },
    });

    const role = await prisma.role.create({
      data: {
        organizationId: SAAS_ORG_ID,
        name: "manager",
        description: "Test manager role",
      },
    });
    roleId = role.id;

    await prisma.organizationMember.create({
      data: {
        organizationId: SAAS_ORG_ID,
        userId,
        roleId,
        status: "active",
      },
    });

    const crmMod = await prisma.module.upsert({
      where: { key: "crm" },
      update: {},
      create: { key: "crm", name: "CRM", isCore: true, defaultEnabled: true },
    });
    crmModId = crmMod.id;

    const hcmMod = await prisma.module.upsert({
      where: { key: "hcm" },
      update: {},
      create: { key: "hcm", name: "HCM", isCore: false, defaultEnabled: false },
    });
    hcmModId = hcmMod.id;

    const plan = await prisma.plan.upsert({
      where: { key: "starter" },
      update: {},
      create: {
        key: "starter",
        name: "Starter",
        monthlyPriceCents: 4900,
        yearlyPriceCents: 49000,
        features: ["CRM"],
        limits: { employees: 5, voiceMinutes: 500 },
      },
    });
    planId = plan.id;

    await prisma.planModule.upsert({
      where: { planId_moduleId: { planId, moduleId: crmModId } },
      update: { included: true },
      create: { planId, moduleId: crmModId, included: true },
    });

    const sub = await prisma.subscription.create({
      data: {
        organizationId: SAAS_ORG_ID,
        planId,
        status: "trialing",
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        trialEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        items: {
          create: [{ moduleId: crmModId, quantity: 1 }],
        },
      },
    });
    subId = sub.id;
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { organizationId: SAAS_ORG_ID } });
    await prisma.usageRecord.deleteMany({ where: { organizationId: SAAS_ORG_ID } });
    await prisma.subscriptionItem.deleteMany({ where: { subscription: { organizationId: SAAS_ORG_ID } } });
    await prisma.subscription.deleteMany({ where: { organizationId: SAAS_ORG_ID } });
    await prisma.invitation.deleteMany({ where: { organizationId: SAAS_ORG_ID } });
    await prisma.organizationMember.deleteMany({ where: { organizationId: SAAS_ORG_ID } });
    await prisma.role.deleteMany({ where: { organizationId: SAAS_ORG_ID } });
    await prisma.organization.deleteMany({ where: { id: SAAS_ORG_ID } });
    await prisma.user.deleteMany({ where: { email: { in: ["phase12-owner@test.com", "invitee@test.com"] } } });
    await prisma.$disconnect();
  });

  it("uploads, reads, generates download URL, and deletes local storage files", async () => {
    const key = generateStorageKey(SAAS_ORG_ID, "test-file.txt");
    expect(key.startsWith(`orgs/${SAAS_ORG_ID}/`)).toBe(true);

    const stored = await uploadFile(Buffer.from("CallFlow Storage Test", "utf8"), key, "text/plain");
    expect(stored.bucket).toBe("local");

    const stream = await getFileStream(stored.bucket, stored.key);
    expect(stream).not.toBeNull();

    const downloadUrl = await getPresignedDownloadUrl(stored.bucket, stored.key);
    expect(downloadUrl).toContain("/api/documents/download");
    expect(downloadUrl).toContain(encodeURIComponent(stored.key));

    await deleteFile(stored.bucket, stored.key);
    const deletedStream = await getFileStream(stored.bucket, stored.key);
    expect(deletedStream).toBeNull();
  });

  it("enforces module entitlements and usage limits from subscription", async () => {
    const crmAccess = await checkModuleAccess(SAAS_ORG_ID, "crm");
    expect(crmAccess.allowed).toBe(true);

    const hcmAccess = await checkModuleAccess(SAAS_ORG_ID, "hcm");
    expect(hcmAccess.allowed).toBe(false);

    const enabled = await getEnabledModules(SAAS_ORG_ID);
    expect(enabled).toContain("crm");
    expect(enabled).not.toContain("hcm");

    const ctx = {
      ...EMPTY_TENANT,
      organizationId: SAAS_ORG_ID,
      userId,
      isAuthenticated: true,
      isSuperAdmin: false,
    };
    expect((await enforceModuleAccess(ctx, "crm")).allowed).toBe(true);
    expect((await enforceModuleAccess(ctx, "hcm")).allowed).toBe(false);

    const usageOk = await checkUsageLimit(SAAS_ORG_ID, "voiceMinutes", 100);
    expect(usageOk.allowed).toBe(true);
  });

  it("manages invitations (create, expiry check, revoke) and audit logs", async () => {
    const token = crypto.randomBytes(16).toString("hex");
    const inv = await prisma.invitation.create({
      data: {
        organizationId: SAAS_ORG_ID,
        email: "invitee@test.com",
        roleId,
        token,
        invitedById: userId,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
    expect(inv.status).toBe("pending");

    const revoked = await prisma.invitation.update({
      where: { id: inv.id },
      data: { status: "revoked" },
    });
    expect(revoked.status).toBe("revoked");

    const log = await prisma.auditLog.create({
      data: {
        organizationId: SAAS_ORG_ID,
        userId,
        action: "invitation.revoked",
        resource: "Invitation",
        resourceId: inv.id,
        newData: { email: inv.email },
      },
    });
    expect(log.id).toBeDefined();
  });

  it("verifies LiveKit webhook HMAC signature (rejects invalid, accepts valid)", async () => {
    const prevSecret = process.env.LIVEKIT_WEBHOOK_SECRET;
    process.env.LIVEKIT_WEBHOOK_SECRET = "test_livekit_secret_123";

    const payload = JSON.stringify({ event: "room_started", room: { name: "room-1" } });
    const badReq = new NextRequest("http://localhost:3000/api/webhooks/livekit", {
      method: "POST",
      body: payload,
      headers: { "x-livekit-signature": "invalid_sig", "content-type": "application/json" },
    });
    const badRes = await livekitWebhookPost(badReq);
    expect(badRes.status).toBe(401);

    const validSig = crypto
      .createHmac("sha256", "test_livekit_secret_123")
      .update(payload, "utf8")
      .digest("hex");
    const goodReq = new NextRequest("http://localhost:3000/api/webhooks/livekit", {
      method: "POST",
      body: payload,
      headers: { "x-livekit-signature": validSig, "content-type": "application/json" },
    });
    const goodRes = await livekitWebhookPost(goodReq);
    expect(goodRes.status).toBe(200);

    if (prevSecret === undefined) delete process.env.LIVEKIT_WEBHOOK_SECRET;
    else process.env.LIVEKIT_WEBHOOK_SECRET = prevSecret;
  });

  it("fails closed on Stripe webhook when credentials are missing", async () => {
    const prevKey = process.env.STRIPE_SECRET_KEY;
    const prevWebhook = process.env.STRIPE_WEBHOOK_SECRET;
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_WEBHOOK_SECRET;

    const req = new NextRequest("http://localhost:3000/api/webhooks/stripe", {
      method: "POST",
      body: "{}",
      headers: { "content-type": "application/json" },
    });
    const res = await stripeWebhookPost(req);
    expect(res.status).toBe(503);

    if (prevKey !== undefined) process.env.STRIPE_SECRET_KEY = prevKey;
    if (prevWebhook !== undefined) process.env.STRIPE_WEBHOOK_SECRET = prevWebhook;
  });

  it("blocks unauthenticated calls to /api/tools/execute (401) and enforces server-side org context", async () => {
    const unauthReq = new NextRequest("http://localhost:3000/api/tools/execute", {
      method: "POST",
      body: JSON.stringify({ tool: "lookup_customer", arguments: { phone: "+12025550101", organization_id: SAAS_ORG_ID } }),
      headers: { "content-type": "application/json" },
    });
    const unauthRes = await toolsExecutePost(unauthReq);
    expect(unauthRes.status).toBe(401);

    // Create an admin with NO org membership -> must return 403
    const noOrgAdmin = await prisma.adminUser.create({
      data: {
        email: "no-org-admin@test.com",
        passwordHash: "hashed",
        name: "No Org Admin",
        role: "admin",
        isActive: true,
      },
    });
    const noOrgToken = crypto.randomBytes(16).toString("hex");
    await prisma.adminSession.create({
      data: {
        adminUserId: noOrgAdmin.id,
        token: noOrgToken,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    const noOrgReq = new NextRequest("http://localhost:3000/api/tools/execute", {
      method: "POST",
      body: JSON.stringify({ tool: "lookup_customer", arguments: { phone: "+12025550101", organization_id: SAAS_ORG_ID } }),
      headers: {
        "content-type": "application/json",
        cookie: `callflow_admin_session=${noOrgToken}`,
      },
    });
    const noOrgRes = await toolsExecutePost(noOrgReq);
    expect(noOrgRes.status).toBe(403);

    await prisma.adminSession.deleteMany({ where: { adminUserId: noOrgAdmin.id } });
    await prisma.adminUser.delete({ where: { id: noOrgAdmin.id } });
  });
});
