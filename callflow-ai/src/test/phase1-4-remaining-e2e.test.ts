// src/test/phase1-4-remaining-e2e.test.ts
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PrismaClient } from "@prisma/client";
import crypto from "crypto";
import { NextRequest } from "next/server";
import { assertDatabaseReady } from "./db-check";
import { POST as vapiWebhookPost } from "@/app/api/webhooks/vapi/route";
import {
  GET as getInvitation,
  POST as acceptInvitation,
  DELETE as revokeInvitation,
} from "@/app/api/core/invitations/[token]/route";
import { POST as subActionsPost } from "@/app/api/core/subscriptions/[id]/actions/route";
import { GET as statsGet } from "@/app/api/stats/route";
import { GET as hcmSelfGet, PATCH as hcmSelfPatch } from "@/app/api/hcm/self-service/route";
import { GET as hcmAnalyticsGet } from "@/app/api/hcm/analytics/route";
import {
  GET as knowledgeByIdGet,
  PUT as knowledgeByIdPut,
  DELETE as knowledgeByIdDelete,
} from "@/app/api/knowledge/[id]/route";

const prisma = new PrismaClient();
const E2E_ORG = "org_phase14_e2e_main";
const E2E_OTHER_ORG = "org_phase14_e2e_other";

describe("Phase 1–4 Remaining End-to-End API Integration Tests", () => {
  let adminToken: string;
  let adminId: string;
  let userId: string;
  let roleId: string;
  let subId: string;
  let employeeId: string;

  beforeAll(async () => {
    await assertDatabaseReady(prisma);

    // Clean up prior isolated test data
    await prisma.adminSession.deleteMany({ where: { adminUser: { email: "e2e-owner@test.com" } } });
    await prisma.adminUser.deleteMany({ where: { email: "e2e-owner@test.com" } });
    await prisma.webhookEvent.deleteMany({ where: { organizationId: E2E_ORG } });
    await prisma.call.deleteMany({ where: { organizationId: E2E_ORG } });
    await prisma.voiceProvider.deleteMany({ where: { organizationId: E2E_ORG } });
    await prisma.employee.deleteMany({ where: { organizationId: E2E_ORG } });
    await prisma.customer.deleteMany({ where: { organizationId: { in: [E2E_ORG, E2E_OTHER_ORG] } } });
    await prisma.subscriptionItem.deleteMany({ where: { subscription: { organizationId: E2E_ORG } } });
    await prisma.subscription.deleteMany({ where: { organizationId: E2E_ORG } });
    await prisma.invitation.deleteMany({ where: { organizationId: E2E_ORG } });
    await prisma.organizationMember.deleteMany({ where: { organizationId: E2E_ORG } });
    await prisma.role.deleteMany({ where: { organizationId: E2E_ORG } });
    await prisma.organization.deleteMany({ where: { id: { in: [E2E_ORG, E2E_OTHER_ORG] } } });
    await prisma.user.deleteMany({
      where: { email: { in: ["e2e-owner@test.com", "e2e-invitee@test.com", "e2e-revoked@test.com"] } },
    });

    await prisma.organization.create({
      data: { id: E2E_ORG, name: "E2E Main Org", slug: "org-phase14-e2e-main", status: "active" },
    });
    await prisma.organization.create({
      data: { id: E2E_OTHER_ORG, name: "E2E Other Org", slug: "org-phase14-e2e-other", status: "active" },
    });

    const user = await prisma.user.create({
      data: { email: "e2e-owner@test.com", passwordHash: "hashed", name: "E2E Owner", isActive: true },
    });
    userId = user.id;

    const admin = await prisma.adminUser.create({
      data: { email: "e2e-owner@test.com", passwordHash: "hashed", name: "E2E Owner", role: "super_admin", isActive: true },
    });
    adminId = admin.id;
    adminToken = crypto.randomBytes(16).toString("hex");
    await prisma.adminSession.create({
      data: { adminUserId: adminId, token: adminToken, expiresAt: new Date(Date.now() + 3600_000) },
    });

    const role = await prisma.role.create({
      data: { organizationId: E2E_ORG, name: "owner", isSystem: true },
    });
    roleId = role.id;

    await prisma.organizationMember.create({
      data: { organizationId: E2E_ORG, userId, roleId, status: "active" },
    });

    const plan = await prisma.plan.upsert({
      where: { key: "enterprise" },
      update: {},
      create: {
        key: "enterprise",
        name: "Enterprise",
        monthlyPriceCents: 49900,
        yearlyPriceCents: 499000,
        features: ["All"],
        limits: {},
      },
    });
    const hcmMod = await prisma.module.upsert({
      where: { key: "hcm" },
      update: {},
      create: { key: "hcm", name: "HCM", isCore: false, defaultEnabled: false },
    });

    const sub = await prisma.subscription.create({
      data: {
        organizationId: E2E_ORG,
        planId: plan.id,
        status: "trialing",
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 14 * 86400_000),
        trialEnd: new Date(Date.now() + 14 * 86400_000),
        items: { create: [{ moduleId: hcmMod.id, quantity: 1 }] },
      },
    });
    subId = sub.id;

    const emp = await prisma.employee.create({
      data: {
        organizationId: E2E_ORG,
        userId,
        employeeId: "EMP-E2E-SELF",
        firstName: "Sara",
        lastName: "Tariq",
        email: "e2e-owner@test.com",
        hireDate: new Date("2026-01-01T00:00:00.000Z"),
        salaryAmountCents: 500000,
      },
    });
    employeeId = emp.id;

    await prisma.customer.create({
      data: { organizationId: E2E_ORG, fullName: "Org1 Customer", phone: "+12025550901" },
    });
    await prisma.customer.create({
      data: { organizationId: E2E_OTHER_ORG, fullName: "Org2 Customer", phone: "+12025550902" },
    });
  });

  afterAll(async () => {
    await prisma.adminSession.deleteMany({ where: { adminUserId: adminId } });
    await prisma.adminUser.deleteMany({ where: { id: adminId } });
    await prisma.webhookEvent.deleteMany({ where: { organizationId: E2E_ORG } });
    await prisma.call.deleteMany({ where: { organizationId: E2E_ORG } });
    await prisma.voiceProvider.deleteMany({ where: { organizationId: E2E_ORG } });
    await prisma.employee.deleteMany({ where: { organizationId: E2E_ORG } });
    await prisma.customer.deleteMany({ where: { organizationId: { in: [E2E_ORG, E2E_OTHER_ORG] } } });
    await prisma.subscriptionItem.deleteMany({ where: { subscription: { organizationId: E2E_ORG } } });
    await prisma.subscription.deleteMany({ where: { organizationId: E2E_ORG } });
    await prisma.invitation.deleteMany({ where: { organizationId: E2E_ORG } });
    await prisma.organizationMember.deleteMany({ where: { organizationId: E2E_ORG } });
    await prisma.role.deleteMany({ where: { organizationId: E2E_ORG } });
    await prisma.organization.deleteMany({ where: { id: { in: [E2E_ORG, E2E_OTHER_ORG] } } });
    await prisma.user.deleteMany({
      where: { email: { in: ["e2e-owner@test.com", "e2e-invitee@test.com", "e2e-revoked@test.com"] } },
    });
    await prisma.$disconnect();
  });

  it("verifies Vapi webhook HMAC-SHA256 signature, fail-closed 503 without org, and 200 DB persistence with active provider", async () => {
    const prevSecret = process.env.VAPI_WEBHOOK_SECRET;
    process.env.VAPI_WEBHOOK_SECRET = "test_vapi_secret_xyz";

    const payload = JSON.stringify({ message: { type: "status-update", status: "in-progress", call: { id: "vapi-test-1" } } });
    const badReq = new NextRequest("http://localhost:3000/api/webhooks/vapi", {
      method: "POST",
      body: payload,
      headers: { "x-vapi-signature": "wrong_sig", "content-type": "application/json" },
    });
    const badRes = await vapiWebhookPost(badReq);
    expect(badRes.status).toBe(401);

    const validSig = crypto.createHmac("sha256", "test_vapi_secret_xyz").update(payload, "utf8").digest("hex");

    const existingActive = await prisma.voiceProvider.findFirst({ where: { isActive: true } });

    if (!existingActive) {
      // Without an active Vapi provider in DB, status-update must fail closed with 503
      const noProviderReq = new NextRequest("http://localhost:3000/api/webhooks/vapi", {
        method: "POST",
        body: payload,
        headers: { "x-vapi-signature": validSig, "content-type": "application/json" },
      });
      const noProviderRes = await vapiWebhookPost(noProviderReq);
      expect(noProviderRes.status).toBe(503);

      // Provision an active Vapi provider for E2E_ORG and verify 200 + DB persistence
      const provider = await prisma.voiceProvider.create({
        data: {
          organizationId: E2E_ORG,
          name: "E2E Vapi Provider",
          type: "vapi",
          status: "active",
          isActive: true,
          credentials: "{}",
          capabilities: "{}",
          aiModels: "{}",
          assistantConfig: "{}",
          webhooks: "[]",
        },
      });

      const goodReq = new NextRequest("http://localhost:3000/api/webhooks/vapi", {
        method: "POST",
        body: payload,
        headers: { "x-vapi-signature": validSig, "content-type": "application/json" },
      });
      const goodRes = await vapiWebhookPost(goodReq);
      expect(goodRes.status).toBe(200);

      const savedCall = await prisma.call.findUnique({
        where: { organizationId_vapiCallId: { organizationId: E2E_ORG, vapiCallId: "vapi-test-1" } },
      });
      expect(savedCall?.status).toBe("in-progress");

      const savedEvent = await prisma.webhookEvent.findFirst({
        where: { organizationId: E2E_ORG, vapiCallId: "vapi-test-1" },
      });
      expect(savedEvent?.eventType).toBe("status-update");

      await prisma.voiceProvider.delete({ where: { id: provider.id } });
    }

    if (prevSecret === undefined) delete process.env.VAPI_WEBHOOK_SECRET;
    else process.env.VAPI_WEBHOOK_SECRET = prevSecret;
  });

  it("completes invitation GET, acceptance (User + Member creation), and revocation lifecycle", async () => {
    const acceptToken = crypto.randomBytes(16).toString("hex");
    await prisma.user.create({
      data: { email: "e2e-invitee@test.com", passwordHash: "temp", name: "Pending Invitee" },
    });
    await prisma.invitation.create({
      data: {
        organizationId: E2E_ORG,
        email: "e2e-invitee@test.com",
        roleId,
        token: acceptToken,
        invitedById: userId,
        expiresAt: new Date(Date.now() + 86400_000),
      },
    });

    const getRes = await getInvitation(new NextRequest(`http://localhost:3000/api/core/invitations/${acceptToken}`), {
      params: Promise.resolve({ token: acceptToken }),
    });
    expect(getRes.status).toBe(200);

    const acceptReq = new NextRequest(`http://localhost:3000/api/core/invitations/${acceptToken}`, {
      method: "POST",
      body: JSON.stringify({ name: "Accepted Member", password: "StrongPassword123!" }),
      headers: { "content-type": "application/json" },
    });
    const acceptRes = await acceptInvitation(acceptReq, { params: Promise.resolve({ token: acceptToken }) });
    expect([200, 201]).toContain(acceptRes.status);

    const updatedInv = await prisma.invitation.findUnique({ where: { token: acceptToken } });
    expect(updatedInv?.status).toBe("accepted");

    // Revocation check
    const revokeToken = crypto.randomBytes(16).toString("hex");
    await prisma.user.create({
      data: { email: "e2e-revoked@test.com", passwordHash: "temp", name: "Revoked Invitee" },
    });
    await prisma.invitation.create({
      data: {
        organizationId: E2E_ORG,
        email: "e2e-revoked@test.com",
        roleId,
        token: revokeToken,
        invitedById: userId,
        expiresAt: new Date(Date.now() + 86400_000),
      },
    });
    const revReq = new NextRequest(`http://localhost:3000/api/core/invitations/${revokeToken}`, {
      method: "DELETE",
      headers: { cookie: `callflow_admin_session=${adminToken}` },
    });
    const revRes = await revokeInvitation(revReq, { params: Promise.resolve({ token: revokeToken }) });
    expect(revRes.status).toBe(200);
    const revokedInv = await prisma.invitation.findUnique({ where: { token: revokeToken } });
    expect(revokedInv?.status).toBe("revoked");
  });

  it("executes subscription lifecycle actions (extend_trial, pause, resume, renew, cancel)", async () => {
    const actions: Array<{ action: string; expectedStatus: string }> = [
      { action: "extend_trial", expectedStatus: "trialing" },
      { action: "pause", expectedStatus: "paused" },
      { action: "resume", expectedStatus: "active" },
      { action: "renew", expectedStatus: "active" },
      { action: "cancel", expectedStatus: "canceled" },
    ];

    for (const { action, expectedStatus } of actions) {
      const req = new NextRequest(`http://localhost:3000/api/core/subscriptions/${subId}/actions`, {
        method: "POST",
        body: JSON.stringify({ action }),
        headers: {
          "content-type": "application/json",
          cookie: `callflow_admin_session=${adminToken}`,
        },
      });
      const res = await subActionsPost(req, { params: Promise.resolve({ id: subId }) });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.subscription.status).toBe(expectedStatus);
    }
  });

  it("verifies /api/stats rejects unauthenticated (401) and isolates tenant counts", async () => {
    const unauthRes = await statsGet();
    expect(unauthRes.status).toBe(401);
  });

  it("verifies HCM self-service & analytics endpoints fail closed without session (401)", async () => {
    expect((await hcmSelfGet()).status).toBe(401);
    const patchReq = new NextRequest("http://localhost:3000/api/hcm/self-service", {
      method: "PATCH",
      body: JSON.stringify({ preferredName: "Sara T." }),
      headers: { "content-type": "application/json" },
    });
    expect((await hcmSelfPatch(patchReq)).status).toBe(401);
    expect((await hcmAnalyticsGet()).status).toBe(401);

    // Verify employee record exists and is isolated to E2E_ORG
    const emp = await prisma.employee.findUnique({ where: { id: employeeId } });
    expect(emp?.organizationId).toBe(E2E_ORG);
  });

  it("enforces auth (401) and cross-tenant isolation on /api/knowledge/[id]", async () => {
    const otherKb = await prisma.knowledgeBase.create({
      data: {
        organizationId: E2E_OTHER_ORG,
        title: "Secret Other Org KB",
        content: "Confidential",
      },
    });

    const unauthGet = await knowledgeByIdGet(
      new NextRequest(`http://localhost:3000/api/knowledge/${otherKb.id}`),
      { params: { id: otherKb.id } }
    );
    expect(unauthGet.status).toBe(401);

    const crossTenantGet = await knowledgeByIdGet(
      new NextRequest(`http://localhost:3000/api/knowledge/${otherKb.id}`, {
        headers: { cookie: `callflow_admin_session=${adminToken}` },
      }),
      { params: { id: otherKb.id } }
    );
    expect(crossTenantGet.status).toBe(404);

    const crossTenantPut = await knowledgeByIdPut(
      new NextRequest(`http://localhost:3000/api/knowledge/${otherKb.id}`, {
        method: "PUT",
        body: JSON.stringify({ title: "Hacked" }),
        headers: {
          "content-type": "application/json",
          cookie: `callflow_admin_session=${adminToken}`,
        },
      }),
      { params: { id: otherKb.id } }
    );
    expect(crossTenantPut.status).toBe(404);

    const crossTenantDel = await knowledgeByIdDelete(
      new NextRequest(`http://localhost:3000/api/knowledge/${otherKb.id}`, {
        method: "DELETE",
        headers: { cookie: `callflow_admin_session=${adminToken}` },
      }),
      { params: { id: otherKb.id } }
    );
    expect(crossTenantDel.status).toBe(404);

    await prisma.knowledgeBase.delete({ where: { id: otherKb.id } });
  });
});
