// app/api/vapi/config/route.ts
// Returns public Vapi configuration to frontend without exposing private keys.

export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { VoiceProviderDB } from "@/lib/voice-providers/db";

export async function GET() {
  const creds = await VoiceProviderDB.getActiveVapiCredentials();
  const hasPrivateKey = Boolean(creds.privateKey);
  const hasGroqKey = Boolean(process.env.GROQ_API_KEY);
  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);

  return NextResponse.json({
    configured: Boolean(creds.publicKey && creds.assistantId),
    publicKey: creds.publicKey ? `${creds.publicKey.slice(0, 8)}...` : null,
    fullPublicKey: creds.publicKey,
    assistantId: creds.assistantId,
    hasPrivateKey,
    hasGroqKey,
    hasDatabaseUrl,
    webhookUrl: creds.webhookUrl,
    source: creds.source,
  });
}

