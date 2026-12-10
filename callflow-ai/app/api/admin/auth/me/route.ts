// app/api/admin/auth/me/route.ts
// Get current admin user with tenant context

import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        { error: "UNAUTHENTICATED", message: "Not authenticated" },
        { status: 401 }
      );
    }

    // Resolve tenant context from the admin user's memberships
    const tenantContext = await resolveTenantContext(admin.id);

    return NextResponse.json({
      adminUser: admin,
      tenant: tenantContext,
    });
  } catch (error: any) {
    console.error("Get admin error:", error);

    if (isAppError(error)) {
      return NextResponse.json(
        serializeError(error, process.env.NODE_ENV === "production"),
        { status: getStatusCode(error) }
      );
    }

    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Internal server error" },
      { status: 500 }
    );
  }
}