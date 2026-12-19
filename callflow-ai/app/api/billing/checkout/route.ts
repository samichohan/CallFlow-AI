// app/api/billing/checkout/route.ts
// Stripe checkout session creation

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { createCheckoutSession } from "@/lib/stripe";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

const checkoutSchema = z.object({
  planId: z.string().min(1, "Plan ID is required"),
  successUrl: z.string().url().optional(),
  cancelUrl: z.string().url().optional(),
  customerEmail: z.string().email().optional(),
});

/**
 * POST /api/billing/checkout
 * Create Stripe checkout session for subscription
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
    const validation = checkoutSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { planId, successUrl, cancelUrl, customerEmail } = validation.data;

    const result = await createCheckoutSession({
      organizationId: tenantContext.organizationId,
      planId,
      successUrl: successUrl || `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/billing/success`,
      cancelUrl: cancelUrl || `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/billing/cancel`,
      customerEmail: customerEmail || admin.email,
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    console.error("Checkout session error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create checkout session" }, { status: 500 });
  }
}
