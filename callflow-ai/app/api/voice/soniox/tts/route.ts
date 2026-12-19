// app/api/voice/soniox/tts/route.ts
// Soniox Text-to-Speech (tts-rt-v2) proxy endpoint

import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { enforceModuleAccess } from "@/lib/entitlements";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin(req);
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }

    const tenantContext = await resolveTenantContext(admin.id);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }

    const moduleCheck = await enforceModuleAccess(tenantContext, "voice");
    if (!moduleCheck.allowed) {
      return NextResponse.json(
        { error: "MODULE_NOT_ENABLED", message: moduleCheck.reason || "Voice module is not enabled" },
        { status: 403 }
      );
    }

    const sonioxApiKey = process.env.SONIOX_API_KEY;
    if (!sonioxApiKey) {
      return NextResponse.json(
        { fallback: true, message: "SONIOX_API_KEY not configured" },
        { status: 503 }
      );
    }

    const body = await req.json();
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    if (!text) {
      return NextResponse.json({ error: "Text is required" }, { status: 400 });
    }

    const ttsRes = await fetch("https://tts-rt.soniox.com/tts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${sonioxApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.SONIOX_TTS_MODEL || "tts-rt-v2",
        text,
        voice: process.env.SONIOX_TTS_VOICE || "Adrian",
        language: "en",
        audio_format: "wav",
      }),
    });

    if (!ttsRes.ok) {
      const errText = await ttsRes.text();
      return NextResponse.json(
        { fallback: true, error: `Soniox TTS error (${ttsRes.status}): ${errText}` },
        { status: 502 }
      );
    }

    const audioBuffer = await ttsRes.arrayBuffer();
    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "no-store",
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { fallback: true, error: err?.message || "Failed to synthesize speech" },
      { status: 500 }
    );
  }
}
