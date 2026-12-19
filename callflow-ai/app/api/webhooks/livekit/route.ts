// app/api/webhooks/livekit/route.ts
// LiveKit webhook and agent-worker tool router endpoint

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { executeTool } from "@/lib/tools";
import { LiveKitAdapter } from "@/lib/voice-providers/livekit-adapter";
import crypto from "crypto";

function timingSafeEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function verifyLiveKitSignature(rawBody: string, signature: string, timestamp: string, secret: string): boolean {
  // Accept common HMAC formats: hex digest of `${timestamp}.${rawBody}` or rawBody-only.
  const candidates: string[] = [];
  if (timestamp) {
    candidates.push(crypto.createHmac("sha256", secret).update(`${timestamp}.${rawBody}`, "utf8").digest("hex"));
    candidates.push(crypto.createHmac("sha256", secret).update(`${timestamp}.${rawBody}`, "utf8").digest("base64"));
  }
  candidates.push(crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex"));
  candidates.push(crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("base64"));
  const trimmed = signature.trim();
  return candidates.some((c) => timingSafeEqual(c, trimmed));
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-livekit-signature") || "";
    const timestamp = req.headers.get("x-livekit-timestamp") || "";

    // Verify signature when secret is configured (fail closed in production).
    const secret = process.env.LIVEKIT_WEBHOOK_SECRET || process.env.LIVEKIT_API_SECRET || "";
    if (secret) {
      if (!signature || !verifyLiveKitSignature(rawBody, signature, timestamp, secret)) {
        return NextResponse.json({ error: "Invalid LiveKit webhook signature" }, { status: 401 });
      }
    } else if (process.env.NODE_ENV === "production") {
      return NextResponse.json({ error: "LiveKit webhook secret not configured" }, { status: 503 });
    }

    let body: any;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const eventType = body.event || body.type || "unknown";
    const organizationId = typeof body.organizationId === "string" ? body.organizationId : "";

    // Handle tool execution requests from LiveKit agent worker via shared CRM router.
    // This endpoint is privileged: require a shared worker secret and an explicit organizationId.
    if (eventType === "tool_call" && body.tool) {
      const workerSecret = process.env.LIVEKIT_AGENT_WORKER_SECRET || "";
      const providedWorkerSecret = req.headers.get("x-livekit-worker-secret") || "";
      if (!workerSecret) {
        return NextResponse.json({ error: "LiveKit worker secret not configured" }, { status: 503 });
      }
      if (!providedWorkerSecret || !timingSafeEqual(providedWorkerSecret, workerSecret)) {
        return NextResponse.json({ error: "Unauthorized tool call" }, { status: 401 });
      }
      if (!organizationId) {
        return NextResponse.json({ error: "organizationId is required for tool_call" }, { status: 400 });
      }

      const args = { ...(body.arguments || {}), organizationId };
      const result = await executeTool(body.tool, args);
      return NextResponse.json({ success: true, result });
    }

    // Log call events to Call table (organization-scoped)
    if (eventType === "call_ended" && body.callId) {
      if (!organizationId) {
        return NextResponse.json({ error: "organizationId is required for call_ended" }, { status: 400 });
      }
      await prisma.call.upsert({
        where: { organizationId_vapiCallId: { organizationId, vapiCallId: `lk-${body.callId}` } },
        update: {
          status: "ended",
          duration: body.durationSeconds ? Math.round(body.durationSeconds) : undefined,
          transcript: body.transcript || undefined,
          summary: body.summary || undefined,
          endedAt: new Date(),
        },
        create: {
          vapiCallId: `lk-${body.callId}`,
          phoneNumber: body.customerPhone || null,
          callType: body.direction || "inbound",
          status: "ended",
          duration: body.durationSeconds ? Math.round(body.durationSeconds) : 0,
          transcript: body.transcript || null,
          summary: body.summary || null,
          outcome: "resolved",
          startedAt: new Date(),
          endedAt: new Date(),
          organizationId,
        },
      });
    }

    return NextResponse.json({ success: true, event: eventType });
  } catch (err: any) {
    console.error("LiveKit webhook error:", err);
    return NextResponse.json({ error: err.message || "Internal error" }, { status: 500 });
  }
}