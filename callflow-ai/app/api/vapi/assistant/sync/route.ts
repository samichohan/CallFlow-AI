// app/api/vapi/assistant/sync/route.ts
// Secure backend route to synchronize Vapi Assistant prompt, tools, and webhook URL.

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { ASSISTANT_SYSTEM_PROMPT, CRM_TOOLS } from "@/lib/vapi";
import { VoiceProviderDB } from "@/lib/voice-providers/db";

export async function POST(req: NextRequest) {
  const creds = await VoiceProviderDB.getActiveVapiCredentials();
  const privateKey = creds.privateKey;
  const assistantId = creds.assistantId;

  if (!privateKey || !assistantId) {
    return NextResponse.json(
      { error: "Vapi Private Key or Assistant ID missing in Admin Panel / .env." },
      { status: 400 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const rawUrl = body.serverUrl || creds.webhookUrl || "";
    const isLocalhost = !rawUrl || rawUrl.includes("localhost") || rawUrl.includes("127.0.0.1");
    const isClientTools = body.clientTools ?? isLocalhost;
    const serverUrl = isClientTools ? null : rawUrl;

    const toolsConfigured = CRM_TOOLS.map((tool) => {
      if (serverUrl) {
        return { ...tool, server: { url: serverUrl } };
      }
      return tool;
    });

    const updatePayload: Record<string, any> = {
      firstMessage:
        creds.firstMessage ||
        "Hello! Thank you for calling CallFlow Support. My name is Alex, your AI assistant. How may I help you today?",
      transcriber: {
        provider: "deepgram",
        model: "nova-2",
        language: "en-US",
      },
      model: {
        provider: "groq",
        model: creds.groqModel,
        messages: [
          {
            role: "system",
            content: creds.systemPrompt || ASSISTANT_SYSTEM_PROMPT,
          },
        ],
        tools: toolsConfigured,
      },
    };

    if (serverUrl) {
      updatePayload.serverUrl = serverUrl;
    }

    const res = await fetch(`https://api.vapi.ai/assistant/${assistantId}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${privateKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(updatePayload),
    });

    if (!res.ok) {
      const err = await res.text();
      return NextResponse.json(
        { error: `Vapi sync failed (${res.status}): ${err}` },
        { status: res.status }
      );
    }

    const updated = await res.json();
    return NextResponse.json({
      success: true,
      message: `Assistant '${updated.name}' synced with ${CRM_TOOLS.length} CRM tools & Server URL: ${serverUrl || "Client-Side (Web SDK)"}`,
      serverUrl: updated.serverUrl,
      tools: updated.model?.tools?.map((t: any) => t.function?.name),
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to sync assistant with Vapi." },
      { status: 500 }
    );
  }
}
