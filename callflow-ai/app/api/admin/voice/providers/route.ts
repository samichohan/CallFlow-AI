// app/api/admin/voice/providers/route.ts
// Voice provider management API

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { VoiceProviderDB } from "@/lib/voice-providers/db";
import { getVoiceProviderRegistry } from "@/lib/voice-providers/registry";
import { DEFAULT_VAPI_CONFIG, DEFAULT_LIVEKIT_CONFIG } from "@/lib/voice-providers";

export async function GET() {
  try {
    await requireAdmin();
    
    const providers = await VoiceProviderDB.getAllProviders(true);
    
    return NextResponse.json({ providers });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Get providers error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    
    const body = await req.json();
    const { type, name, ...config } = body;
    
    if (!type || !name) {
      return NextResponse.json(
        { error: "Type and name are required" },
        { status: 400 }
      );
    }
    
    // Get default config for provider type
    let defaultConfig: any;
    if (type === "vapi") {
      defaultConfig = DEFAULT_VAPI_CONFIG;
    } else if (type === "livekit") {
      defaultConfig = DEFAULT_LIVEKIT_CONFIG;
    } else {
      return NextResponse.json(
        { error: `Unsupported provider type: ${type}` },
        { status: 400 }
      );
    }
    
    // Merge with provided config
    const fullConfig = {
      ...defaultConfig,
      ...config,
      name,
      type,
      status: "configuring" as const,
      isActive: false,
    };
    
    const provider = await VoiceProviderDB.createProvider(fullConfig, admin.id);
    const maskedProvider = {
      ...provider,
      credentials: maskCredentials(fullConfig.credentials || {}),
    };
    
    return NextResponse.json({ provider: maskedProvider });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message === "FORBIDDEN: Super admin required") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("Create provider error:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}

function maskCredentials(credentials: any): any {
  const masked: any = {};
  for (const [key, value] of Object.entries(credentials)) {
    if (value && typeof value === "string") {
      if (value.startsWith("enc:")) {
        masked[key] = "••••••••";
      } else if (value.length > 8) {
        masked[key] = value.slice(0, 4) + "••••" + value.slice(-4);
      } else {
        masked[key] = "••••••••";
      }
    } else {
      masked[key] = value;
    }
  }
  return masked;
}
