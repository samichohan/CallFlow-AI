// app/api/admin/voice/fallback/route.ts
// Fallback provider configuration

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { VoiceProviderDB } from "@/lib/voice-providers/db";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    
    const providers = await VoiceProviderDB.getAllProviders();
    
    const fallbackConfig = providers
      .filter(p => p.isActive || p.status === "active")
      .map(p => ({
        providerId: p.id,
        name: p.name,
        type: p.type,
        isActive: p.isActive,
        status: p.status,
        lastTestedAt: p.lastTestedAt,
        testResults: p.testResults,
      }));
    
    return NextResponse.json({ fallbackProviders: fallbackConfig });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Get fallback config error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    
    const body = await req.json();
    const { primaryProviderId, fallbackProviderIds } = body;
    
    if (!primaryProviderId || !fallbackProviderIds || !Array.isArray(fallbackProviderIds)) {
      return NextResponse.json(
        { error: "primaryProviderId and fallbackProviderIds array are required" },
        { status: 400 }
      );
    }
    
    // Store fallback configuration in primary provider's metadata
    // This is a simplified implementation - in production you'd have a dedicated model
    const primaryProvider = await VoiceProviderDB.getProvider(primaryProviderId);
    if (!primaryProvider) {
      return NextResponse.json({ error: "Primary provider not found" }, { status: 404 });
    }
    
    // Validate fallback providers exist and are tested
    const fallbackProviders = await Promise.all(
      fallbackProviderIds.map(id => VoiceProviderDB.getProvider(id))
    );
    
    const validFallbacks = fallbackProviders.filter(p => p && p.testResults?.overall === "pass");
    
    if (validFallbacks.length !== fallbackProviderIds.length) {
      return NextResponse.json(
        { error: "One or more fallback providers are invalid or not tested" },
        { status: 400 }
      );
    }
    
    // Update primary provider with fallback config (stored in assistantConfig for now)
    const updatedConfig = {
      ...primaryProvider.assistantConfig,
      fallbackProviders: validFallbacks.map(p => ({ id: p!.id, name: p!.name, type: p!.type })),
    };
    
    await VoiceProviderDB.updateProvider(primaryProviderId, { assistantConfig: updatedConfig }, admin.id);
    
    return NextResponse.json({ 
      success: true, 
      fallbackProviders: validFallbacks.map(p => ({ id: p!.id, name: p!.name })) 
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message === "FORBIDDEN: Super admin required") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("Set fallback error:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
