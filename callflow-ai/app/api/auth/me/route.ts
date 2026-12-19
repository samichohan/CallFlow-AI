// app/api/auth/me/route.ts
// Returns current authenticated user, active organization, role, and Super Admin status

import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin(req);
  if (!admin) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  const tenant = await resolveTenantContext(admin.id);
  return NextResponse.json({
    authenticated: true,
    user: {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: tenant.userRole || admin.role,
    },
    organizationId: tenant.organizationId,
    organizationSlug: tenant.organizationSlug,
    isSuperAdmin: tenant.isSuperAdmin || admin.role === "super_admin",
  });
}
