// app/api/finance/chart-of-accounts/route.ts
// HCM Employee CRUD API

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, createTenantPrisma } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import {
  createChartOfAccountSchema,
  updateChartOfAccountSchema,
  chartOfAccountSearchSchema,
  validateBody,
  validateQuery,
} from "@/lib/validation";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError } from "@/lib/errors";

export const dynamic = "force-dynamic";

/**
 * GET /api/finance/chart-of-accounts
 * List chart of accounts with pagination, search and filters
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

    // Check HCM module entitlement
    const entitlement = await enforcePermission(
      await resolveTenantContext(admin.id),
      "finance:chart_of_accounts:read"
    );
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const tenantContext = await resolveTenantContext(admin.id);
    const tenantPrisma = createTenantPrisma(tenantContext);

    const { searchParams } = new URL(req.url);
    const queryValidation = validateQuery(chartOfAccountSearchSchema, Object.fromEntries(searchParams));

    if (!queryValidation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Invalid query parameters", issues: queryValidation.error?.issues },
        { status: 400 }
      );
    }

    const { page = 1, pageSize = 20, q, type, category, isActive } = queryValidation.data!;

    const where: any = {
      organizationId: tenantContext.organizationId!,
    };

    if (q) {
      where.OR = [
        { accountCode: { contains: q, mode: "insensitive" } },
        { name: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ];
    }

    if (type) where.type = type;
    if (category) where.category = category;
    if (isActive !== undefined) where.isActive = isActive;

    const [accounts, total] = await Promise.all([
      tenantPrisma.raw.chartOfAccount.findMany({
        where,
        orderBy: { accountCode: "asc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          parent: { select: { id: true, name: true, accountCode: true } },
          children: { select: { id: true, name: true, accountCode: true } },
        },
      }),
      tenantPrisma.raw.chartOfAccount.count({ where }),
    ]);

    return NextResponse.json({
      accounts,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error: any) {
    console.error("Get chart of accounts error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}

/**
 * POST /api/finance/chart-of-accounts
 * Create a new chart of account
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
      "finance:chart_of_accounts:create"
    );
    if (!entitlement.allowed) {
      throw new ForbiddenError(entitlement.reason || "Finance module not entitled");
    }

    const tenantContext = await resolveTenantContext(admin.id);
    const tenantPrisma = createTenantPrisma(tenantContext);

    const body = await req.json();
    const validation = validateBody(createChartOfAccountSchema, body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error?.issues },
        { status: 400 }
      );
    }

    const data = validation.data!;

    // Check if accountCode is unique within organization
    const existingCode = await tenantPrisma.raw.chartOfAccount.findFirst({
      where: { organizationId: tenantContext.organizationId!, accountCode: data.accountCode },
    });
    if (existingCode) {
      return NextResponse.json(
        { error: "DUPLICATE_RECORD", message: `Account code "${data.accountCode}" already exists` },
        { status: 409 }
      );
    }

    // Check if name is unique within organization
    const existingName = await tenantPrisma.raw.chartOfAccount.findFirst({
      where: { organizationId: tenantContext.organizationId!, name: data.name },
    });
    if (existingName) {
      return NextResponse.json(
        { error: "DUPLICATE_RECORD", message: `Account name "${data.name}" already exists` },
        { status: 409 }
      );
    }

    // Validate parent belongs to same organization
    if (data.parentId) {
      const parent = await tenantPrisma.raw.chartOfAccount.findFirst({
        where: { id: data.parentId, organizationId: tenantContext.organizationId! },
      });
      if (!parent) {
        return NextResponse.json(
          { error: "VALIDATION_ERROR", message: "Parent account not found in this organization" },
          { status: 400 }
        );
      }
    }

    const account = await tenantPrisma.raw.chartOfAccount.create({
      data: {
        ...data,
        organizationId: tenantContext.organizationId!,
      },
      include: {
        parent: { select: { id: true, name: true, accountCode: true } },
      },
    });

    return NextResponse.json({ account }, { status: 201 });
  } catch (error: any) {
    console.error("Create chart of account error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}