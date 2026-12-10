// app/api/admin/voice/assistant/route.ts
// Assistant configuration management

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { VoiceProviderDB } from "@/lib/voice-providers/db";
import { getVoiceProviderRegistry } from "@/lib/voice-providers/registry";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    
    const providers = await VoiceProviderDB.getAllProviders();
    
    const assistants = providers.map(p => ({
      providerId: p.id,
      providerName: p.name,
      providerType: p.type,
      isActive: p.isActive,
      assistantConfig: p.assistantConfig,
    }));
    
    return NextResponse.json({ assistants });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Get assistants error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    
    const body = await req.json();
    const { providerId, assistantConfig, syncToProvider } = body;
    
    if (!providerId || !assistantConfig) {
      return NextResponse.json(
        { error: "providerId and assistantConfig are required" },
        { status: 400 }
      );
    }
    
    const provider = await VoiceProviderDB.updateProvider(providerId, { assistantConfig }, admin.id);
    const decryptedProvider = await VoiceProviderDB.getProvider(providerId, true);
    
    // Optionally sync to provider (Vapi)
    if (syncToProvider && decryptedProvider && decryptedProvider.type === "vapi") {
      const registry = getVoiceProviderRegistry();
      registry.registerProvider(decryptedProvider);
      
      try {
        await registry.initializeProvider(providerId);
        const vapiAdapter = registry.getRuntime(providerId);
        if (vapiAdapter) {
          const syncResult = await vapiAdapter.syncAssistant(decryptedProvider);
          return NextResponse.json({ 
            success: true, 
            assistantConfig: provider.assistantConfig,
            syncResult,
          });
        }
      } finally {
        await registry.shutdownProvider(providerId);
        registry.unregisterProvider(providerId);
      }
    }
    
    return NextResponse.json({ 
      success: true, 
      assistantConfig: provider.assistantConfig 
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message === "FORBIDDEN: Super admin required") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("Update assistant error:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
