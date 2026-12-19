// app/api/core/auth/register/route.ts
// Company registration endpoint - creates organization, owner user, membership, and subscription

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, generateToken } from "@/lib/crypto";
import { setSessionCookie } from "@/lib/auth";
import { sendWelcomeEmail } from "@/lib/email";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

const registerSchema = z.object({
  // Company info
  companyName: z.string().min(1, "Company name is required").max(100),
  companySlug: z.string().min(2, "Slug must be at least 2 characters").max(50)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must contain only lowercase letters, numbers, and hyphens"),
  
  // Owner info
  ownerName: z.string().min(1, "Owner name is required").max(100),
  ownerEmail: z.string().email("Valid email is required"),
  ownerPassword: z.string().min(8, "Password must be at least 8 characters"),
  
  // Optional settings
  timezone: z.string().optional().default("UTC"),
  locale: z.string().optional().default("en-US"),
  planKey: z.enum(["starter", "professional", "enterprise"]).optional().default("starter"),
});

/**
 * POST /api/core/auth/register
 * Register a new company with owner account
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validation = registerSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { 
      companyName, companySlug, 
      ownerName, ownerEmail, ownerPassword,
      timezone, locale, planKey 
    } = validation.data;

    // Check if slug is available
    const existingOrg = await prisma.organization.findUnique({ where: { slug: companySlug } });
    if (existingOrg) {
      return NextResponse.json(
        { error: "SLUG_ALREADY_EXISTS", message: `Organization with slug "${companySlug}" already exists` },
        { status: 409 }
      );
    }

    // Check if email is already registered
    const existingUser = await prisma.user.findUnique({ where: { email: ownerEmail.toLowerCase() } });
    if (existingUser) {
      return NextResponse.json(
        { error: "EMAIL_ALREADY_EXISTS", message: "An account with this email already exists" },
        { status: 409 }
      );
    }

    // Get plan
    const plan = await prisma.plan.findUnique({
      where: { key: planKey },
      include: { modules: { include: { module: true } } },
    });
    if (!plan) {
      return NextResponse.json(
        { error: "PLAN_NOT_FOUND", message: "Selected plan not found" },
        { status: 404 }
      );
    }

    // Get owner role
    const ownerRole = await prisma.role.findFirst({ 
      where: { name: "owner" }
    });
    if (!ownerRole) {
      return NextResponse.json(
        { error: "ROLE_NOT_FOUND", message: "Owner role not configured" },
        { status: 500 }
      );
    }

    // Hash password
    const passwordHash = await hashPassword(ownerPassword);

    // Create everything in a transaction
    const result = await prisma.$transaction(async (tx) => {
      // Guard inside tx to avoid race on AdminUser email uniqueness
      const existingAdmin = await tx.adminUser.findUnique({ where: { email: ownerEmail.toLowerCase() } });
      if (existingAdmin) {
        return { conflict: "ADMIN_EMAIL_EXISTS" as const };
      }
      // 1. Create Organization
      const organization = await tx.organization.create({
        data: {
          name: companyName,
          slug: companySlug,
          timezone,
          locale,
          status: "trial",
          trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14-day trial
        },
      });

      // 2. Create Owner User
      const user = await tx.user.create({
        data: {
          email: ownerEmail.toLowerCase(),
          passwordHash,
          name: ownerName,
          isActive: true,
          emailVerified: true, // Auto-verify for registration
        },
      });

      // 3. Create Organization Membership (Owner)
      await tx.organizationMember.create({
        data: {
          organizationId: organization.id,
          userId: user.id,
          roleId: ownerRole.id,
          status: "active",
          joinedAt: new Date(),
        },
      });

      // 4. Create Subscription (Trial)
      const subscription = await tx.subscription.create({
        data: {
          organizationId: organization.id,
          planId: plan.id,
          status: "trialing",
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          trialStart: new Date(),
          trialEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          items: {
            create: plan.modules.map((pm) => ({
              moduleId: pm.moduleId,
              quantity: 1,
            })),
          },
        },
      });

      // 5. Create AdminUser for dashboard login (existing auth system uses AdminUser)
      const adminUser = await tx.adminUser.create({
        data: {
          email: ownerEmail.toLowerCase(),
          passwordHash,
          name: ownerName,
          role: "admin",
          isActive: true,
        },
      });

      // 6. Create session so user is logged in immediately
      const sessionToken = generateToken(32);
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      await tx.adminSession.create({
        data: {
          adminUserId: adminUser.id,
          token: sessionToken,
          expiresAt,
          ipAddress: undefined,
          userAgent: undefined,
        },
      });

      return { conflict: null as null, organization, user, subscription, adminUser, sessionToken };
    });

    if ("conflict" in result && result.conflict === "ADMIN_EMAIL_EXISTS") {
      return NextResponse.json(
        { error: "EMAIL_ALREADY_EXISTS", message: "An account with this email already exists" },
        { status: 409 }
      );
    }

    setSessionCookie(result.sessionToken);

    // Send welcome email (non-fatal)
    try {
      await sendWelcomeEmail({
        to: result.user.email,
        ownerName: result.user.name,
        organizationName: result.organization.name,
        organizationSlug: result.organization.slug,
      });
    } catch (emailError) {
      console.error("Welcome email send failed:", emailError);
    }

    return NextResponse.json(
      {
        success: true,
        message: "Company registered successfully",
        organization: { id: result.organization.id, name: result.organization.name, slug: result.organization.slug },
        user: { id: result.user.id, email: result.user.email, name: result.user.name },
        subscription: {
          id: result.subscription.id,
          status: result.subscription.status,
          trialEndsAt: result.subscription.trialEnd,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Registration error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    if (error.code === "P2002") {
      const field = error.meta?.target?.[0] || "field";
      return NextResponse.json(
        { error: "DUPLICATE_RECORD", message: `${field} already exists` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}