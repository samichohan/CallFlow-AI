// app/api/admin/voice/switch/route.ts
// Provider switching with validation

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { VoiceProviderDB } from "@/lib/voice-providers/db";
import { getVoiceProviderRegistry } from "@/lib/voice-providers/registry";

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    
    const body = await req.json();
    const { providerId } = body;
    
    if (!providerId) {
      return NextResponse.json(
        { error: "providerId is required" },
        { status: 400 }
      );
    }
    
    const provider = await VoiceProviderDB.getProvider(providerId, true);
    if (!provider) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }
    
    // Check if already active
    if (provider.isActive) {
      return NextResponse.json({ 
        success: true, 
        message: "Provider is already active" 
      });
    }
    
    // Validate provider first
    const registry = getVoiceProviderRegistry();
    registry.registerProvider(provider);
    
    try {
      const initResult = await registry.initializeProvider(providerId);
      if (!initResult.success) {
        return NextResponse.json(
          { success: false, message: `Initialization failed: ${initResult.message}` },
          { status: 400 }
        );
      }
      
      const testResults = await registry.testProvider(providerId);
      if (testResults.overall === "fail") {
        return NextResponse.json(
          { success: false, message: `Validation failed: ${testResults.connection.message}, ${testResults.credentials.message}` },
          { status: 400 }
        );
      }
      
      // Get current active provider for rollback info
      const currentActive = await VoiceProviderDB.getActiveProvider();
      const previousProviderId = currentActive?.id;
      
      // Switch active provider
      const switchResult = await registry.switchActiveProvider(providerId, admin.id);
      
      if (!switchResult.success) {
        return NextResponse.json(
          { success: false, message: switchResult.message },
          { status: 400 }
        );
      }
      
      // Update database
      await VoiceProviderDB.setActiveProvider(providerId, admin.id);
      
      // Log the switch
      await VoiceProviderDB.logAudit({
        providerId,
        adminUserId: admin.id,
        action: "switch",
        oldValue: previousProviderId,
        newValue: providerId,
        success: true,
      });
      
      return NextResponse.json({
        success: true,
        message: `Successfully switched to ${provider.name}`,
        previousProviderId,
      });
    } finally {
      await registry.shutdownProvider(providerId);
      registry.unregisterProvider(providerId);
    }
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Switch provider error:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
