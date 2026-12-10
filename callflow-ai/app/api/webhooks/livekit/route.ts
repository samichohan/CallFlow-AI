// app/api/webhooks/livekit/route.ts
// LiveKit webhook and agent-worker tool router endpoint

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { executeTool } from "@/lib/tools";
import { LiveKitAdapter } from "@/lib/voice-providers/livekit-adapter";

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-livekit-signature") || "";
    const timestamp = req.headers.get("x-livekit-timestamp") || "";

    // Verify signature if LiveKit secret and signature header are provided
    if (signature && process.env.LIVEKIT_API_SECRET) {
      const adapter = new LiveKitAdapter();
      const valid = adapter.verifyWebhookSignature(rawBody, signature, timestamp);
      if (!valid) {
        return NextResponse.json({ error: "Invalid LiveKit webhook signature" }, { status: 401 });
      }
    }

    let body: any;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const eventType = body.event || body.type || "unknown";

    // Handle tool execution requests from LiveKit agent worker via shared CRM router
    if (eventType === "tool_call" && body.tool) {
      const result = await executeTool(body.tool, body.arguments || {});
      return NextResponse.json({ success: true, result });
    }

    // Log call events to Call table
    if (eventType === "call_ended" && body.callId) {
      await prisma.call.upsert({
        where: { organizationId_vapiCallId: { organizationId: "", vapiCallId: `lk-${body.callId}` } },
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
          organizationId: "",
        },
      });
    }

    return NextResponse.json({ success: true, event: eventType });
  } catch (err: any) {
    console.error("LiveKit webhook error:", err);
    return NextResponse.json({ error: err.message || "Internal error" }, { status: 500 });
  }
}