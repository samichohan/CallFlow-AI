// app/api/admin/auth/logout/route.ts
// Admin logout endpoint

import { NextRequest, NextResponse } from "next/server";
import { logoutAdmin, clearSessionCookie } from "@/lib/auth";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    await logoutAdmin();
    clearSessionCookie();

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Admin logout error:", error);

    if (isAppError(error)) {
      return NextResponse.json(
        serializeError(error, process.env.NODE_ENV === "production"),
        { status: getStatusCode(error) }
      );
    }

    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Internal server error" },
      { status: 500 }
    );
  }
}