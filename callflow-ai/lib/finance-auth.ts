// lib/finance-auth.ts
// Shared authentication, tenant isolation, and module entitlement guard for Finance APIs

import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext, TenantContext } from "@/lib/tenant";
import { enforceModuleAccess } from "@/lib/entitlements";

export async function authorizeFinance(req: NextRequest): Promise<
  | { ok: true; admin: NonNullable<Awaited<ReturnType<typeof getCurrentAdmin>>>; tenant: TenantContext; organizationId: string }
  | { ok: false; response: NextResponse }
> {
  const admin = await getCurrentAdmin(req);
  if (!admin) {
    return {
      ok: false,
      response: NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 }),
    };
  }

  const tenant = await resolveTenantContext(admin.id);
  if (!tenant.organizationId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 }),
    };
  }

  const entitlement = await enforceModuleAccess(tenant, "finance");
  if (!entitlement.allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "FORBIDDEN", message: entitlement.reason || "Finance module is not enabled for this organization" },
        { status: 403 }
      ),
    };
  }

  return { ok: true, admin, tenant, organizationId: tenant.organizationId };
}
