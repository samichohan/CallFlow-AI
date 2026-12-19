// app/api/tools/execute/route.ts
// Authenticated, tenant-scoped API endpoint for executing CRM/HCM tools.

import { NextRequest, NextResponse } from "next/server";
import { executeTool } from "@/lib/tools";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin(req);
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }

    const tenantContext = await resolveTenantContext(admin.id);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }

    const body = await req.json();
    const { tool, arguments: args } = body;

    if (!tool) {
      return NextResponse.json({ error: "Missing 'tool' name in request body" }, { status: 400 });
    }

    // Never trust organizationId from client input; always enforce server-derived tenant context.
    const safeArgs = {
      ...(args || {}),
      organizationId: tenantContext.organizationId,
      organization_id: tenantContext.organizationId,
    };

    const result = await executeTool(tool, safeArgs);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to execute tool" },
      { status: 500 }
    );
  }
}

