// app/api/admin/voice/credentials/route.ts
// Secure credential management

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { VoiceProviderDB } from "@/lib/voice-providers/db";
import { prisma } from "@/lib/prisma";

function withDefaultFields(type: string, creds: Record<string, string>) {
  if (type === "vapi") {
    return {
      vapiPrivateKey: creds.vapiPrivateKey || "",
      vapiPublicKey: creds.vapiPublicKey || "",
      vapiAssistantId: creds.vapiAssistantId || "",
      vapiPhoneNumberId: creds.vapiPhoneNumberId || "",
      webhookUrl: creds.webhookUrl || "",
    };
  }
  if (type === "livekit") {
    return {
      livekitUrl: creds.livekitUrl || "",
      livekitApiKey: creds.livekitApiKey || "",
      livekitApiSecret: creds.livekitApiSecret || "",
      livekitAgentName: creds.livekitAgentName || "callflow-agent",
      webhookUrl: creds.webhookUrl || "",
    };
  }
  return creds;
}

export async function PUT(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    
    const body = await req.json();
    const { providerId, credentials } = body;
    
    if (!providerId || !credentials) {
      return NextResponse.json(
        { error: "providerId and credentials are required" },
        { status: 400 }
      );
    }
    
    // VoiceProviderDB.updateProvider handles merging & AES-256-GCM encryption
    await VoiceProviderDB.updateProvider(
      providerId, 
      { credentials }, 
      admin.id
    );

    const raw = await prisma.voiceProvider.findUnique({ where: { id: providerId } });
    const masked = raw ? await VoiceProviderDB.getMaskedCredentials(raw.credentials) : {};
    
    return NextResponse.json({ 
      success: true, 
      credentials: withDefaultFields(raw?.type || "vapi", masked as Record<string, string>)
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message === "FORBIDDEN: Super admin required") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("Update credentials error:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    
    const { searchParams } = new URL(req.url);
    const providerId = searchParams.get("providerId");
    
    if (!providerId) {
      const providers = await VoiceProviderDB.getAllProviders(true);
      return NextResponse.json({
        providers: providers.map((p) => ({
          providerId: p.id,
          providerName: p.name,
          providerType: p.type,
          isActive: p.isActive,
          credentials: withDefaultFields(p.type, (p.credentials || {}) as Record<string, string>),
        })),
      });
    }
    
    const raw = await prisma.voiceProvider.findUnique({ where: { id: providerId } });
    if (!raw) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }

    const masked = await VoiceProviderDB.getMaskedCredentials(raw.credentials);
    
    return NextResponse.json({ 
      credentials: withDefaultFields(raw.type, masked as Record<string, string>)
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Get credentials error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
