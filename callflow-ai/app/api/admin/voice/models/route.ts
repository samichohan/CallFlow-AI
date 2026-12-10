// app/api/admin/voice/models/route.ts
// AI Model configuration for voice providers

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { VoiceProviderDB } from "@/lib/voice-providers/db";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    
    const providers = await VoiceProviderDB.getAllProviders();
    
    const models = providers.map(p => ({
      providerId: p.id,
      providerName: p.name,
      providerType: p.type,
      isActive: p.isActive,
      aiModels: p.aiModels,
    }));
    
    return NextResponse.json({ models });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Get models error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    
    const body = await req.json();
    const { providerId, aiModels } = body;
    
    if (!providerId || !aiModels) {
      return NextResponse.json(
        { error: "providerId and aiModels are required" },
        { status: 400 }
      );
    }
    
    const provider = await VoiceProviderDB.updateProvider(providerId, { aiModels }, admin.id);
    
    return NextResponse.json({ 
      success: true, 
      aiModels: provider.aiModels 
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message === "FORBIDDEN: Super admin required") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("Update models error:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
