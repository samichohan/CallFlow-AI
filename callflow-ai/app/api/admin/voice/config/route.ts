// app/api/admin/voice/config/route.ts
// Active voice provider overview and initial bootstrap from environment

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { VoiceProviderDB } from "@/lib/voice-providers/db";
import { DEFAULT_VAPI_CONFIG, DEFAULT_LIVEKIT_CONFIG } from "@/lib/voice-providers";
import { maskCredential } from "@/lib/crypto";
import { resolveTenantContext } from "@/lib/tenant";

export async function GET() {
  try {
    await requireAdmin();

    const providers = await VoiceProviderDB.getAllProviders(true);
    const activeProvider = providers.find((p) => p.isActive) || null;

    return NextResponse.json({
      activeProvider,
      providers,
      totalProviders: providers.length,
      encryptionConfigured: Boolean(process.env.VOICE_PROVIDER_ENCRYPTION_KEY),
      envHints: {
        hasVapiPrivateKey: Boolean(process.env.VAPI_PRIVATE_API_KEY),
        hasVapiAssistantId: Boolean(process.env.VAPI_ASSISTANT_ID),
        hasLivekitUrl: Boolean(process.env.LIVEKIT_URL),
        hasLivekitWorkerUrl: Boolean(process.env.LIVEKIT_AGENT_WORKER_URL),
      },
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Get voice config error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const tenantContext = await resolveTenantContext(admin.id);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }

    const existing = await VoiceProviderDB.getAllProviders(true);

    if (existing.length > 0) {
      return NextResponse.json({
        bootstrapped: false,
        message: "Providers already configured",
        providers: existing,
      });
    }

    const created: any[] = [];

    // Bootstrap Vapi from .env if configured
    if (process.env.VAPI_PRIVATE_API_KEY || process.env.VAPI_ASSISTANT_ID) {
      const vapiCreds = {
        vapiPrivateKey: process.env.VAPI_PRIVATE_API_KEY || "",
        vapiPublicKey: process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY || "",
        vapiAssistantId: process.env.VAPI_ASSISTANT_ID || "",
        vapiPhoneNumberId: process.env.VAPI_PHONE_NUMBER_ID || "",
        groqApiKey: process.env.GROQ_API_KEY || "",
        webhookUrl: process.env.VAPI_WEBHOOK_URL || "http://localhost:3000/api/webhooks/vapi",
      };

      const vapi = await VoiceProviderDB.createProvider(
        {
          ...DEFAULT_VAPI_CONFIG,
          status: "active",
          isActive: true,
          credentials: vapiCreds,
          organizationId: tenantContext.organizationId,
        },
        admin.id
      );
      created.push({
        ...vapi,
        credentials: {
          vapiPrivateKey: maskCredential(vapiCreds.vapiPrivateKey),
          vapiPublicKey: maskCredential(vapiCreds.vapiPublicKey),
          vapiAssistantId: maskCredential(vapiCreds.vapiAssistantId),
        },
      });
    }

    // Bootstrap LiveKit template (inactive until credentials & worker are configured)
    const livekitCreds = {
      livekitUrl: process.env.LIVEKIT_URL || "",
      livekitApiKey: process.env.LIVEKIT_API_KEY || "",
      livekitApiSecret: process.env.LIVEKIT_API_SECRET || "",
      livekitAgentName: process.env.LIVEKIT_AGENT_NAME || "callflow-agent",
    };
    const livekit = await VoiceProviderDB.createProvider(
      {
        ...DEFAULT_LIVEKIT_CONFIG,
        status: "inactive",
        isActive: false,
        credentials: livekitCreds,
        organizationId: tenantContext.organizationId,
      },
      admin.id
    );
    created.push(livekit);

    return NextResponse.json({
      bootstrapped: true,
      message: `Initialized ${created.length} voice provider(s)`,
      providers: created,
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Bootstrap voice config error:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
