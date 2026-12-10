// app/api/admin/auth/check-setup/route.ts
// Check if admin setup is complete

import { NextRequest, NextResponse } from "next/server";
import { isAdminSetupComplete } from "@/lib/auth";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const setupComplete = await isAdminSetupComplete();

    return NextResponse.json({ setupComplete });
  } catch (error: any) {
    console.error("Check setup error:", error);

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