// app/api/auth/register/route.ts
// Public company & user registration with independent organization, role, module & subscription onboarding

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, generateToken } from "@/lib/crypto";
import { setSessionCookie } from "@/lib/auth";
import { sendEmail } from "@/lib/email";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { z } from "zod";

export const dynamic = "force-dynamic";

const registerSchema = z.object({
  name: z.string().min(2, "Full name is required"),
  email: z.string().email("Valid work email is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  companyName: z.string().min(2, "Company name is required"),
  timezone: z.string().default("UTC"),
  planKey: z.string().default("growth"),
  selectedModules: z.array(z.string()).optional(),
});

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "org";
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`register:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "RATE_LIMITED", message: `Too many registration attempts. Retry in ${rl.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const validation = registerSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          error: "VALIDATION_ERROR",
          message: "Validation failed",
          issues: validation.error.issues,
        },
        { status: 400 }
      );
    }

    const { name, email, password, companyName, timezone, planKey, selectedModules } = validation.data;
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existingUser) {
      return NextResponse.json(
        { error: "EMAIL_EXISTS", message: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const baseSlug = slugify(companyName);
    const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date();
    const trialEnd = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const sessionToken = generateToken(32);
    const verificationToken = generateToken(24);
    const sessionExpiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const ipAddress = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "unknown";
    const userAgent = req.headers.get("user-agent") || "unknown";

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          name: name.trim(),
          timezone,
          isActive: true,
          emailVerified: false,
        },
      });

      const organization = await tx.organization.create({
        data: {
          name: companyName.trim(),
          slug: uniqueSlug,
          timezone,
          status: "trial",
          trialEndsAt: trialEnd,
          ownedOrgs: { connect: { id: user.id } },
        },
      });

      const allPerms = await tx.permission.findMany();
      const ownerRole = await tx.role.create({
        data: {
          name: "owner",
          description: "Organization owner with full access",
          isSystem: true,
          organizationId: organization.id,
        },
      });

      if (allPerms.length > 0) {
        await tx.rolePermission.createMany({
          data: allPerms.map((p) => ({ roleId: ownerRole.id, permissionId: p.id })),
        });
      }

      // Create standard organization roles
      for (const r of [
        { name: "admin", description: "Organization administrator" },
        { name: "manager", description: "Department manager" },
        { name: "agent", description: "CRM/Support agent" },
        { name: "employee", description: "Standard employee" },
      ]) {
        await tx.role.create({
          data: {
            name: r.name,
            description: r.description,
            isSystem: true,
            organizationId: organization.id,
          },
        });
      }

      await tx.organizationMember.create({
        data: {
          organizationId: organization.id,
          userId: user.id,
          roleId: ownerRole.id,
          status: "active",
        },
      });

      // Ensure core modules exist if DB has not been seeded yet
      let allModules = await tx.module.findMany();
      if (allModules.length === 0) {
        const defaultMods = [
          { key: "crm", name: "CRM", description: "Customer Relationship Management", isCore: true, defaultEnabled: true },
          { key: "voice", name: "Voice AI", description: "AI Calling Agents", isCore: false, defaultEnabled: true },
          { key: "knowledge", name: "Knowledge Base", description: "Documents & RAG", isCore: false, defaultEnabled: true },
          { key: "automation", name: "Automation", description: "Workflows & AI Agents", isCore: false, defaultEnabled: false },
          { key: "hcm", name: "HCM", description: "Human Capital Management", isCore: false, defaultEnabled: false },
          { key: "finance", name: "Finance & Accounting", description: "Double-Entry Accounting", isCore: false, defaultEnabled: false },
        ];
        for (const m of defaultMods) {
          await tx.module.upsert({ where: { key: m.key }, update: {}, create: m });
        }
        allModules = await tx.module.findMany();
      }

      // Resolve selected plan or create default plan if unseeded
      let plan = await tx.plan.findUnique({
        where: { key: planKey },
        include: { modules: { include: { module: true } } },
      });
      if (!plan) {
        plan = await tx.plan.findFirst({
          where: { isActive: true },
          include: { modules: { include: { module: true } } },
        });
      }
      if (!plan) {
        const createdPlan = await tx.plan.create({
          data: {
            key: planKey || "growth",
            name: (planKey || "Growth").charAt(0).toUpperCase() + (planKey || "growth").slice(1),
            monthlyPriceCents: 7900,
            yearlyPriceCents: 79000,
            features: ["Multi-tenant workspace", "Modular entitlements", "Role-based access"],
            limits: { employees: 50, agents: 10, voiceMinutes: 2000 },
            isActive: true,
          },
        });
        for (const m of allModules) {
          await tx.planModule.create({ data: { planId: createdPlan.id, moduleId: m.id, included: true } });
        }
        plan = await tx.plan.findUnique({
          where: { id: createdPlan.id },
          include: { modules: { include: { module: true } } },
        });
      }

      const requestedKeys =
        selectedModules && selectedModules.length > 0
          ? new Set(selectedModules.map((m) => m.toLowerCase()))
          : new Set(plan?.modules.map((pm) => pm.module.key) || ["crm", "voice"]);

      let subscription = null;
      if (plan) {
        subscription = await tx.subscription.create({
          data: {
            organizationId: organization.id,
            planId: plan.id,
            status: "trialing",
            currentPeriodStart: now,
            currentPeriodEnd: trialEnd,
            trialStart: now,
            trialEnd,
          },
        });

        const modulesToEnable = allModules.filter(
          (m) => m.isCore || requestedKeys.has(m.key.toLowerCase())
        );

        for (const mod of modulesToEnable) {
          await tx.subscriptionItem.create({
            data: {
              subscriptionId: subscription.id,
              moduleId: mod.id,
              quantity: 1,
            },
          });
        }
      }

      await tx.emailVerificationToken.create({
        data: {
          userId: user.id,
          token: verificationToken,
          expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
        },
      });

      await tx.userSession.create({
        data: {
          userId: user.id,
          token: sessionToken,
          activeOrganizationId: organization.id,
          expiresAt: sessionExpiresAt,
          ipAddress,
          userAgent,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: organization.id,
          userId: user.id,
          action: "company.registered",
          resource: "organization",
          resourceId: organization.id,
          newData: { companyName: organization.name, planKey: plan?.key || null, modules: Array.from(requestedKeys) },
        },
      });

      return { user, organization, subscription };
    });

    setSessionCookie(sessionToken);

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const verifyUrl = `${appUrl}/verify-email?token=${verificationToken}`;
    void sendEmail({
      to: normalizedEmail,
      subject: `Verify your CallFlow AI account (${companyName.trim()})`,
      html: `<p>Welcome to CallFlow AI, ${name.trim()}!</p><p>Verify your email by clicking <a href="${verifyUrl}">Verify Email</a> or entering token: <code>${verificationToken}</code></p>`,
      text: `Welcome to CallFlow AI! Verify your email at: ${verifyUrl}`,
    });

    return NextResponse.json(
      {
        success: true,
        user: {
          id: result.user.id,
          email: result.user.email,
          name: result.user.name,
          emailVerified: result.user.emailVerified,
        },
        organization: {
          id: result.organization.id,
          name: result.organization.name,
          slug: result.organization.slug,
          status: result.organization.status,
        },
        verificationToken: process.env.NODE_ENV !== "production" ? verificationToken : undefined,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Public registration error:", error);
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: error?.message || "Registration failed" },
      { status: 500 }
    );
  }
}
