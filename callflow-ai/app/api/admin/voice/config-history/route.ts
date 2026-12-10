// app/api/admin/voice/config-history/route.ts
// Configuration version history and rollback

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { VoiceProviderDB } from "@/lib/voice-providers/db";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    
    const { searchParams } = new URL(req.url);
    const providerId = searchParams.get("providerId");
    
    if (!providerId) {
      return NextResponse.json(
        { error: "providerId is required" },
        { status: 400 }
      );
    }
    
    const versions = await VoiceProviderDB.getVersions(providerId);
    
    return NextResponse.json({ versions });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Get config history error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    
    const body = await req.json();
    const { providerId, versionId } = body;
    
    if (!providerId || !versionId) {
      return NextResponse.json(
        { error: "providerId and versionId are required" },
        { status: 400 }
      );
    }
    
    const provider = await VoiceProviderDB.restoreVersion(providerId, versionId, admin.id);
    
    return NextResponse.json({ 
      success: true, 
      provider: {
        ...provider,
        credentials: maskCredentials(provider.credentials),
      }
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message === "FORBIDDEN: Super admin required") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("Restore config error:", error);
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
