// app/api/admin/voice/providers/[id]/route.ts
// Single provider management

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { VoiceProviderDB } from "@/lib/voice-providers/db";
import { getVoiceProviderRegistry } from "@/lib/voice-providers/registry";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;
    
    const provider = await VoiceProviderDB.getProvider(id, false);
    
    if (!provider) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }
    
    return NextResponse.json({ provider: { ...provider, credentials: maskCredentials(provider.credentials) } });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Get provider error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    
    const body = await req.json();
    
    const provider = await VoiceProviderDB.updateProvider(id, body, admin.id);
    const masked = await VoiceProviderDB.getMaskedCredentials(JSON.stringify(provider.credentials));
    
    return NextResponse.json({ provider: { ...provider, credentials: masked } });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message === "FORBIDDEN: Super admin required") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("Update provider error:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    
    await VoiceProviderDB.deleteProvider(id, admin.id);
    
    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message === "FORBIDDEN: Super admin required") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("Delete provider error:", error);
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
