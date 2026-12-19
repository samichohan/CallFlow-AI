// app/api/finance/income-categories/route.ts
// Income Category CRUD API

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import {
  createIncomeCategorySchema,
  updateIncomeCategorySchema,
  incomeCategorySearchSchema,
  validateBody,
  validateQuery,
} from "@/lib/validation";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError } from "@/lib/errors";

export const dynamic = "force-dynamic";

/**
 * GET /api/finance/income-categories
 * List income categories with pagination, search and filters
 */
export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json(
        { error: "UNAUTHENTICATED", message: "Not authenticated" },
        { status: 401 }
      );
    }

    const entitlement = await enforcePermission(
      await resolveTenantContext(admin.id),
      "finance:income_categories:read"
    );
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const tenantContext = await resolveTenantContext(admin.id);
    const tenantPrisma = createTenantPrisma(tenantContext);

    const { searchParams } = new URL(req.url);
    const queryValidation = validateQuery(incomeCategorySearchSchema, Object.fromEntries(searchParams));

    if (!queryValidation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Invalid query parameters", issues: queryValidation.error?.issues },
        { status: 400 }
      );
    }

    const { page = 1, pageSize = 20, q, isActive } = queryValidation.data!;

    const where: any = {
      organizationId: tenantContext.organizationId!,
    };

    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ];
    }

    if (isActive !== undefined) where.isActive = isActive;

    const [categories, total] = await Promise.all([
      tenantPrisma.raw.incomeCategory.findMany({
        where,
        orderBy: { name: "asc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { account: { select: { id: true, name: true, accountCode: true } } },
      }),
      tenantPrisma.raw.incomeCategory.count({ where }),
    ]);

    return NextResponse.json({
      categories,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error: any) {
    console.error("Get income categories error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * POST /api/finance/income-categories
 * Create a new income category
 */
export async function POST(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json(
        { error: "UNAUTHENTICATED", message: "Not authenticated" },
        { status: 401 }
      );
    }

    const entitlement = await enforcePermission(
      await resolveTenantContext(admin.id),
      "finance:income_categories:create"
    );
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const tenantContext = await resolveTenantContext(admin.id);
    const tenantPrisma = createTenantPrisma(tenantContext);

    const body = await req.body ? await req.json() : {};
    const validation = validateBody(createIncomeCategorySchema, body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error?.issues },
        { status: 400 }
      );
    }

    const data = validation.data!;

    // Check if name is unique within organization
    const existing = await tenantPrisma.raw.incomeCategory.findFirst({
      where: { organizationId: tenantContext.organizationId!, name: data.name },
    });
    if (existing) {
      return NextResponse.json(
        { error: "DUPLICATE_RECORD", message: `Income category "${data.name}" already exists` },
        { status: 409 }
      );
    }

    // Validate account belongs to same organization
    if (data.accountId) {
      const account = await tenantPrisma.raw.chartOfAccount.findFirst({
        where: { id: data.accountId, organizationId: tenantContext.organizationId! },
      });
      if (!account) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "Account not found in this organization" },
          { status: 400 }
        );
      }
    }

    const category = await tenantPrisma.raw.incomeCategory.create({
      data: {
        ...data,
        organizationId: tenantContext.organizationId!,
      },
      include: { account: { select: { id: true, name: true, accountCode: true } } },
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (error: any) {
    console.error("Create income category error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}