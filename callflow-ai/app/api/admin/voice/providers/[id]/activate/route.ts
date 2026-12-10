// app/api/admin/voice/providers/[id]/activate/route.ts
// Activate provider with validation

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { VoiceProviderDB } from "@/lib/voice-providers/db";
import { getVoiceProviderRegistry } from "@/lib/voice-providers/registry";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    
    const provider = await VoiceProviderDB.getProvider(id);
    if (!provider) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }
    
    // Validate provider first
    const registry = getVoiceProviderRegistry();
    registry.registerProvider(provider);
    
    try {
      const initResult = await registry.initializeProvider(id);
      if (!initResult.success) {
        return NextResponse.json(
          { success: false, message: `Initialization failed: ${initResult.message}` },
          { status: 400 }
        );
      }
      
      const testResults = await registry.testProvider(id);
      if (testResults.overall === "fail") {
        return NextResponse.json(
          { success: false, message: `Validation failed: ${testResults.connection.message}, ${testResults.credentials.message}` },
          { status: 400 }
        );
      }
      
      // Get current active provider for rollback
      const currentActive = await VoiceProviderDB.getActiveProvider();
      const previousProviderId = currentActive?.id;
      
      // Switch active provider
      const switchResult = await registry.switchActiveProvider(id, admin.id);
      
      if (!switchResult.success) {
        return NextResponse.json(
          { success: false, message: switchResult.message },
          { status: 400 }
        );
      }
      
      // Update database
      await VoiceProviderDB.setActiveProvider(id, admin.id);
      
      // Log the switch
      await VoiceProviderDB.logAudit({
        providerId: id,
        adminUserId: admin.id,
        action: "switch",
        oldValue: previousProviderId,
        newValue: id,
        success: true,
      });
      
      return NextResponse.json({
        success: true,
        message: `Successfully activated ${provider.name}`,
        previousProviderId,
      });
    } finally {
      await registry.shutdownProvider(id);
      registry.unregisterProvider(id);
    }
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Activate provider error:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
