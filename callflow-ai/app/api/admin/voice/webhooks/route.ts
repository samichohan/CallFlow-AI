// app/api/admin/voice/webhooks/route.ts
// Webhook configuration management

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { VoiceProviderDB } from "@/lib/voice-providers/db";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    
    const providers = await VoiceProviderDB.getAllProviders();
    
    const webhooks = providers.map(p => ({
      providerId: p.id,
      providerName: p.name,
      providerType: p.type,
      webhooks: p.webhooks,
    }));
    
    return NextResponse.json({ webhooks });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Get webhooks error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    
    const body = await req.json();
    const { providerId, webhooks } = body;
    
    if (!providerId || !webhooks) {
      return NextResponse.json(
        { error: "providerId and webhooks are required" },
        { status: 400 }
      );
    }
    
    const provider = await VoiceProviderDB.updateProvider(providerId, { webhooks }, admin.id);
    
    return NextResponse.json({ 
      success: true, 
      webhooks: provider.webhooks 
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message === "FORBIDDEN: Super admin required") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("Update webhooks error:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
