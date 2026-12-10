// app/api/admin/voice/logs/route.ts
// Connection and audit logs

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { VoiceProviderDB } from "@/lib/voice-providers/db";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    
    const { searchParams } = new URL(req.url);
    const providerId = searchParams.get("providerId");
    const type = searchParams.get("type") || "all"; // connection | audit | all
    const limit = parseInt(searchParams.get("limit") || "100");
    
    if (!providerId) {
      return NextResponse.json(
        { error: "providerId is required" },
        { status: 400 }
      );
    }
    
    let connectionLogs: any[] = [];
    let auditLogs: any[] = [];
    
    if (type === "connection" || type === "all") {
      connectionLogs = await VoiceProviderDB.getConnectionLogs(providerId, limit);
    }
    
    if (type === "audit" || type === "all") {
      auditLogs = await VoiceProviderDB.getAuditLogs(providerId, limit);
    }
    
    return NextResponse.json({
      connectionLogs,
      auditLogs,
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Get logs error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
