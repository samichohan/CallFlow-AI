// app/api/billing/portal/route.ts
// Stripe customer portal session

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { createCustomerPortalSession } from "@/lib/stripe";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

/**
 * POST /api/billing/portal
 * Create Stripe customer portal session
 */
export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const tenantContext = await resolveTenantContext(admin.id);
    if (!tenantContext.organizationId) {
      return NextResponse.json(
        { error: "FORBIDDEN", message: "No organization context" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { returnUrl } = body as { returnUrl?: string };

    const result = await createCustomerPortalSession(
      tenantContext.organizationId,
      returnUrl || `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/billing`
    );

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    console.error("Portal session error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create portal session" }, { status: 500 });
  }
}
