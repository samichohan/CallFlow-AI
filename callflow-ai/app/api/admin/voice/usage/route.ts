// app/api/admin/voice/usage/route.ts
// Provider usage statistics

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { VoiceProviderDB } from "@/lib/voice-providers/db";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    
    const { searchParams } = new URL(req.url);
    const providerId = searchParams.get("providerId");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    
    if (!providerId) {
      return NextResponse.json(
        { error: "providerId is required" },
        { status: 400 }
      );
    }
    
    const logs = await VoiceProviderDB.getUsageLogs(
      providerId,
      startDate ? new Date(startDate) : undefined,
      endDate ? new Date(endDate) : undefined,
      500
    );
    
    // Aggregate statistics
    const totalCalls = logs.length;
    const totalDuration = logs.reduce((sum, log) => sum + log.durationSeconds, 0);
    const totalCost = logs.reduce((sum, log) => sum + (log.cost || 0), 0);
    const totalInputTokens = logs.reduce((sum, log) => sum + (log.tokensUsed?.input || 0), 0);
    const totalOutputTokens = logs.reduce((sum, log) => sum + (log.tokensUsed?.output || 0), 0);
    const completedCalls = logs.filter(l => l.status === "completed").length;
    const failedCalls = logs.filter(l => l.status === "failed").length;
    
    const byDirection = logs.reduce((acc, log) => {
      acc[log.direction] = (acc[log.direction] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const byStatus = logs.reduce((acc, log) => {
      acc[log.status] = (acc[log.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    return NextResponse.json({
      usage: {
        totalCalls,
        totalDurationSeconds: totalDuration,
        totalCost,
        totalInputTokens,
        totalOutputTokens,
        completedCalls,
        failedCalls,
        successRate: totalCalls > 0 ? (completedCalls / totalCalls) * 100 : 0,
        byDirection,
        byStatus,
      },
      logs: logs.slice(0, 100),
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Get usage error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
