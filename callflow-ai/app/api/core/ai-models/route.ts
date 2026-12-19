// app/api/core/ai-models/route.ts
// AI Model management

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getCurrentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminCanAccessOrganization, adminToTenantContext } from "@/lib/auth-helpers";
import { enforceModuleAccess } from "@/lib/entitlements";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, AppError, ForbiddenError } from "@/lib/errors";
import { encryptObject } from "@/lib/crypto";

export const dynamic = "force-dynamic";

const createAIModelSchema = z.object({
  name: z.string().min(1, "Name is required"),
  provider: z.enum(["openai", "anthropic", "groq", "local"]),
  modelId: z.string().min(1, "Model ID is required"),
  apiKey: z.string().optional(),
  apiBaseUrl: z.string().url().optional().nullable(),
  parameters: z.any().optional(),
  isDefault: z.boolean().default(false),
});

/**
 * GET /api/core/ai-models
 * List AI models for organization
 */
export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }

    const tenantContext = await adminToTenantContext(admin as any);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }
    const entitlement = await enforceModuleAccess(tenantContext, "automation");
    if (!entitlement.allowed) {
      return NextResponse.json({ error: "FORBIDDEN", message: entitlement.reason || "Automation module not enabled" }, { status: 403 });
    }

    const models = await prisma.aIModel.findMany({
      where: { organizationId: tenantContext.organizationId },
      orderBy: { createdAt: "desc" },
    });

    // Mask API keys
    const masked = models.map(m => ({
      ...m,
      apiKey: m.apiKey ? "••••••••" : null,
    }));

    return NextResponse.json({ models: masked });
  } catch (error: any) {
    console.error("Get AI models error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch AI models" }, { status: 500 });
  }
}

/**
 * POST /api/core/ai-models
 * Create a new AI model configuration
 */
export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const tenantContext = await adminToTenantContext(admin as any);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }
    const entitlement = await enforceModuleAccess(tenantContext, "automation");
    if (!entitlement.allowed) {
      return NextResponse.json({ error: "FORBIDDEN", message: entitlement.reason || "Automation module not enabled" }, { status: 403 });
    }

    const body = await req.json();
    const validation = createAIModelSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { name, provider, modelId, apiKey, apiBaseUrl, parameters, isDefault } = validation.data;
  const parametersTyped = parameters as any;

    // If setting as default, unset other defaults
    if (isDefault) {
      await prisma.aIModel.updateMany({
        where: { organizationId: tenantContext.organizationId, isDefault: true },
        data: { isDefault: false },
      });
    }

    const encryptedCredentials = apiKey ? await encryptObject({ apiKey }) : null;

    const model = await prisma.aIModel.create({
      data: {
        name,
        provider,
        modelId,
        apiKey: encryptedCredentials ? JSON.stringify(encryptedCredentials) : null,
        apiBaseUrl,
        parameters: parameters as any,
        isDefault,
        organizationId: tenantContext.organizationId,
      },
    });

    return NextResponse.json({ model }, { status: 201 });
  } catch (error: any) {
    console.error("Create AI model error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create AI model" }, { status: 500 });
  }
}