// app/api/webhooks/vapi/route.ts
// Secure Vapi Webhook Server for tool calls, transcripts, and end-of-call reports.
// Uses dynamic provider registry for credential management.

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { executeTool } from "@/lib/tools";
import { getVoiceProviderRegistry } from "@/lib/voice-providers/registry";
import { VapiAdapter } from "@/lib/voice-providers/vapi-adapter";
import { VoiceProviderDB } from "@/lib/voice-providers/db";
import crypto from "crypto";

function timingSafeEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function verifyVapiSignature(rawBody: string, signature: string, secret: string): boolean {
  const trimmed = signature.trim();
  // Common formats: raw hex HMAC-SHA256, "sha256=<hex>", or plain shared secret.
  const hmacHex = crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  const hmacBase64 = crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("base64");
  const candidates = [hmacHex, `sha256=${hmacHex}`, hmacBase64];
  if (candidates.some((c) => timingSafeEqual(c, trimmed))) return true;
  // Constant-time compare for shared-secret style header if configured that way.
  return timingSafeEqual(secret, trimmed);
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    let body: any;

    try {
      body = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const message = body.message || body;
    const type = message.type;
    const call = message.call || {};
    const vapiCallId = call.id || message.callId || `call-${Date.now()}`;

    // Resolve active Vapi provider (DB-backed; registry may be empty in server runtime)
    let activeProvider = getVoiceProviderRegistry().getActiveProvider();
    if (!activeProvider) {
      try {
        const dbProvider = await VoiceProviderDB.getActiveProvider(true);
        if (dbProvider && dbProvider.type === 'vapi') {
          activeProvider = dbProvider;
        }
      } catch {
        // DB unavailable (e.g., tests) — continue with registry-only provider
      }
    }

    // Verify this webhook is for the active provider
    if (activeProvider && activeProvider.type !== "vapi") {
      // Not a Vapi webhook, ignore
      console.log("[Vapi Webhook] Active provider is not Vapi, ignoring:", activeProvider.type);
      return NextResponse.json({ success: true, ignored: true, reason: "Wrong provider type" });
    }

    // Signature verification (required when a secret is configured)
    const signature = req.headers.get("x-vapi-signature") || req.headers.get("x-signature") || "";
    const configuredSecret = process.env.VAPI_WEBHOOK_SECRET
      || (activeProvider?.webhooks || []).find((w) => w.isActive && w.secret)?.secret
      || "";
    if (configuredSecret) {
      if (!signature || !verifyVapiSignature(rawBody, signature, configuredSecret)) {
        return NextResponse.json({ error: "Invalid Vapi webhook signature" }, { status: 401 });
      }
    } else if (process.env.NODE_ENV === "production") {
      // Fail closed in production if no secret is configured.
      return NextResponse.json({ error: "Vapi webhook secret not configured" }, { status: 503 });
    }

    const organizationId = activeProvider?.organizationId || "";

    // Audit log webhook event only when a valid organization context is resolved
    if (organizationId) {
      try {
        await prisma.webhookEvent.create({
          data: {
            vapiCallId,
            eventType: type || "unknown",
            payload: rawBody.slice(0, 5000),
            processed: true,
            organizationId,
          },
        });
      } catch {
        // non-fatal
      }
    }

    // ─────────────────────────────────────────────
    // 1. TOOL CALLS HANDLER (Standard Vapi tool-calls)
    // ─────────────────────────────────────────────
    if (type === "tool-calls") {
      const toolCallList = message.toolCalls || message.toolCallList || [];
      const results = [];

      for (const tc of toolCallList) {
        const name = tc.function?.name || tc.name;
        let args: any = {};
        try {
          args = typeof tc.function?.arguments === "string"
            ? JSON.parse(tc.function.arguments)
            : tc.function?.arguments || {};
        } catch {
          args = {};
        }

        if (!organizationId) {
          results.push({ toolCallId: tc.id, result: JSON.stringify({ error: "No active Vapi provider organization configured" }) });
          continue;
        }
        args.organizationId = organizationId;
        console.log(`[Vapi Webhook] Executing tool: ${name}`);

        const toolResult = await executeTool(name, args);

        results.push({
          toolCallId: tc.id,
          result: JSON.stringify(toolResult),
        });
      }

      return NextResponse.json({ results });
    }

    // ─────────────────────────────────────────────
    // 2. LEGACY FUNCTION CALL HANDLER
    // ─────────────────────────────────────────────
    if (type === "function-call") {
      const fc = message.functionCall || {};
      const name = fc.name;
      let args = fc.parameters || {};
      if (typeof args === "string") {
        try { args = JSON.parse(args); } catch {}
      }

      if (!organizationId) {
        return NextResponse.json({ error: "No active Vapi provider organization configured" }, { status: 503 });
      }
      args.organizationId = organizationId;
      console.log(`[Vapi Webhook] Executing legacy function: ${name}`);
      const toolResult = await executeTool(name, args);

      return NextResponse.json({
        result: JSON.stringify(toolResult),
      });
    }

    // ─────────────────────────────────────────────
    // 3. END OF CALL REPORT
    // ─────────────────────────────────────────────
    if (type === "end-of-call-report" || type === "call.ended") {
      const callData = message.call || {};
      const transcript = message.transcript || callData.transcript || "";
      const summary = message.summary || message.analysis?.summary || "";
      const durationSeconds = Math.round(message.durationSeconds || callData.duration || 0);
      const recordingUrl = message.recordingUrl || callData.recordingUrl || null;
      const customerNumber = callData.customer?.number || message.customer?.number || null;

      if (!organizationId) {
        return NextResponse.json({ error: "No active Vapi provider organization configured" }, { status: 503 });
      }

      let matchedCustomerId: string | null = null;
      if (customerNumber) {
        const cust = await prisma.customer.findUnique({
          where: {
            organizationId_phone: {
              organizationId,
              phone: customerNumber,
            },
          },
        });
        if (cust) matchedCustomerId = cust.id;
      }

      await prisma.call.upsert({
        where: { organizationId_vapiCallId: { organizationId, vapiCallId } },
        update: {
          status: "ended",
          duration: durationSeconds,
          transcript,
          summary,
          recordingUrl,
          outcome: "resolved",
          endedAt: new Date(),
          ...(matchedCustomerId && { customerId: matchedCustomerId }),
        },
        create: {
          vapiCallId,
          phoneNumber: customerNumber,
          customerId: matchedCustomerId,
          callType: "inbound",
          status: "ended",
          duration: durationSeconds,
          transcript,
          summary,
          recordingUrl,
          outcome: "resolved",
          startedAt: new Date(Date.now() - durationSeconds * 1000),
          endedAt: new Date(),
          organizationId,
        },
      });

      // Log usage
      if (activeProvider) {
        await prisma.providerUsageLog.create({
          data: {
            providerId: activeProvider.id,
            callId: vapiCallId,
            direction: "inbound",
            durationSeconds,
            status: "completed",
          },
        });
      }

      return NextResponse.json({ success: true, message: "Call report saved" });
    }

    // ─────────────────────────────────────────────
    // 4. STATUS UPDATE
    // ─────────────────────────────────────────────
    if (type === "status-update") {
      const status = message.status;
      if (vapiCallId && status) {
        if (!organizationId) {
          return NextResponse.json({ error: "No active Vapi provider organization configured" }, { status: 503 });
        }
        await prisma.call.upsert({
          where: { organizationId_vapiCallId: { organizationId, vapiCallId } },
          update: { status },
          create: {
            vapiCallId,
            status,
            callType: "inbound",
            startedAt: new Date(),
            organizationId,
          },
        });
      }
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: true, ignored: true });
  } catch (err: any) {
    console.error("Webhook processing error:", err);
    return NextResponse.json({ error: err.message || "Internal error" }, { status: 500 });
  }
}