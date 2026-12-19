// app/api/voice/soniox/token/route.ts
// Mints a short-lived Soniox temporary API key for browser WebSocket STT (stt-rt-v6)

import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { enforceModuleAccess } from "@/lib/entitlements";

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

    const moduleCheck = await enforceModuleAccess(tenantContext, "voice");
    if (!moduleCheck.allowed) {
      return NextResponse.json(
        { error: "MODULE_NOT_ENABLED", message: moduleCheck.reason || "Voice module is not enabled" },
        { status: 403 }
      );
    }

    const sonioxApiKey = process.env.SONIOX_API_KEY;
    if (!sonioxApiKey) {
      return NextResponse.json({
        configured: false,
        message: "SONIOX_API_KEY not configured; falling back to browser Web Speech STT.",
      });
    }

    const res = await fetch("https://api.soniox.com/v1/auth/temporary-api-key", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${sonioxApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        usage_type: "transcribe_websocket",
        expires_in_seconds: 300,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json(
        { configured: false, error: `Soniox token error (${res.status}): ${errText}` },
        { status: 502 }
      );
    }

    const data = await res.json();
    return NextResponse.json({
      configured: true,
      apiKey: data.api_key,
      model: process.env.SONIOX_STT_MODEL || "stt-rt-v6",
    });
  } catch (err: any) {
    return NextResponse.json(
      { configured: false, error: err?.message || "Failed to create Soniox temporary key" },
      { status: 500 }
    );
  }
}
