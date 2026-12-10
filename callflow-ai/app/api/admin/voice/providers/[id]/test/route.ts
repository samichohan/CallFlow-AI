// app/api/admin/voice/providers/[id]/test/route.ts
// Test a voice provider connection, credentials, assistant, and tools

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { VoiceProviderDB } from "@/lib/voice-providers/db";
import { getVoiceProviderRegistry } from "@/lib/voice-providers/registry";
import { prisma } from "@/lib/prisma";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;

    const provider = await VoiceProviderDB.getProvider(id, true);
    if (!provider) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }

    const registry = getVoiceProviderRegistry();
    registry.registerProvider(provider);

    const start = Date.now();
    try {
      const initResult = await registry.initializeProvider(id);
      if (!initResult.success) {
        const durationMs = Date.now() - start;
        await VoiceProviderDB.logConnection({
          providerId: id,
          eventType: "test",
          status: "failure",
          message: initResult.message,
          durationMs,
        });

        await prisma.voiceProvider.update({
          where: { id },
          data: {
            lastTestedAt: new Date(),
            lastError: initResult.message,
          },
        });

        return NextResponse.json(
          {
            success: false,
            message: initResult.message,
            results: {
              connection: { success: false, message: initResult.message },
              credentials: { success: false, message: "Skipped (initialization failed)" },
              overall: "fail",
              timestamp: new Date(),
              details: {},
            },
          },
          { status: 400 }
        );
      }

      const testResults = await registry.testProvider(id);
      const durationMs = Date.now() - start;

      await VoiceProviderDB.logConnection({
        providerId: id,
        eventType: "test",
        status: testResults.overall === "fail" ? "failure" : "success",
        message: `Test ${testResults.overall}: ${testResults.connection.message}`,
        metadata: testResults,
        durationMs,
      });

      await VoiceProviderDB.logAudit({
        providerId: id,
        adminUserId: admin.id,
        action: "test",
        newValue: JSON.stringify({ overall: testResults.overall }),
        success: testResults.overall !== "fail",
        error: testResults.overall === "fail" ? testResults.connection.message : undefined,
      });

      await prisma.voiceProvider.update({
        where: { id },
        data: {
          lastTestedAt: new Date(),
          lastError: testResults.overall === "fail" ? testResults.connection.message : null,
          testResults: JSON.stringify(testResults),
        },
      });

      return NextResponse.json({
        success: testResults.overall !== "fail",
        results: testResults,
      });
    } finally {
      await registry.shutdownProvider(id);
      registry.unregisterProvider(id);
    }
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Test provider error:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
